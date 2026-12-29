package handlers

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"nova-canvas-backend/internal/canvasdoc"
	"nova-canvas-backend/internal/errs"
	"nova-canvas-backend/internal/models"
)

// 画布接口（创作域核心页）：整体保存/加载 + 图元 CRUD。
// 画布文档持久化在 Project.CanvasData，图元操作在其 JSON 文档上原位增删改查；
// 所有写操作都会自增文档 version，配合 if_version 提供乐观锁。

// parseParamUUID 解析路径参数中的 uuid。
func parseParamUUID(c *gin.Context, name string) (uuid.UUID, *errs.AppError) {
	id, err := uuid.Parse(c.Param(name))
	if err != nil {
		return uuid.Nil, errs.ErrBadRequest("invalid " + name)
	}
	return id, nil
}

// canvasErr 把 canvasdoc 包的领域错误映射为统一的 AppError。
func canvasErr(err error) *errs.AppError {
	switch {
	case errors.Is(err, canvasdoc.ErrTooLarge):
		return errs.New(http.StatusRequestEntityTooLarge, "Payload Too Large", err.Error())
	case errors.Is(err, canvasdoc.ErrInvalidJSON):
		return errs.ErrBadRequest("Canvas document is not valid JSON")
	case errors.Is(err, canvasdoc.ErrDuplicateElem):
		return errs.ErrConflict("Element id already exists")
	case errors.Is(err, canvasdoc.ErrInvalidElem):
		return errs.ErrBadRequest("Element requires a non-empty type")
	default:
		return errs.ErrInternal("Failed to process canvas document")
	}
}

// loadCanvas 统一完成归属校验（他人项目 404）与画布文档解析。
func (h *Handler) loadCanvas(c *gin.Context) (*models.Project, *canvasdoc.Document, *errs.AppError) {
	uid, _ := uuid.Parse(c.GetString("user_id"))
	pid, aerr := parseParamUUID(c, "id")
	if aerr != nil {
		return nil, nil, aerr
	}
	project, err := h.ProjectService.Get(c.Request.Context(), uid, pid)
	if err != nil {
		return nil, nil, errs.ErrNotFound("Project not found")
	}
	doc, err := canvasdoc.Parse([]byte(project.CanvasData))
	if err != nil {
		return nil, nil, canvasErr(err)
	}
	return project, doc, nil
}

// persistCanvas 版本自增并把文档写回项目（行级乐观锁条件更新）。
// 期望版本取进入时的 doc.Version（= 加载时的行版本）；版本冲突（他人先写）
// 返回 409，绝不整行 Save 盲写。
func (h *Handler) persistCanvas(c *gin.Context, project *models.Project, doc *canvasdoc.Document) *errs.AppError {
	expectedVersion := doc.Version
	doc.Bump()
	data, err := doc.Bytes()
	if err != nil {
		return canvasErr(err)
	}
	updated, err := h.Projects.UpdateCanvasData(c.Request.Context(), project.ID, project.UserID, string(data), expectedVersion)
	if err != nil {
		return errs.ErrInternal("Failed to save canvas")
	}
	if !updated {
		// 行版本不等于读取时的文档版本：他人已先行写入，本次变更不落盘。
		return errs.ErrConflict("Canvas version conflict")
	}
	project.CanvasData = string(data)
	project.Version = expectedVersion + 1
	return nil
}

// readJSONBody 读取请求体并限制画布大小上限。
func readJSONBody(c *gin.Context) ([]byte, *errs.AppError) {
	body, err := io.ReadAll(io.LimitReader(c.Request.Body, canvasdoc.MaxBytes+1))
	if err != nil {
		return nil, errs.ErrBadRequest("Failed to read request body")
	}
	if len(body) > canvasdoc.MaxBytes {
		return nil, errs.New(http.StatusRequestEntityTooLarge, "Payload Too Large",
			"Canvas payload exceeds 2MB limit")
	}
	return body, nil
}

// canvasResponse 在文档 map 上补充分层元信息后作为响应体。
func canvasResponse(project *models.Project, doc *canvasdoc.Document) map[string]any {
	resp := doc.Map()
	resp["project_id"] = project.ID
	resp["updated_at"] = project.UpdatedAt
	return resp
}

// SaveCanvas PUT /projects/:id/canvas
// 整体保存画布文档（全量替换，客户端为准）；?if_version=N 不匹配时返回 409。
func (h *Handler) SaveCanvas(c *gin.Context) {
	project, current, aerr := h.loadCanvas(c)
	if aerr != nil {
		errs.RespondError(c, aerr)
		return
	}

	if v := c.Query("if_version"); v != "" {
		want, err := strconv.Atoi(v)
		if err != nil || want != current.Version {
			errs.RespondError(c, errs.ErrConflict("Canvas version conflict"))
			return
		}
	}

	body, aerr := readJSONBody(c)
	if aerr != nil {
		errs.RespondError(c, aerr)
		return
	}
	doc, err := canvasdoc.Parse(body)
	if err != nil {
		errs.RespondError(c, canvasErr(err))
		return
	}

	// 服务端归一化：客户端未携带 id 的图元统一补 id，保证后续图元 CRUD 可寻址
	for _, el := range doc.Elements {
		if el.ID == "" {
			el.ID = uuid.NewString()
		}
	}

	// 忽略客户端携带的 version，以加载时的行版本为准（persistCanvas 内自增 + 条件更新）。
	doc.Version = current.Version
	if aerr := h.persistCanvas(c, project, doc); aerr != nil {
		errs.RespondError(c, aerr)
		return
	}
	c.JSON(http.StatusOK, canvasResponse(project, doc))
}

