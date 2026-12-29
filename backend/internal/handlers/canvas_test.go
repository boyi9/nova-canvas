package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"nova-canvas-backend/internal/models"
	"nova-canvas-backend/internal/repository"
)

const canvasTestUser = "11111111-1111-1111-1111-111111111111"

// fakeProjectRepo 内存版项目仓储，仅覆盖画布接口用到的读写路径。
type fakeProjectRepo struct {
	projects map[uuid.UUID]*models.Project
}

func newFakeProjectRepo() *fakeProjectRepo {
	return &fakeProjectRepo{projects: map[uuid.UUID]*models.Project{}}
}

func (f *fakeProjectRepo) seed(id, userID uuid.UUID, canvas string) *models.Project {
	p := &models.Project{ID: id, UserID: userID, Name: "p", Scene: "ecommerce", CanvasData: canvas}
	f.projects[id] = p
	return p
}

func (f *fakeProjectRepo) Create(_ context.Context, p *models.Project) error {
	f.projects[p.ID] = p
	return nil
}

func (f *fakeProjectRepo) FindByID(_ context.Context, id uuid.UUID) (*models.Project, error) {
	p, ok := f.projects[id]
	if !ok {
		return nil, errors.New("not found")
	}
	return p, nil
}

func (f *fakeProjectRepo) ListByUser(context.Context, uuid.UUID, int, int) ([]*models.Project, int64, error) {
	return nil, 0, errors.New("not implemented")
}

func (f *fakeProjectRepo) Update(_ context.Context, p *models.Project) error {
	f.projects[p.ID] = p
	return nil
}

// UpdateCanvasData 模拟行级乐观锁：行版本等于期望值（或仍为 0 的历史行）才写入并自增。
func (f *fakeProjectRepo) UpdateCanvasData(_ context.Context, id, userID uuid.UUID, data string, expectedVersion int) (bool, error) {
	p, ok := f.projects[id]
	if !ok || p.UserID != userID {
		return false, errors.New("not found")
	}
	if p.Version != expectedVersion && p.Version != 0 {
		return false, nil
	}
	p.CanvasData = data
	p.Version = expectedVersion + 1
	return true, nil
}

func (f *fakeProjectRepo) Delete(_ context.Context, id uuid.UUID) error {
	delete(f.projects, id)
	return nil
}

var _ repository.ProjectRepository = (*fakeProjectRepo)(nil)

func setupCanvasRouter(repo *fakeProjectRepo) *gin.Engine {
	gin.SetMode(gin.TestMode)
	h := NewHandler(nil, repo, nil, nil)
	r := gin.New()
	// 模拟 Auth 中间件：所有请求以固定用户身份进入
	r.Use(func(c *gin.Context) { c.Set("user_id", canvasTestUser); c.Next() })
	v1 := r.Group("/api/v1")
	{
		v1.PUT("/projects/:id/canvas", h.SaveCanvas)
		v1.GET("/projects/:id/canvas", h.LoadCanvas)
		v1.POST("/projects/:id/canvas/elements", h.CreateElement)
		v1.GET("/projects/:id/canvas/elements", h.ListElements)
		v1.GET("/projects/:id/canvas/elements/:element_id", h.GetElement)
		v1.PUT("/projects/:id/canvas/elements/:element_id", h.UpdateElement)
		v1.DELETE("/projects/:id/canvas/elements/:element_id", h.DeleteElement)
	}
	return r
}

func canvasUserUUID(t *testing.T) uuid.UUID {
	t.Helper()
	id, err := uuid.Parse(canvasTestUser)
	if err != nil {
		t.Fatalf("bad test user id: %v", err)
	}
	return id
}

func doCanvas(r *gin.Engine, method, path string, body any) *httptest.ResponseRecorder {
	var reader *bytes.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		reader = bytes.NewReader(b)
	} else {
		reader = bytes.NewReader(nil)
	}
	w := httptest.NewRecorder()
	req, _ := http.NewRequest(method, path, reader)
	req.Header.Set("Content-Type", "application/json")
	r.ServeHTTP(w, req)
	return w
}

func decodeCanvas(t *testing.T, w *httptest.ResponseRecorder) map[string]any {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &m); err != nil {
		t.Fatalf("decode response %s: %v", w.Body.String(), err)
	}
	return m
}

