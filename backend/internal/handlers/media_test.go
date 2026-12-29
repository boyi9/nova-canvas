package handlers

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"github.com/gin-gonic/gin"
)

const testPNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="

func pngBytes(t *testing.T) []byte {
	t.Helper()
	data, err := base64.StdEncoding.DecodeString(testPNG)
	if err != nil {
		t.Fatal(err)
	}
	return data
}

func multipartBody(t *testing.T, fieldName, fileName string, data []byte) (*bytes.Buffer, string) {
	t.Helper()
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	if data != nil {
		fw, err := w.CreateFormFile(fieldName, fileName)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := fw.Write(data); err != nil {
			t.Fatal(err)
		}
	}
	w.Close()
	return &buf, w.FormDataContentType()
}

func parseJSON(t *testing.T, s string) map[string]interface{} {
	t.Helper()
	var m map[string]interface{}
	if err := json.Unmarshal([]byte(s), &m); err != nil {
		t.Fatalf("invalid json %q: %v", s, err)
	}
	return m
}

// setupMediaRouter 构建 /media/upload 与 /media/:key 的测试路由。
func setupMediaRouter(t *testing.T) (*gin.Engine, string) {
	t.Helper()
	gin.SetMode(gin.TestMode)
	dir := t.TempDir()
	h := &Handler{UploadDir: dir}
	r := gin.New()
	r.POST("/media/upload", h.MediaUpload)
	r.GET("/media/:key", h.GetMedia)
	return r, dir
}

func TestMediaUploadAndGet(t *testing.T) {
	r, _ := setupMediaRouter(t)
	png := pngBytes(t)

	body, ctype := multipartBody(t, "file", "a.png", png)
	req := httptest.NewRequest(http.MethodPost, "/media/upload", body)
	req.Header.Set("Content-Type", ctype)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", rec.Code, rec.Body.String())
	}

	resp := parseJSON(t, rec.Body.String())
	if resp["mimeType"] != "image/png" || resp["width"] != float64(1) || resp["height"] != float64(1) || resp["bytes"] != float64(len(png)) {
		t.Fatalf("unexpected upload response: %v", resp)
	}
	key, ok := resp["storageKey"].(string)
	if !ok || key == "" {
		t.Fatal("missing storageKey")
	}

	// 取回并逐字节比对
	req2 := httptest.NewRequest(http.MethodGet, "/media/"+key, nil)
	rec2 := httptest.NewRecorder()
	r.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec2.Code)
	}
	if !bytes.Equal(rec2.Body.Bytes(), png) {
		t.Fatalf("downloaded bytes differ (got %d bytes, want %d)", rec2.Body.Len(), len(png))
	}
	if ct := rec2.Header().Get("Content-Type"); ct != "image/png" {
		t.Fatalf("unexpected content type %q", ct)
	}
}

func TestMediaUploadValidation(t *testing.T) {
	r, _ := setupMediaRouter(t)

	// 缺 file 字段 → 400
	req := httptest.NewRequest(http.MethodPost, "/media/upload", bytes.NewReader(nil))
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("missing field: expected 400, got %d", rec.Code)
	}

	// 超过大小限制 → 400
	big := bytes.Repeat([]byte{0}, maxMediaSize+1)
	body3, ctype3 := multipartBody(t, "file", "big.bin", big)
	req3 := httptest.NewRequest(http.MethodPost, "/media/upload", body3)
	req3.Header.Set("Content-Type", ctype3)
	rec3 := httptest.NewRecorder()
	r.ServeHTTP(rec3, req3)
	if rec3.Code != http.StatusBadRequest {
		t.Fatalf("oversize: expected 400, got %d", rec3.Code)
	}

	// 不支持的类型 → 400（Windows PE 头内容）
	exe := append([]byte("MZ"), bytes.Repeat([]byte{0}, 64)...)
	body4, ctype4 := multipartBody(t, "file", "x.bin", exe)
	req4 := httptest.NewRequest(http.MethodPost, "/media/upload", body4)
	req4.Header.Set("Content-Type", ctype4)
	rec4 := httptest.NewRecorder()
	r.ServeHTTP(rec4, req4)
	if rec4.Code != http.StatusBadRequest {
		t.Fatalf("unsupported type: expected 400, got %d %s", rec4.Code, rec4.Body.String())
	}
}

func TestGetMediaValidation(t *testing.T) {
	r, _ := setupMediaRouter(t)

	// 非法 key：非 uuid → 400；路径穿越 → 路由层 404（双重防线，均不泄露文件）
	for _, key := range []string{"not-a-uuid.png"} {
		req := httptest.NewRequest(http.MethodGet, "/media/"+key, nil)
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("key %q: expected 400, got %d", key, rec.Code)
		}
	}
	for _, path := range []string{"/media/../secret.txt", "/media/sub/x.png"} {
		req := httptest.NewRequest(http.MethodGet, path, nil)
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		if rec.Code == http.StatusOK {
			t.Fatalf("path %q: traversal must not be served", path)
		}
	}

	// 不存在 → 404
	req := httptest.NewRequest(http.MethodGet, "/media/00000000-0000-0000-0000-000000000000.png", nil)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("missing file: expected 404, got %d", rec.Code)
	}
}

func TestMediaFilePersistedToDisk(t *testing.T) {
	r, dir := setupMediaRouter(t)
	png := pngBytes(t)

	body, ctype := multipartBody(t, "file", "a.png", png)
	req := httptest.NewRequest(http.MethodPost, "/media/upload", body)
	req.Header.Set("Content-Type", ctype)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d", rec.Code)
	}
	key := parseJSON(t, rec.Body.String())["storageKey"].(string)

	stored, err := os.ReadFile(filepath.Join(dir, key))
	if err != nil {
		t.Fatalf("file not persisted: %v", err)
	}
	if !bytes.Equal(stored, png) {
		t.Fatal("stored bytes differ from uploaded content")
	}
}
