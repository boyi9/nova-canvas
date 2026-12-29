package handlers

import (
	"fmt"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"nova-canvas-backend/internal/errs"
)

type timeTime = time.Time

// 媒体文件上传/取回（核心业务接口之一，与前端 uploadMedia 约定对齐）。
// 返回 {url, storageKey, width, height, bytes, mimeType}；width/height 仅对
// 标准库可解码的图片（png/jpeg/gif）计算，其他类型返回 0。

// maxMediaSize 限制单文件 20MB，防止超大文件打满磁盘。
const maxMediaSize = 20 << 20

// mediaDir 上传文件的落盘目录。
func (h *Handler) mediaDir() string {
	if h.UploadDir != "" {
		return h.UploadDir
	}
	return "data/uploads"
}

// MediaUpload 处理 multipart 文件上传（字段名 file）。
func (h *Handler) MediaUpload(c *gin.Context) {
	header, err := c.FormFile("file")
	if err != nil {
		errs.RespondError(c, errs.ErrBadRequest("multipart file field is required"))
		return
	}
	if header.Size <= 0 {
		errs.RespondError(c, errs.ErrBadRequest("uploaded file is empty"))
		return
	}
	if header.Size > maxMediaSize {
		errs.RespondError(c, errs.ErrBadRequest(fmt.Sprintf("file exceeds size limit of %d bytes", maxMediaSize)))
		return
	}

	fh, err := header.Open()
	if err != nil {
		errs.RespondError(c, errs.ErrBadRequest("failed to read uploaded file"))
		return
	}
	defer fh.Close()

	// 嗅探真实 Content-Type，不信任客户端声明
	buf := make([]byte, 512)
	n, _ := io.ReadFull(fh, buf)
	contentType := http.DetectContentType(buf[:n])
	if !isAllowedMedia(contentType) {
		errs.RespondError(c, errs.ErrBadRequest("unsupported media type "+contentType))
		return
	}
	ext := extFromMIME(contentType, header.Filename)

	// storageKey：uuid + 扩展名，杜绝路径穿越
	key := uuid.NewString() + ext
	dir := h.mediaDir()
	if err := os.MkdirAll(dir, 0o755); err != nil {
		errs.RespondError(c, errs.ErrInternal("failed to create upload directory"))
		return
	}
	dst, err := os.Create(filepath.Join(dir, key))
	if err != nil {
		errs.RespondError(c, errs.ErrInternal("failed to store file"))
		return
	}
	defer dst.Close()

	if _, err := dst.Write(buf[:n]); err != nil {
		errs.RespondError(c, errs.ErrInternal("failed to store file"))
		return
	}
	written, err := io.Copy(dst, fh)
	if err != nil {
		errs.RespondError(c, errs.ErrInternal("failed to store file"))
		return
	}
	bytes := int64(n) + written

	width, height := imageDimensions(buf[:n], contentType)
	c.JSON(http.StatusCreated, gin.H{
		"url":        "/api/v1/media/" + key,
		"storageKey": key,
		"width":      width,
		"height":     height,
		"bytes":      bytes,
		"mimeType":   contentType,
	})
}

// GetMedia 按 storageKey 取回上传的文件。
func (h *Handler) GetMedia(c *gin.Context) {
	key := c.Param("key")
	// 只允许 uuid.ext 形式，阻断路径穿越
	if !validStorageKey(key) {
		errs.RespondError(c, errs.ErrBadRequest("invalid storage key"))
		return
	}
	path := filepath.Join(h.mediaDir(), key)
	if _, err := os.Stat(path); err != nil {
		errs.RespondError(c, errs.ErrNotFound("File not found"))
		return
	}
	f, err := os.Open(path)
	if err != nil {
		errs.RespondError(c, errs.ErrNotFound("File not found"))
		return
	}
	defer f.Close()

	buf := make([]byte, 512)
	n, _ := io.ReadFull(f, buf)
	contentType := http.DetectContentType(buf[:n])
	// 嗅探后回卷，由 ServeContent 发送完整内容（含 Range 支持）
	if _, err := f.Seek(0, io.SeekStart); err != nil {
		errs.RespondError(c, errs.ErrInternal("failed to read file"))
		return
	}
	c.Header("Content-Type", contentType)
	c.Header("Cache-Control", "public, max-age=31536000, immutable")
	http.ServeContent(c.Writer, c.Request, "", fileModTime(path), f)
}

func isAllowedMedia(contentType string) bool {
	allowed := []string{"image/", "audio/", "video/", "application/pdf", "text/plain"}
	for _, prefix := range allowed {
		if strings.HasPrefix(contentType, prefix) {
			return true
		}
	}
	return false
}

func extFromMIME(contentType, filename string) string {
	switch contentType {
	case "image/png":
		return ".png"
	case "image/jpeg":
		return ".jpg"
	case "image/gif":
		return ".gif"
	case "audio/mpeg", "application/ogg", "audio/wav", "audio/webm", "video/mp4", "video/webm", "application/pdf":
		if ext := strings.ToLower(filepath.Ext(filename)); ext != "" {
			return ext
		}
	}
	if ext := strings.ToLower(filepath.Ext(filename)); len(ext) <= 6 {
		return ext
	}
	return ".bin"
}

func imageDimensions(buf []byte, contentType string) (int, int) {
	if !strings.HasPrefix(contentType, "image/") || contentType == "image/webp" || contentType == "image/svg+xml" {
		return 0, 0
	}
	cfg, _, err := image.DecodeConfig(strings.NewReader(string(buf)))
	if err != nil {
		return 0, 0
	}
	return cfg.Width, cfg.Height
}

func validStorageKey(key string) bool {
	base := strings.TrimSuffix(key, filepath.Ext(key))
	if _, err := uuid.Parse(base); err != nil {
		return false
	}
	return !strings.ContainsAny(key, `/\`)
}

func fileModTime(path string) (t timeTime) {
	if info, err := os.Stat(path); err == nil {
		t = info.ModTime()
	}
	return
}