func TestCanvasSaveLoadRoundTrip(t *testing.T) {
	repo := newFakeProjectRepo()
	r := setupCanvasRouter(repo)
	pid := repo.seed(uuid.New(), canvasUserUUID(t), "{}").ID.String()

	// 保存：整体文档替换，扩展字段透传
	w := doCanvas(r, http.MethodPut, "/api/v1/projects/"+pid+"/canvas", map[string]any{
		"version":    0,
		"background": map[string]any{"color": "#fff"},
		"elements": []any{
			map[string]any{"type": "text", "text": "标题"},
		},
	})
	if w.Code != http.StatusOK {
		t.Fatalf("save status = %d, body = %s", w.Code, w.Body.String())
	}
	saved := decodeCanvas(t, w)
	if saved["version"] != float64(1) {
		t.Fatalf("expected version 1, got %v", saved["version"])
	}
	if bg, _ := saved["background"].(map[string]any); bg["color"] != "#fff" {
		t.Fatalf("background lost on save: %v", saved)
	}

	// 加载：与保存内容一致
	w2 := doCanvas(r, http.MethodGet, "/api/v1/projects/"+pid+"/canvas", nil)
	if w2.Code != http.StatusOK {
		t.Fatalf("load status = %d", w2.Code)
	}
	loaded := decodeCanvas(t, w2)
	if loaded["version"] != float64(1) || loaded["project_id"] != pid {
		t.Fatalf("load response = %v", loaded)
	}
	els, _ := loaded["elements"].([]any)
	if len(els) != 1 {
		t.Fatalf("expected 1 element after load, got %d", len(els))
	}
	first, _ := els[0].(map[string]any)
	if first["id"] == "" || first["type"] != "text" {
		t.Fatalf("element lost id/type: %v", first)
	}

	// 乐观锁：if_version 不匹配返回 409，且文档未被改动
	w3 := doCanvas(r, http.MethodPut, "/api/v1/projects/"+pid+"/canvas?if_version=999", map[string]any{})
	if w3.Code != http.StatusConflict {
		t.Fatalf("stale save status = %d", w3.Code)
	}
	if got := decodeCanvas(t, doCanvas(r, http.MethodGet, "/api/v1/projects/"+pid+"/canvas", nil)); got["version"] != float64(1) {
		t.Fatalf("conflict save should not persist, version = %v", got["version"])
	}

	// 不属于当前用户的项目一律 404
	other := repo.seed(uuid.New(), uuid.New(), "{}").ID.String()
	w4 := doCanvas(r, http.MethodGet, "/api/v1/projects/"+other+"/canvas", nil)
	if w4.Code != http.StatusNotFound {
		t.Fatalf("foreign project status = %d", w4.Code)
	}
}

// TestCanvasVersionConflictNotPersisted 锁定行级乐观锁：
// 读取后他人先行写入（行版本前进）→ 本地持有旧版本再保存必须 409 且不落盘。
// 此前实现是读后比对 + 整行 Save，两个并发保存会互相覆盖（丢失更新）。
func TestCanvasVersionConflictNotPersisted(t *testing.T) {
	repo := newFakeProjectRepo()
	r := setupCanvasRouter(repo)
	pid := repo.seed(uuid.New(), canvasUserUUID(t), `{"version":3,"elements":[{"id":"e1","type":"text","text":"远端最新"}]}`).ID.String()

	// 模拟客户端在 t0 读到 version=3 后，他人把行版本推进到 4。
	repo.projects[uuid.MustParse(pid)].Version = 4

	// 旧版本保存（不带 if_version 也要被行级锁拦下）→ 409。
	w := doCanvas(r, http.MethodPut, "/api/v1/projects/"+pid+"/canvas", map[string]any{
		"elements": []any{map[string]any{"id": "e1", "type": "text", "text": "过期写入"}},
	})
	if w.Code != http.StatusConflict {
		t.Fatalf("stale writer status = %d, body = %s", w.Code, w.Body.String())
	}

	// 过期写入不得落盘：远端内容保持「远端最新」；行版本（乐观锁权威）保持 4，
	// JSON 内版本仍为 3（本测试人为制造行/文档版本分歧，模拟「他人已推进行版本」的竞态窗口）。
	loaded := decodeCanvas(t, doCanvas(r, http.MethodGet, "/api/v1/projects/"+pid+"/canvas", nil))
	if loaded["version"] != float64(3) {
		t.Fatalf("json version must stay 3, got %v", loaded["version"])
	}
	if repo.projects[uuid.MustParse(pid)].Version != 4 {
		t.Fatalf("row version must stay 4, got %d", repo.projects[uuid.MustParse(pid)].Version)
	}
	els, _ := loaded["elements"].([]any)
	first, _ := els[0].(map[string]any)
	if first["text"] != "远端最新" {
		t.Fatalf("stale write must not persist, got %v", first)
	}

	// 图元 CRUD 同样受行级锁保护：行版本被推进后删除元素 → 409。
	wDel := doCanvas(r, http.MethodDelete, "/api/v1/projects/"+pid+"/canvas/elements/e1", nil)
	if wDel.Code != http.StatusConflict {
		t.Fatalf("element delete on stale row status = %d, body = %s", wDel.Code, wDel.Body.String())
	}
}

