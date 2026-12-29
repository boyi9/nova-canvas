package handlers

import (
	"context"
	"errors"
	"net/http"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"nova-canvas-backend/internal/models"
	"nova-canvas-backend/internal/taskqueue"
)

// fakeEnqueuer 记录入队调用，可注入失败模拟降级。
type fakeEnqueuer struct {
	images      []taskqueue.ImageTaskPayload
	videos      []taskqueue.VideoTaskPayload
	styles      []taskqueue.StyleTransferPayload
	failNextErr error
}

func (f *fakeEnqueuer) EnqueueImageTask(p taskqueue.ImageTaskPayload) error {
	if f.failNextErr != nil {
		return f.failNextErr
	}
	f.images = append(f.images, p)
	return nil
}

func (f *fakeEnqueuer) EnqueueVideoTask(p taskqueue.VideoTaskPayload) error {
	if f.failNextErr != nil {
		return f.failNextErr
	}
	f.videos = append(f.videos, p)
	return nil
}

func (f *fakeEnqueuer) EnqueueStyleTransfer(p taskqueue.StyleTransferPayload) error {
	if f.failNextErr != nil {
		return f.failNextErr
	}
	f.styles = append(f.styles, p)
	return nil
}

type generateFakeUserRepo struct{ user *models.User }

func (r *generateFakeUserRepo) Create(context.Context, *models.User) error { return nil }
func (r *generateFakeUserRepo) FindByID(_ context.Context, id uuid.UUID) (*models.User, error) {
	if r.user != nil && r.user.ID == id {
		return r.user, nil
	}
	return nil, errors.New("not found")
}
func (r *generateFakeUserRepo) FindByEmail(context.Context, string) (*models.User, error) {
	return nil, errors.New("not found")
}
func (r *generateFakeUserRepo) Update(context.Context, *models.User) error { return nil }
func (r *generateFakeUserRepo) UpdateCredits(context.Context, uuid.UUID, int) (int, error) {
	return 99, nil
}
func (r *generateFakeUserRepo) Delete(context.Context, uuid.UUID) error { return nil }

type generateFakeGenRepo struct{ created []*models.Generation }

func (r *generateFakeGenRepo) Create(_ context.Context, gen *models.Generation) error {
	r.created = append(r.created, gen)
	return nil
}
func (r *generateFakeGenRepo) FindByID(context.Context, uuid.UUID) (*models.Generation, error) {
	return nil, errors.New("not found")
}
func (r *generateFakeGenRepo) FindByTaskID(context.Context, string) (*models.Generation, error) {
	return nil, errors.New("not found")
}
func (r *generateFakeGenRepo) UpdateStatus(context.Context, uuid.UUID, string, string, string, string) error {
	return nil
}
func (r *generateFakeGenRepo) ListByUser(context.Context, uuid.UUID, int, int) ([]*models.Generation, int64, error) {
	return nil, 0, nil
}
func (r *generateFakeGenRepo) ListPending(context.Context, int) ([]*models.Generation, error) {
	return nil, nil
}

func setupGenerateRouter(queue GenerationEnqueuer) (*gin.Engine, *fakeEnqueuer, *generateFakeGenRepo) {
	gin.SetMode(gin.TestMode)
	users := &generateFakeUserRepo{user: &models.User{ID: uuid.MustParse(canvasTestUser), Credits: 100}}
	gens := &generateFakeGenRepo{}
	h := NewHandler(users, nil, gens, nil)
	h.Queue = queue
	var enqueuer *fakeEnqueuer
	if queue == nil {
		enqueuer = &fakeEnqueuer{}
	} else {
		enqueuer, _ = queue.(*fakeEnqueuer)
	}
	r := gin.New()
	r.Use(func(c *gin.Context) { c.Set("user_id", canvasTestUser); c.Next() })
	v1 := r.Group("/api/v1")
	{
		v1.POST("/generate/image", h.GenerateImage)
		v1.POST("/generate/video", h.GenerateVideo)
	}
	return r, enqueuer, gens
}

// H4 回归：生成端点此前从不入队（asynq 队列无生产者），任务永远 pending；
// 现在 Create 成功后必须入队，且 payload 携带任务身份与参数。
func TestGenerateImageEnqueuesTask(t *testing.T) {
	r, enqueuer, gens := setupGenerateRouter(&fakeEnqueuer{})

	w := doCanvas(r, http.MethodPost, "/api/v1/generate/image", map[string]any{
		"prompt": "a red car", "width": 640, "height": 480, "style": "photo",
	})
	if w.Code != http.StatusAccepted {
		t.Fatalf("generate status = %d, body = %s", w.Code, w.Body.String())
	}
	if len(gens.created) != 1 {
		t.Fatalf("expected 1 generation record, got %d", len(gens.created))
	}
	if len(enqueuer.images) != 1 {
		t.Fatalf("expected 1 enqueued image task, got %d", len(enqueuer.images))
	}
	payload := enqueuer.images[0]
	if payload.TaskID != gens.created[0].TaskID || payload.GenerationID != gens.created[0].ID.String() {
		t.Fatalf("payload identity mismatch: %+v vs gen %+v", payload, gens.created[0])
	}
	if payload.Prompt != "a red car" || payload.Width != 640 || payload.Height != 480 {
		t.Fatalf("payload params mismatch: %+v", payload)
	}
}

func TestGenerateVideoEnqueuesTask(t *testing.T) {
	r, enqueuer, _ := setupGenerateRouter(&fakeEnqueuer{})

	w := doCanvas(r, http.MethodPost, "/api/v1/generate/video", map[string]any{"prompt": "clip", "duration": 8})
	if w.Code != http.StatusAccepted {
		t.Fatalf("generate status = %d, body = %s", w.Code, w.Body.String())
	}
	if len(enqueuer.videos) != 1 || enqueuer.videos[0].Duration != 8 {
		t.Fatalf("video enqueue mismatch: %+v", enqueuer.videos)
	}
}

// 入队失败必须降级：已扣积分的请求仍返回 202，任务保持 pending（运维经日志可见）。
func TestGenerateEnqueueFailureDegrades(t *testing.T) {
	r, _, gens := setupGenerateRouter(&fakeEnqueuer{failNextErr: errors.New("redis down")})

	w := doCanvas(r, http.MethodPost, "/api/v1/generate/image", map[string]any{"prompt": "x"})
	if w.Code != http.StatusAccepted {
		t.Fatalf("degraded generate status = %d, body = %s", w.Code, w.Body.String())
	}
	if len(gens.created) != 1 || gens.created[0].Status != "pending" {
		t.Fatalf("degraded task must stay pending, got %+v", gens.created)
	}
}

// Queue 为 nil（测试/最小部署）时跳过入队，不 panic。
func TestGenerateWithoutQueueStillAccepted(t *testing.T) {
	r, _, gens := setupGenerateRouter(nil)

	w := doCanvas(r, http.MethodPost, "/api/v1/generate/image", map[string]any{"prompt": "x"})
	if w.Code != http.StatusAccepted {
		t.Fatalf("generate without queue status = %d", w.Code)
	}
	if len(gens.created) != 1 {
		t.Fatalf("generation must still be created, got %d", len(gens.created))
	}
}
