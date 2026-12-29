package handlers

import (
	"encoding/json"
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
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"nova-canvas-backend/internal/errs"
)

type timeTime = time.Time

// mediaRecord 记录上传文件的归属与大小（sidecar 索引 data/uploads/.index.json）。
// 单实例内存锁保护（与 scripts.json 同一取舍）；跨实例部署需迁到数据库。
type mediaRecord struct {
	Owner string `json:"owner"`
	Bytes int64  `json:"bytes"`
}

type mediaIndex struct {
	mu      sync.RWMutex
	records map[string]mediaRecord
	path    string
}

// mediaUserQuota 单用户媒体总量上限（200MB），防止磁盘被单账号灌满。
const mediaUserQuota = 200 << 20

func newMediaIndex(dir string) *mediaIndex {
	idx := &mediaIndex{records: map[string]mediaRecord{}, path: filepath.Join(dir, ".index.json")}
	if data, err := os.ReadFile(idx.path); err == nil {
		_ = json.Unmarshal(data, &idx.records)
	}
	return idx
}

func (m *mediaIndex) persist() {
	m.mu.RLock()
	data, _ := json.MarshalIndent(m.records, "", "  ")
	m.mu.RUnlock()
	_ = os.MkdirAll(filepath.Dir(m.path), 0o755)
	_ = os.WriteFile(m.path, data, 0o644)
}

func (m *mediaIndex) add(key, owner string, size int64) {
	m.mu.Lock()
	m.records[key] = mediaRecord{Owner: owner, Bytes: size}
	m.mu.Unlock()
	m.persist()
}

func (m *mediaIndex) get(key string) (mediaRecord, bool) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	rec, ok := m.records[key]
	return rec, ok
}

func (m *mediaIndex) usedBytes(owner string) int64 {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var total int64
	for _, rec := range m.records {
		if rec.Owner == owner {
			total += rec.Bytes
		}
	}
	return total
}

// 媒体文件上传/取回（核心业务接口之一，与前端 uploadMedia 约定对齐）。
// 返回 {url, storageKey, width, height, bytes, mimeType}；width/height 仅对
// 标准库可解码的图片（png/jpeg/gif）计算，其他类型返回 0。
// 归属：上传记录 owner（JWT user_id），取回校验归属——历史上任何登录用户
// 持 key 即可读他人文件；2026-12 接口评审后按归属隔离（无索引记录的历史文件保持可读，兼容存量）。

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
	userID := c.GetString("user_id")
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
	// 用户级配额：单账号 200MB（此前无配额，磁盘可被任意登录用户灌满）。
	idx := newMediaIndex(h.mediaDir())
	if used := idx.usedBytes(userID); used+header.Size > mediaUserQuota {
		errs.RespondError(c, errs.ErrBadRequest(fmt.Sprintf("media quota of %d bytes exceeded", mediaUserQuota)))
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
	idx.add(key, userID, bytes)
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
	userID := c.GetString("user_id")
	key := c.Param("key")
	// 只允许 uuid.ext 形式，阻断路径穿越
	if !validStorageKey(key) {
		errs.RespondError(c, errs.ErrBadRequest("invalid storage key"))
		return
	}
	// 归属校验：有索引记录的文件仅 owner 可读；无记录的历史文件保持可读（兼容存量）。
	if rec, ok := newMediaIndex(h.mediaDir()).get(key); ok && rec.Owner != "" && rec.Owner != userID {
		errs.RespondError(c, errs.ErrNotFound("File not found"))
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