func TestCanvasElementCRUD(t *testing.T) {
	repo := newFakeProjectRepo()
	r := setupCanvasRouter(repo)
	pid := repo.seed(uuid.New(), canvasUserUUID(t), "{}").ID.String()
	base := "/api/v1/projects/" + pid + "/canvas"

	// Create：id 缺省由服务端生成
	w := doCanvas(r, http.MethodPost, base+"/elements", map[string]any{
		"type": "text", "text": "主图标题", "x": 100,
	})
	if w.Code != http.StatusCreated {
		t.Fatalf("create status = %d, body = %s", w.Code, w.Body.String())
	}
	created := decodeCanvas(t, w)
	id, _ := created["id"].(string)
	if id == "" || created["type"] != "text" || created["text"] != "主图标题" {
		t.Fatalf("created = %v", created)
	}

	// Create：缺 type 返回 400
	if w := doCanvas(r, http.MethodPost, base+"/elements", map[string]any{"x": 1}); w.Code != http.StatusBadRequest {
		t.Fatalf("missing type status = %d", w.Code)
	}

	// List：支持 type 过滤
	w = doCanvas(r, http.MethodGet, base+"/elements?type=text", nil)
	list := decodeCanvas(t, w)
	if list["total"] != float64(1) || list["version"] != float64(1) {
		t.Fatalf("list = %v", list)
	}

	// Get
	w = doCanvas(r, http.MethodGet, base+"/elements/"+id, nil)
	if w.Code != http.StatusOK || decodeCanvas(t, w)["x"] != float64(100) {
		t.Fatalf("get = %d %s", w.Code, w.Body.String())
	}

	// Update：浅合并，未提及字段保留
	w = doCanvas(r, http.MethodPut, base+"/elements/"+id, map[string]any{"y": 42, "text": "改后标题"})
	if w.Code != http.StatusOK {
		t.Fatalf("update status = %d", w.Code)
	}
	updated := decodeCanvas(t, w)
	if updated["x"] != float64(100) || updated["y"] != float64(42) || updated["text"] != "改后标题" {
		t.Fatalf("update merged = %v", updated)
	}

	// Update：id 不可改
	w = doCanvas(r, http.MethodPut, base+"/elements/"+id, map[string]any{"id": "hacked"})
	if w.Code != http.StatusOK {
		t.Fatalf("patch with id should be tolerated, got %d", w.Code)
	}
	if got := decodeCanvas(t, doCanvas(r, http.MethodGet, base+"/elements/"+id, nil)); got["id"] != id {
		t.Fatalf("element id changed: %v", got["id"])
	}

	// Delete：删除后再查 404
	w = doCanvas(r, http.MethodDelete, base+"/elements/"+id, nil)
	if w.Code != http.StatusOK {
		t.Fatalf("delete status = %d", w.Code)
	}
	if w := doCanvas(r, http.MethodGet, base+"/elements/"+id, nil); w.Code != http.StatusNotFound {
		t.Fatalf("get after delete status = %d", w.Code)
	}
	if w := doCanvas(r, http.MethodDelete, base+"/elements/"+id, nil); w.Code != http.StatusNotFound {
		t.Fatalf("double delete status = %d", w.Code)
	}

	// 统一错误格式：{"error":{code,message,detail}}
	w = doCanvas(r, http.MethodGet, "/api/v1/projects/"+uuid.NewString()+"/canvas/elements", nil)
	var errResp struct {
		Error struct {
			Code    int    `json:"code"`
			Message string `json:"message"`
		} `json:"error"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &errResp); err != nil || errResp.Error.Code != 404 {
		t.Fatalf("unified error format broken: %s", w.Body.String())
	}
}
