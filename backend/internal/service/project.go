// Package service 承载业务用例层：handler 只负责 HTTP 绑定/响应，
// service 负责鉴权归属、业务规则与仓储编排，repository 只负责持久化。
package service

import (
	"context"
	"strings"

	"github.com/google/uuid"
	"nova-canvas-backend/internal/canvasdoc"
	"nova-canvas-backend/internal/errs"
	"nova-canvas-backend/internal/models"
	"nova-canvas-backend/internal/repository"
)

// 分页上限：避免客户端传入超大 limit 拖垮数据库。
const (
	defaultPageLimit = 20
	maxPageLimit     = 100
)

// 画布文档经 PUT /projects 直写曾被用于绕过 canvas 端点的 2MB/JSON/if_version
// 三道防线，且构成并发丢失更新的第三条写路径；现在一律拒绝：
// 画布数据只能经 PUT /projects/:id/canvas（行级乐观锁）写入。
var errCanvasDataViaProject = errs.ErrBadRequest("canvas_data must be saved via PUT /projects/:id/canvas")

// projectStatuses 是项目状态白名单（自由字符串曾可写入任意脏值）。
var projectStatuses = map[string]struct{}{"draft": {}, "published": {}, "archived": {}}

// validateCanvasData 校验初始画布文档：合法 JSON 且不超过 canvasdoc.MaxBytes。
func validateCanvasData(data string) error {
	if _, err := canvasdoc.Parse([]byte(data)); err != nil {
		return errs.ErrBadRequest("canvas_data is not a valid canvas document")
	}
	return nil
}

// ProjectInput 是创建/更新项目的领域输入（与 HTTP DTO 解耦）。
type ProjectInput struct {
	Name        string
	Description string
	Scene       string
	CanvasData  string
	Status      string
}

type ProjectService struct {
	projects repository.ProjectRepository
}

func NewProjectService(projects repository.ProjectRepository) *ProjectService {
	return &ProjectService{projects: projects}
}

func (s *ProjectService) List(ctx context.Context, userID uuid.UUID, limit, offset int) ([]*models.Project, int64, error) {
	return s.projects.ListByUser(ctx, userID, clampLimit(limit), clampOffset(offset))
}

func (s *ProjectService) Create(ctx context.Context, userID uuid.UUID, in ProjectInput) (*models.Project, error) {
	if strings.TrimSpace(in.Name) == "" || strings.TrimSpace(in.Scene) == "" {
		return nil, errs.ErrBadRequest("name and scene are required")
	}
	if len(in.Name) > 255 {
		return nil, errs.ErrBadRequest("name is too long (max 255)")
	}
	canvasData := in.CanvasData
	if canvasData == "" {
		canvasData = "{}"
	}
	if err := validateCanvasData(canvasData); err != nil {
		return nil, err
	}
	project := &models.Project{
		ID:          uuid.New(),
		UserID:      userID,
		Name:        in.Name,
		Description: in.Description,
		Scene:       in.Scene,
		CanvasData:  canvasData,
		Status:      "draft",
	}
	if err := s.projects.Create(ctx, project); err != nil {
		return nil, errs.ErrInternal("Failed to create project")
	}
	return project, nil
}

// Get 统一做对象级权限校验：他人的项目按 404 处理，不泄露存在性。
func (s *ProjectService) Get(ctx context.Context, userID, projectID uuid.UUID) (*models.Project, error) {
	project, err := s.projects.FindByID(ctx, projectID)
	if err != nil || project.UserID != userID {
		return nil, errs.ErrNotFound("Project not found")
	}
	return project, nil
}

func (s *ProjectService) Update(ctx context.Context, userID, projectID uuid.UUID, in ProjectInput) (*models.Project, error) {
	// 画布数据不允许经此端点修改：会绕过 canvas 端点的大小/JSON/乐观锁防线。
	if in.CanvasData != "" {
		return nil, errCanvasDataViaProject
	}
	if len(in.Name) > 255 {
		return nil, errs.ErrBadRequest("name is too long (max 255)")
	}
	if in.Status != "" {
		if _, ok := projectStatuses[in.Status]; !ok {
			return nil, errs.ErrBadRequest("invalid status (draft/published/archived)")
		}
	}
	project, err := s.Get(ctx, userID, projectID)
	if err != nil {
		return nil, err
	}
	// 空字符串表示「不修改该字段」，与既有 PATCH 语义保持一致。
	if in.Name != "" {
		project.Name = in.Name
	}
	if in.Description != "" {
		project.Description = in.Description
	}
	if in.Status != "" {
		project.Status = in.Status
	}
	if err := s.projects.Update(ctx, project); err != nil {
		return nil, errs.ErrInternal("Failed to update project")
	}
	return project, nil
}

func (s *ProjectService) Delete(ctx context.Context, userID, projectID uuid.UUID) error {
	if _, err := s.Get(ctx, userID, projectID); err != nil {
		return err
	}
	if err := s.projects.Delete(ctx, projectID); err != nil {
		return errs.ErrInternal("Failed to delete project")
	}
	return nil
}

func clampLimit(limit int) int {
	if limit <= 0 {
		return defaultPageLimit
	}
	if limit > maxPageLimit {
		return maxPageLimit
	}
	return limit
}

func clampOffset(offset int) int {
	if offset < 0 {
		return 0
	}
	return offset
}
