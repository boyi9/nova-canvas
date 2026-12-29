package repository

import (
	"context"
	"database/sql"
	"fmt"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"nova-canvas-backend/internal/models"
)

type pgUserRepo struct {
	db *gorm.DB
}

func NewUserRepository(db *gorm.DB) UserRepository {
	return &pgUserRepo{db: db}
}

func (r *pgUserRepo) Create(ctx context.Context, user *models.User) error {
	return r.db.WithContext(ctx).Create(user).Error
}

func (r *pgUserRepo) FindByID(ctx context.Context, id uuid.UUID) (*models.User, error) {
	var user models.User
	if err := r.db.WithContext(ctx).First(&user, "id = ?", id).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *pgUserRepo) FindByEmail(ctx context.Context, email string) (*models.User, error) {
	var user models.User
	if err := r.db.WithContext(ctx).Where("email = ?", email).First(&user).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *pgUserRepo) Update(ctx context.Context, user *models.User) error {
	return r.db.WithContext(ctx).Save(user).Error
}

func (r *pgUserRepo) UpdateCredits(ctx context.Context, id uuid.UUID, delta int) (int, error) {
	var newCredits int
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var user models.User
		if err := tx.First(&user, "id = ?", id).Error; err != nil {
			return err
		}
		newCredits = user.Credits + delta
		if newCredits < 0 {
			return fmt.Errorf("insufficient credits: have %d, need %d", user.Credits, -delta)
		}
		return tx.Model(&user).Update("credits", newCredits).Error
	})
	return newCredits, err
}

func (r *pgUserRepo) Delete(ctx context.Context, id uuid.UUID) error {
	return r.db.WithContext(ctx).Delete(&models.User{}, "id = ?", id).Error
}

type pgProjectRepo struct {
	db *gorm.DB
}

func NewProjectRepository(db *gorm.DB) ProjectRepository {
	return &pgProjectRepo{db: db}
}

func (r *pgProjectRepo) Create(ctx context.Context, project *models.Project) error {
	return r.db.WithContext(ctx).Create(project).Error
}

func (r *pgProjectRepo) FindByID(ctx context.Context, id uuid.UUID) (*models.Project, error) {
	var project models.Project
	if err := r.db.WithContext(ctx).Preload("User").First(&project, "id = ?", id).Error; err != nil {
		return nil, err
	}
	return &project, nil
}

