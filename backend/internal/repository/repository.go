package repository

import (
	"context"
	"time"

	"github.com/google/uuid"
	"nova-canvas-backend/internal/models"
)

type UserRepository interface {
	Create(ctx context.Context, user *models.User) error
	FindByID(ctx context.Context, id uuid.UUID) (*models.User, error)
	FindByEmail(ctx context.Context, email string) (*models.User, error)
	Update(ctx context.Context, user *models.User) error
	UpdateCredits(ctx context.Context, id uuid.UUID, delta int) (int, error)
	Delete(ctx context.Context, id uuid.UUID) error
}

type ProjectRepository interface {
	Create(ctx context.Context, project *models.Project) error
	FindByID(ctx context.Context, id uuid.UUID) (*models.Project, error)
	ListByUser(ctx context.Context, userID uuid.UUID, limit, offset int) ([]*models.Project, int64, error)
	Update(ctx context.Context, project *models.Project) error
	// UpdateCanvasData 条件更新画布文档（行级乐观锁）：
	// 仅当行版本等于 expectedVersion（或行版本仍为 0——历史数据首次迁移）时写入
	// canvas_data 并把 version 自增到 expectedVersion+1；返回是否确有更新
	// （false = 版本冲突，调用方应返回 409）。画布写路径必须走这里，
	// 严禁整行 Save 覆盖（会绕过乐观锁造成并发丢失更新）。
	UpdateCanvasData(ctx context.Context, id, userID uuid.UUID, data string, expectedVersion int) (bool, error)
	Delete(ctx context.Context, id uuid.UUID) error
}

type GenerationRepository interface {
	Create(ctx context.Context, gen *models.Generation) error
	FindByID(ctx context.Context, id uuid.UUID) (*models.Generation, error)
	FindByTaskID(ctx context.Context, taskID string) (*models.Generation, error)
	UpdateStatus(ctx context.Context, id uuid.UUID, status, resultURL, resultMeta, errMsg string) error
	ListByUser(ctx context.Context, userID uuid.UUID, limit, offset int) ([]*models.Generation, int64, error)
	ListPending(ctx context.Context, limit int) ([]*models.Generation, error)
}

type TemplateRepository interface {
	Create(ctx context.Context, tpl *models.Template) error
	FindByID(ctx context.Context, id uuid.UUID) (*models.Template, error)
	ListByCategory(ctx context.Context, category string, limit, offset int) ([]*models.Template, int64, error)
	ListAll(ctx context.Context, limit, offset int) ([]*models.Template, int64, error)
}

type Repos struct {
	Users         UserRepository
	Projects      ProjectRepository
	Generations   GenerationRepository
	Templates     TemplateRepository
	RefreshTokens RefreshTokenRepository
}

// RefreshTokenRepository 管理刷新令牌的持久化与撤销。
// 以哈希检索（不存明文），撤销为软删除标记，过期清理由登录/刷新时顺带触发。
type RefreshTokenRepository interface {
	Create(ctx context.Context, token *models.RefreshToken) error
	FindByHash(ctx context.Context, hash string) (*models.RefreshToken, error)
	Revoke(ctx context.Context, id uuid.UUID) error
	RevokeAllByUser(ctx context.Context, userID uuid.UUID) error
	DeleteExpired(ctx context.Context, now time.Time) error
}
