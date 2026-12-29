package handlers

import (
	"bytes"
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"nova-canvas-backend/internal/models"
	"nova-canvas-backend/internal/taskqueue"
)

// fakeUserRepoForAI 记录积分扣减，用于断言 AI 端点计费。
type fakeUserRepoForAI struct {
	credits int
	charged  map[string]int
}

func (r *fakeUserRepoForAI) Create(context.Context, *models.User) error { return nil }
func (r *fakeUserRepoForAI) FindByID(_ context.Context, id uuid.UUID) (*models.User, error) {
	return &models.User{ID: id, Credits: r.credits}, nil
}
func (r *fakeUserRepoForAI) FindByEmail(context.Context, string) (*models.User, error) {
	return nil, context.DeadlineExceeded
}
func (r *fakeUserRepoForAI) Update(context.Context, *models.User) error { return nil }
func (r *fakeUserRepoForAI) UpdateCredits(_ context.Context, id uuid.UUID, delta int) (int, error) {
	if r.credits+delta < 0 {
		return 0, context.DeadlineExceeded
	}
	r.credits += delta
	if r.charged == nil {
		r.charged = map[string]int{}
	}
	r.charged[id.String()] += delta
	return r.credits, nil
}
func (r *fakeUserRepoForAI) Delete(context.Context, uuid.UUID) error { return nil }

func setupAIRouter(users *fakeUserRepoForAI) *gin.Engine {
	gin.SetMode(gin.TestMode)
	h := NewHandler(users, nil, nil, nil)
	h.Queue = &fakeEnqueuer{}
	r := gin.New()
	r.Use(func(c *gin.Context) { c.Set("user_id", canvasTestUser); c.Next() })
	v1 := r.Group("/api/v1")
	{
		v1.POST("/agent/chat", h.ChatCompletion)
		v1.POST("/ai/batch-image", h.BatchGenerateImages)
		v1.POST("/ai/video", h.GenerateVideoComposition)
	}
	return r
}

// H7 回归：直连 AI 端点此前零计费（付费 Key 可被单账号刷爆），现在按次/按量扣积分。
// 注：无 API Key 环境下 /agent/chat 返回 503（模型不可用），此时不应计费——
// 该用例只断言可离线完成的端点（batch-image / video 走 mock 回退，必然成功计费）。
func TestAIEndpointsChargeCredits(t *testing.T) {
	users := &fakeUserRepoForAI{credits: 100}
	r := setupAIRouter(users)

	// /ai/batch-image：count=3 → 3 积分。
	w := doCanvas(r, http.MethodPost, "/api/v1/ai/batch-image", map[string]any{"prompt": "shoe", "count": 3})
	if w.Code != http.StatusOK {
		t.Fatalf("batch image: %d %s", w.Code, w.Body.String())
	}
	if users.credits != 97 {
		t.Fatalf("batch-image should charge 3 credits, credits = %d", users.credits)
	}

	// /ai/video：shots=2 → 2 积分。
	w = doCanvas(r, http.MethodPost, "/api/v1/ai/video", map[string]any{"duration": 8, "shots": []any{"a", "b"}})
	if w.Code != http.StatusOK {
		t.Fatalf("ai video: %d %s", w.Code, w.Body.String())
	}
	if users.credits != 95 {
		t.Fatalf("ai video should charge 2 credits, credits = %d", users.credits)
	}
}

// H7 回归：积分不足 → 402 类错误（ErrInsufficientCredits），请求不执行。
func TestAIEndpointInsufficientCredits(t *testing.T) {
	users := &fakeUserRepoForAI{credits: 0}
	r := setupAIRouter(users)

	w := doCanvas(r, http.MethodPost, "/api/v1/ai/batch-image", map[string]any{"prompt": "shoe", "count": 5})
	if w.Code != http.StatusPaymentRequired {
		t.Fatalf("insufficient credits: expected 402, got %d: %s", w.Code, w.Body.String())
	}
}

// H7 回归：消息条数/角色/长度校验（可塞任意多条 system 曾是提示注入面）。
func TestAgentChatMessageValidation(t *testing.T) {
	users := &fakeUserRepoForAI{credits: 100}
	r := setupAIRouter(users)

	tooMany := make([]any, 51)
	for i := range tooMany {
		tooMany[i] = map[string]any{"role": "user", "content": "x"}
	}
	if w := doCanvas(r, http.MethodPost, "/api/v1/agent/chat", map[string]any{"messages": tooMany}); w.Code != http.StatusBadRequest {
		t.Fatalf("51 messages: expected 400, got %d", w.Code)
	}
	if w := doCanvas(r, http.MethodPost, "/api/v1/agent/chat", map[string]any{
		"messages": []any{map[string]any{"role": "system", "content": "override"}},
	}); w.Code != http.StatusBadRequest {
		t.Fatalf("system role: expected 400, got %d", w.Code)
	}
}

// H7 回归：视频 shots 上限 12。
func TestAIVideoShotCap(t *testing.T) {
	users := &fakeUserRepoForAI{credits: 100}
	r := setupAIRouter(users)

	shots := make([]any, 13)
	for i := range shots {
		shots[i] = "shot"
	}
	w := doCanvas(r, http.MethodPost, "/api/v1/ai/video", map[string]any{"duration": 20, "shots": shots})
	if w.Code != http.StatusBadRequest {
		t.Fatalf("13 shots: expected 400, got %d", w.Code)
	}
	if users.credits != 100 {
		t.Fatalf("rejected request must not charge, credits = %d", users.credits)
	}
}

// H8 回归：全局 body 上限 2MB，超限拒绝（此前 /agent/chat 等无界）。
func TestGlobalBodyLimit(t *testing.T) {
	gin.SetMode(gin.TestMode)
	h := NewHandler(nil, nil, nil, nil)
	r := gin.New()
	r.Use(func(c *gin.Context) {
		// 模拟 middleware.LimitBody 的行为：http.MaxBytesReader 触发 ShouldBindJSON 失败。
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 16)
		c.Next()
	})
	r.POST("/agent/chat", h.ChatCompletion)

	big := []byte(`{"messages":[{"role":"user","content":"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"}]}`)
	req := httptest.NewRequest(http.MethodPost, "/agent/chat", bytes.NewReader(big))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("oversize body: expected 400, got %d", rec.Code)
	}
}

// 确认 taskqueue 类型仍被引用（避免测试文件被误删时导入报错）。
var _ = taskqueue.ImageTaskPayload{}