// LoadCanvas GET /projects/:id/canvas
func (h *Handler) LoadCanvas(c *gin.Context) {
	project, doc, aerr := h.loadCanvas(c)
	if aerr != nil {
		errs.RespondError(c, aerr)
		return
	}
	c.JSON(http.StatusOK, canvasResponse(project, doc))
}

// CreateElement POST /projects/:id/canvas/elements
// 新建图元：type 必填，id 缺省由服务端生成，返回 201 与最终图元。
func (h *Handler) CreateElement(c *gin.Context) {
	project, doc, aerr := h.loadCanvas(c)
	if aerr != nil {
		errs.RespondError(c, aerr)
		return
	}

	body, aerr := readJSONBody(c)
	if aerr != nil {
		errs.RespondError(c, aerr)
		return
	}
	var raw map[string]any
	if err := json.Unmarshal(body, &raw); err != nil {
		errs.RespondError(c, errs.ErrBadRequest("Element must be a JSON object"))
		return
	}

	el := canvasdoc.NewElement(raw)
	if err := doc.Add(el); err != nil {
		errs.RespondError(c, canvasErr(err))
		return
	}
	if aerr := h.persistCanvas(c, project, doc); aerr != nil {
		errs.RespondError(c, aerr)
		return
	}
	c.JSON(http.StatusCreated, el.Map())
}

// ListElements GET /projects/:id/canvas/elements?type=
func (h *Handler) ListElements(c *gin.Context) {
	project, doc, aerr := h.loadCanvas(c)
	if aerr != nil {
		errs.RespondError(c, aerr)
		return
	}

	typeFilter := c.Query("type")
	items := make([]map[string]any, 0, len(doc.Elements))
	for _, e := range doc.Elements {
		if typeFilter != "" && e.Type != typeFilter {
			continue
		}
		items = append(items, e.Map())
	}
	c.JSON(http.StatusOK, gin.H{
		"project_id": project.ID,
		"version":    doc.Version,
		"total":      len(items),
		"elements":   items,
	})
}

// GetElement GET /projects/:id/canvas/elements/:element_id
func (h *Handler) GetElement(c *gin.Context) {
	_, doc, aerr := h.loadCanvas(c)
	if aerr != nil {
		errs.RespondError(c, aerr)
		return
	}

	el := doc.Element(c.Param("element_id"))
	if el == nil {
		errs.RespondError(c, errs.ErrNotFound("Element not found"))
		return
	}
	c.JSON(http.StatusOK, el.Map())
}

// UpdateElement PUT /projects/:id/canvas/elements/:element_id
// 部分更新：patch 顶层字段浅合并，未提及字段保留，id 不可改。
func (h *Handler) UpdateElement(c *gin.Context) {
	project, doc, aerr := h.loadCanvas(c)
	if aerr != nil {
		errs.RespondError(c, aerr)
		return
	}

	body, aerr := readJSONBody(c)
	if aerr != nil {
		errs.RespondError(c, aerr)
		return
	}
	var patch map[string]any
	if err := json.Unmarshal(body, &patch); err != nil {
		errs.RespondError(c, errs.ErrBadRequest("Patch must be a JSON object"))
		return
	}

	el, err := doc.Patch(c.Param("element_id"), patch)
	if err != nil {
		errs.RespondError(c, canvasErr(err))
		return
	}
	if el == nil {
		errs.RespondError(c, errs.ErrNotFound("Element not found"))
		return
	}
	if aerr := h.persistCanvas(c, project, doc); aerr != nil {
		errs.RespondError(c, aerr)
		return
	}
	c.JSON(http.StatusOK, el.Map())
}

// DeleteElement DELETE /projects/:id/canvas/elements/:element_id
func (h *Handler) DeleteElement(c *gin.Context) {
	project, doc, aerr := h.loadCanvas(c)
	if aerr != nil {
		errs.RespondError(c, aerr)
		return
	}

	id := c.Param("element_id")
	if !doc.Remove(id) {
		errs.RespondError(c, errs.ErrNotFound("Element not found"))
		return
	}
	if aerr := h.persistCanvas(c, project, doc); aerr != nil {
		errs.RespondError(c, aerr)
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Element deleted", "project_id": project.ID, "element_id": id})
}
