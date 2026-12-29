package handlers

import (
	"context"
	"net/http"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"nova-canvas-backend/internal/models"
)

// residualCapsRouter 挂上本批被加固的端点（纯模板/CPU 型，不依赖外部服务）。
func residualCapsRouter() *gin.Engine {
	gin.SetMode(gin.TestMode)
	h := NewHandler(&fakeUserRepoForAI{credits: 100}, nil, nil, &fakeTemplateRepo{})
	r := gin.New()
	r.Use(func(c *gin.Context) { c.Set("user_id", canvasTestUser); c.Next() })
	v1 := r.Group("/api/v1")
	{
		v1.POST("/ai/drama", h.GenerateDrama)
		v1.POST("/ai/fission", h.GenerateFission)
		v1.POST("/ai/ad-script", h.GenerateAdScript)
		v1.POST("/compliance/check", h.CheckCompliance)
		v1.POST("/compliance/check-batch", h.CheckComplianceBatch)
		v1.POST("/workflows/run", h.RunWorkflow)
	}
	return r
}

// fakeTemplateRepo 占位（NewHandler 需要非 nil 的 TemplateRepository 才能构造）。
type fakeTemplateRepo struct{}

func (fakeTemplateRepo) Create(context.Context, *models.Template) error { return nil }
func (fakeTemplateRepo) FindByID(context.Context, uuid.UUID) (*models.Template, error) {
	return nil, context.DeadlineExceeded
}
func (fakeTemplateRepo) ListByCategory(context.Context, string, int, int) ([]*models.Template, int64, error) {
	return nil, 0, nil
}
func (fakeTemplateRepo) ListAll(context.Context, int, int) ([]*models.Template, int64, error) {
	return nil, 0, nil
}

// R1 回归：/ai/drama 的 episodes 曾无上限（1e9 可打爆 generateDrama 循环）。
func TestGenerateDramaEpisodesCap(t *testing.T) {
	r := residualCapsRouter()
	if w := doCanvas(r, http.MethodPost, "/api/v1/ai/drama", map[string]any{"synopsis": "x", "episodes": 1_000_000_000}); w.Code != http.StatusBadRequest {
		t.Fatalf("huge episodes: expected 400, got %d: %s", w.Code, w.Body.String())
	}
	if w := doCanvas(r, http.MethodPost, "/api/v1/ai/drama", map[string]any{"synopsis": "x", "episodes": 20}); w.Code != http.StatusOK {
		t.Fatalf("20 episodes: expected 200, got %d", w.Code)
	}
	// 默认（0 → 3 集）保持既有行为。
	if w := doCanvas(r, http.MethodPost, "/api/v1/ai/drama", map[string]any{"synopsis": "x"}); w.Code != http.StatusOK {
		t.Fatalf("default episodes: expected 200, got %d", w.Code)
	}
}

// R2 回归：三个模板端点补长度上限。
func TestTemplateEndpointInputCaps(t *testing.T) {
	r := residualCapsRouter()
	long := make([]byte, 8001)
	for i := range long {
		long[i] = 'a'
	}
	cases := []struct {
		path string
		body map[string]any
	}{
		{"/api/v1/ai/drama", map[string]any{"synopsis": string(long)}},
		{"/api/v1/ai/fission", map[string]any{"reference": string(long)}},
		{"/api/v1/ai/ad-script", map[string]any{"brief": string(long)}},
	}
	for _, tc := range cases {
		if w := doCanvas(r, http.MethodPost, tc.path, tc.body); w.Code != http.StatusBadRequest {
			t.Fatalf("%s over-long input: expected 400, got %d", tc.path, w.Code)
		}
	}
}

// R3 回归：合规批量 texts 条数上限 100，单条 8000 字符。
func TestComplianceBatchCaps(t *testing.T) {
	r := residualCapsRouter()
	many := make([]string, 101)
	for i := range many {
		many[i] = "普通文案"
	}
	if w := doCanvas(r, http.MethodPost, "/api/v1/compliance/check-batch", map[string]any{"texts": many}); w.Code != http.StatusBadRequest {
		t.Fatalf("101 texts: expected 400, got %d", w.Code)
	}
	long := make([]byte, 8001)
	for i := range long {
		long[i] = 'a'
	}
	if w := doCanvas(r, http.MethodPost, "/api/v1/compliance/check", map[string]any{"text": string(long)}); w.Code != http.StatusBadRequest {
		t.Fatalf("8001-char text: expected 400, got %d", w.Code)
	}
	if w := doCanvas(r, http.MethodPost, "/api/v1/compliance/check-batch", map[string]any{"texts": []string{"正常文案"}}); w.Code != http.StatusOK {
		t.Fatalf("valid batch: expected 200, got %d", w.Code)
	}
}

// R4 回归：workflow 节点/边数量上限。
func TestWorkflowGraphCaps(t *testing.T) {
	r := residualCapsRouter()
	nodes := make([]map[string]any, 201)
	for i := range nodes {
		nodes[i] = map[string]any{"id": "n", "type": "noop"}
	}
	if w := doCanvas(r, http.MethodPost, "/api/v1/workflows/run", map[string]any{"nodes": nodes}); w.Code != http.StatusBadRequest {
		t.Fatalf("201 nodes: expected 400, got %d", w.Code)
	}
	edges := make([]map[string]any, 401)
	for i := range edges {
		edges[i] = map[string]any{"from": "a", "to": "b"}
	}
	if w := doCanvas(r, http.MethodPost, "/api/v1/workflows/run", map[string]any{"nodes": []any{}, "edges": edges}); w.Code != http.StatusBadRequest {
		t.Fatalf("401 edges: expected 400, got %d", w.Code)
	}
}