func (r *pgProjectRepo) ListByUser(ctx context.Context, userID uuid.UUID, limit, offset int) ([]*models.Project, int64, error) {
	var projects []*models.Project
	var total int64

	query := r.db.WithContext(ctx).Where("user_id = ?", userID)
	if err := query.Model(&models.Project{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}

	if err := query.Order("updated_at DESC").Limit(limit).Offset(offset).Find(&projects).Error; err != nil {
		return nil, 0, err
	}
	return projects, total, nil
}

func (r *pgProjectRepo) Update(ctx context.Context, project *models.Project) error {
	return r.db.WithContext(ctx).Save(project).Error
}

// UpdateCanvasData 见 ProjectRepository 接口注释：条件更新 + 版本自增，
// 画布并发写的唯一安全路径（含历史行 version=0 的一次性引导）。
func (r *pgProjectRepo) UpdateCanvasData(ctx context.Context, id, userID uuid.UUID, data string, expectedVersion int) (bool, error) {
	result := r.db.WithContext(ctx).Model(&models.Project{}).
		Where("id = ? AND user_id = ? AND (version = ? OR version = 0)", id, userID, expectedVersion).
		Updates(map[string]any{
			"canvas_data": data,
			"version":     expectedVersion + 1,
			"updated_at":  time.Now(),
		})
	if result.Error != nil {
		return false, result.Error
	}
	return result.RowsAffected > 0, nil
}

func (r *pgProjectRepo) Delete(ctx context.Context, id uuid.UUID) error {
	return r.db.WithContext(ctx).Delete(&models.Project{}, "id = ?", id).Error
}

type pgGenerationRepo struct {
	db *gorm.DB
}

func NewGenerationRepository(db *gorm.DB) GenerationRepository {
	return &pgGenerationRepo{db: db}
}

func (r *pgGenerationRepo) Create(ctx context.Context, gen *models.Generation) error {
	return r.db.WithContext(ctx).Create(gen).Error
}

func (r *pgGenerationRepo) FindByID(ctx context.Context, id uuid.UUID) (*models.Generation, error) {
	var gen models.Generation
	if err := r.db.WithContext(ctx).First(&gen, "id = ?", id).Error; err != nil {
		return nil, err
	}
	return &gen, nil
}

func (r *pgGenerationRepo) FindByTaskID(ctx context.Context, taskID string) (*models.Generation, error) {
	var gen models.Generation
	if err := r.db.WithContext(ctx).Where("task_id = ?", taskID).First(&gen).Error; err != nil {
		return nil, err
	}
	return &gen, nil
}

func (r *pgGenerationRepo) UpdateStatus(ctx context.Context, id uuid.UUID, status, resultURL, resultMeta, errMsg string) error {
	updates := map[string]interface{}{
		"status": status,
	}
	if resultURL != "" {
		updates["result_url"] = resultURL
	}
	if resultMeta != "" {
		updates["result_meta"] = resultMeta
	}
	if errMsg != "" {
		updates["error"] = errMsg
	}
	return r.db.WithContext(ctx).Model(&models.Generation{}).Where("id = ?", id).Updates(updates).Error
}

func (r *pgGenerationRepo) ListByUser(ctx context.Context, userID uuid.UUID, limit, offset int) ([]*models.Generation, int64, error) {
	var gens []*models.Generation
	var total int64

	query := r.db.WithContext(ctx).Where("user_id = ?", userID)
	if err := query.Model(&models.Generation{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}

	if err := query.Order("created_at DESC").Limit(limit).Offset(offset).Find(&gens).Error; err != nil {
		return nil, 0, err
	}
	return gens, total, nil
}

func (r *pgGenerationRepo) ListPending(ctx context.Context, limit int) ([]*models.Generation, error) {
	var gens []*models.Generation
	// processing 为历史值（现统一写 pending），读侧保留兼容直到存量耗尽。
	err := r.db.WithContext(ctx).
		Where("status IN ?", []string{"pending", "processing"}).
		Order("created_at ASC").
		Limit(limit).
		Find(&gens).Error
	return gens, err
}

type pgTemplateRepo struct {
	db *gorm.DB
}

func NewTemplateRepository(db *gorm.DB) TemplateRepository {
	return &pgTemplateRepo{db: db}
}

func (r *pgTemplateRepo) Create(ctx context.Context, tpl *models.Template) error {
	return r.db.WithContext(ctx).Create(tpl).Error
}

func (r *pgTemplateRepo) FindByID(ctx context.Context, id uuid.UUID) (*models.Template, error) {
	var tpl models.Template
	if err := r.db.WithContext(ctx).First(&tpl, "id = ?", id).Error; err != nil {
		return nil, err
	}
	return &tpl, nil
}

func (r *pgTemplateRepo) ListByCategory(ctx context.Context, category string, limit, offset int) ([]*models.Template, int64, error) {
	var templates []*models.Template
	var total int64

	query := r.db.WithContext(ctx).Where("category = ?", category)
	if err := query.Model(&models.Template{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}

	if err := query.Limit(limit).Offset(offset).Find(&templates).Error; err != nil {
		return nil, 0, err
	}
	return templates, total, nil
}

func (r *pgTemplateRepo) ListAll(ctx context.Context, limit, offset int) ([]*models.Template, int64, error) {
	var templates []*models.Template
	var total int64

	if err := r.db.WithContext(ctx).Model(&models.Template{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}

	if err := r.db.WithContext(ctx).Limit(limit).Offset(offset).Find(&templates).Error; err != nil {
		return nil, 0, err
	}
	return templates, total, nil
}

// pgRefreshTokenRepo 实现 RefreshTokenRepository。
type pgRefreshTokenRepo struct {
	db *gorm.DB
}

func NewRefreshTokenRepository(db *gorm.DB) RefreshTokenRepository {
	return &pgRefreshTokenRepo{db: db}
}

func (r *pgRefreshTokenRepo) Create(ctx context.Context, token *models.RefreshToken) error {
	return r.db.WithContext(ctx).Create(token).Error
}

func (r *pgRefreshTokenRepo) FindByHash(ctx context.Context, hash string) (*models.RefreshToken, error) {
	var token models.RefreshToken
	if err := r.db.WithContext(ctx).Where("token_hash = ?", hash).First(&token).Error; err != nil {
		return nil, err
	}
	return &token, nil
}

func (r *pgRefreshTokenRepo) Revoke(ctx context.Context, id uuid.UUID) error {
	now := time.Now()
	return r.db.WithContext(ctx).Model(&models.RefreshToken{}).
		Where("id = ? AND revoked_at IS NULL", id).
		Update("revoked_at", now).Error
}

func (r *pgRefreshTokenRepo) RevokeAllByUser(ctx context.Context, userID uuid.UUID) error {
	now := time.Now()
	return r.db.WithContext(ctx).Model(&models.RefreshToken{}).
		Where("user_id = ? AND revoked_at IS NULL", userID).
		Update("revoked_at", now).Error
}

func (r *pgRefreshTokenRepo) DeleteExpired(ctx context.Context, now time.Time) error {
	// 只删自然过期的记录：已撤销但未过期的记录必须保留，
	// 否则旧令牌被重放时无法识别「已撤销」，也就无法触发全量撤销。
	return r.db.WithContext(ctx).
		Where("expires_at < ?", now).
		Delete(&models.RefreshToken{}).Error
}

// Compile-time interface checks
var (
	_ UserRepository      = (*pgUserRepo)(nil)
	_ ProjectRepository   = (*pgProjectRepo)(nil)
	_ GenerationRepository = (*pgGenerationRepo)(nil)
	_ TemplateRepository  = (*pgTemplateRepo)(nil)
	_ RefreshTokenRepository = (*pgRefreshTokenRepo)(nil)
)

// unused import workaround
var _ = sql.ErrNoRows
