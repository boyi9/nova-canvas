package handlers

import (
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
	"nova-canvas-backend/internal/aimodel"
	"nova-canvas-backend/internal/errs"
	"nova-canvas-backend/internal/models"
	"nova-canvas-backend/internal/repository"
	"nova-canvas-backend/internal/security"
	"nova-canvas-backend/internal/service"
	"nova-canvas-backend/internal/taskqueue"
)

type Handler struct {
	Users       repository.UserRepository
	Projects    repository.ProjectRepository
	Generations repository.GenerationRepository
	Templates   repository.TemplateRepository

	// 业务用例层：handler 不直接编排多个仓储，统一走 service。
	ProjectService    *service.ProjectService
	GenerationService *service.GenerationService

	// Queue 是生成任务的异步入队器（taskqueue.RedisQueue）。为 nil（测试/降级）时
	// 跳过入队，任务保持 pending；生成端点必须在 Create 成功后入队，
	// 否则 asynq 处理器没有可消费的任务（历史上从未接线）。
	Queue GenerationEnqueuer

	// 认证依赖由 EnableAuth 注入（见 auth.go），存量测试可以不构造这些依赖。
	Tokens        *security.TokenManager
	RefreshTokens repository.RefreshTokenRepository
	RefreshTTL    time.Duration
	CookieSecure  bool
	CookieDomain  string

	// 媒体上传落盘目录（media.go），为空时使用 data/uploads。
	UploadDir string
}

// GenerationEnqueuer 是生成端点需要的入队面（taskqueue.RedisQueue 实现）。
// 入队失败一律降级：记日志、任务保持 pending，绝不让已扣积分的请求 500。
type GenerationEnqueuer interface {
	EnqueueImageTask(payload taskqueue.ImageTaskPayload) error
	EnqueueVideoTask(payload taskqueue.VideoTaskPayload) error
	EnqueueStyleTransfer(payload taskqueue.StyleTransferPayload) error
}

func NewHandler(u repository.UserRepository, p repository.ProjectRepository, g repository.GenerationRepository, t repository.TemplateRepository) *Handler {
	return &Handler{
		Users:             u,
		Projects:          p,
		Generations:       g,
		Templates:         t,
		ProjectService:    service.NewProjectService(p),
		GenerationService: service.NewGenerationService(g, u),
	}
}

// chargeAIUsage 为直连 AI 端点扣减积分（与 /generate/* 的计费口径一致），
// 防止单账号刷爆付费 API Key。Users 仓储未注入（测试/最小部署）时跳过计费。
func (h *Handler) chargeAIUsage(c *gin.Context, cost int) bool {
	if h.Users == nil || cost <= 0 {
		return true
	}
	uid, _ := uuid.Parse(c.GetString("user_id"))
	if uid == uuid.Nil {
		errs.RespondError(c, errs.ErrUnauthorized("authentication required"))
		return false
	}
	if _, err := h.Users.UpdateCredits(c.Request.Context(), uid, -cost); err != nil {
		errs.RespondError(c, errs.ErrInsufficientCredits("AI usage requires "+strconv.Itoa(cost)+" credits"))
		return false
	}
	return true
}

func (h *Handler) Register(c *gin.Context) {
	var req struct {
		Email    string `json:"email" binding:"required,email"`
		Password string `json:"password" binding:"required,min=8,max=72"`
		Name     string `json:"name" binding:"required,min=1,max=100"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		errs.RespondError(c, errs.ErrBadRequest(err.Error()))
		return
	}

	existing, _ := h.Users.FindByEmail(c.Request.Context(), req.Email)
	if existing != nil {
		errs.RespondError(c, errs.ErrConflict("Email already registered"))
		return
	}

	hashed, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		errs.RespondError(c, errs.ErrInternal("Failed to hash password"))
		return
	}

	user := &models.User{
		ID:       uuid.New(),
		Email:    req.Email,
		Password: string(hashed),
		Name:     req.Name,
		Plan:     "free",
		Credits:  100,
	}

	if err := h.Users.Create(c.Request.Context(), user); err != nil {
		errs.RespondError(c, errs.ErrInternal("Failed to create user"))
		return
	}

	access, err := h.issueSession(c, user)
	if err != nil {
		errs.RespondError(c, errs.ErrInternal("Failed to create session"))
		return
	}

	c.JSON(http.StatusCreated, h.sessionResponse(user, access))
}

// dummyPasswordHash 用于「邮箱不存在」时仍执行一次 bcrypt 校验，
// 让两种失败路径的响应耗时接近，降低通过时序枚举账号的风险。
const dummyPasswordHash = "$2a$10$BVlpK0uOPiOlxljuz/RrWupWO/f7vJ.tx6x1l.ZOxdn5VKQMdfvg."

func (h *Handler) Login(c *gin.Context) {
	var req struct {
		Email    string `json:"email" binding:"required,email"`
		Password string `json:"password" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		errs.RespondError(c, errs.ErrBadRequest(err.Error()))
		return
	}

	user, err := h.Users.FindByEmail(c.Request.Context(), req.Email)
	if err != nil {
		_ = bcrypt.CompareHashAndPassword([]byte(dummyPasswordHash), []byte(req.Password))
		errs.RespondError(c, errs.ErrUnauthorized("Invalid email or password"))
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.Password)); err != nil {
		errs.RespondError(c, errs.ErrUnauthorized("Invalid email or password"))
		return
	}

	access, err := h.issueSession(c, user)
	if err != nil {
		errs.RespondError(c, errs.ErrInternal("Failed to create session"))
		return
	}

	c.JSON(http.StatusOK, h.sessionResponse(user, access))
}

func (h *Handler) GetProfile(c *gin.Context) {
	userID := c.GetString("user_id")
	uid, _ := uuid.Parse(userID)

	user, err := h.Users.FindByID(c.Request.Context(), uid)
	if err != nil {
		errs.RespondError(c, errs.ErrNotFound("User not found"))
		return
	}
	c.JSON(http.StatusOK, user)
}

func (h *Handler) UpdateProfile(c *gin.Context) {
	userID := c.GetString("user_id")
	uid, _ := uuid.Parse(userID)

	user, err := h.Users.FindByID(c.Request.Context(), uid)
	if err != nil {
		errs.RespondError(c, errs.ErrNotFound("User not found"))
		return
	}

	var req struct {
		Name   string `json:"name" binding:"max=100"`
		Avatar string `json:"avatar" binding:"max=500"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		errs.RespondError(c, errs.ErrBadRequest(err.Error()))
		return
	}
	// avatar 只允许 http(s) URL，防注入任意协议/脚本串（超长/非法 → 400 而非 500）。
	if req.Avatar != "" && !strings.HasPrefix(req.Avatar, "http://") && !strings.HasPrefix(req.Avatar, "https://") {
		errs.RespondError(c, errs.ErrBadRequest("avatar must be an http(s) URL"))
		return
	}

	if req.Name != "" {
		user.Name = req.Name
	}
	if req.Avatar != "" {
		user.Avatar = req.Avatar
	}

	if err := h.Users.Update(c.Request.Context(), user); err != nil {
		errs.RespondError(c, errs.ErrInternal("Failed to update profile"))
		return
	}
	c.JSON(http.StatusOK, user)
}

func (h *Handler) HealthCheck(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"status": "healthy", "service": "nova-canvas-backend", "version": "1.0.0"})
}

// clampPage 与 service 层的分页钳制保持同一口径：limit∈(0,100]、offset≥0。
func clampPage(limit, offset int) (int, int) {
	if limit <= 0 {
		limit = 20
	}
	if limit > 100 {
		limit = 100
	}
	if offset < 0 {
		offset = 0
	}
	return limit, offset
}

func (h *Handler) ListProjects(c *gin.Context) {
	userID := c.GetString("user_id")
	uid, _ := uuid.Parse(userID)

	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))

	projects, total, err := h.ProjectService.List(c.Request.Context(), uid, limit, offset)
	if err != nil {
		errs.RespondError(c, errs.ErrInternal("Failed to list projects"))
		return
	}

	c.JSON(http.StatusOK, gin.H{"projects": projects, "total": total})
}

func (h *Handler) CreateProject(c *gin.Context) {
	userID := c.GetString("user_id")
	uid, _ := uuid.Parse(userID)

	var req struct {
		Name        string `json:"name" binding:"required"`
		Description string `json:"description"`
		Scene       string `json:"scene" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		errs.RespondError(c, errs.ErrBadRequest(err.Error()))
		return
	}

	project, err := h.ProjectService.Create(c.Request.Context(), uid, service.ProjectInput{
		Name:        req.Name,
		Description: req.Description,
		Scene:       req.Scene,
	})
	if err != nil {
		errs.Respond(c, err)
		return
	}

	c.JSON(http.StatusCreated, project)
}

func (h *Handler) GetProject(c *gin.Context) {
	userID := c.GetString("user_id")
	uid, _ := uuid.Parse(userID)
	pid, aerr := parseParamUUID(c, "id")
	if aerr != nil {
		errs.RespondError(c, aerr)
		return
	}

	project, err := h.ProjectService.Get(c.Request.Context(), uid, pid)
	if err != nil {
		errs.Respond(c, err)
		return
	}
	c.JSON(http.StatusOK, project)
}

func (h *Handler) UpdateProject(c *gin.Context) {
	userID := c.GetString("user_id")
	uid, _ := uuid.Parse(userID)
	pid, aerr := parseParamUUID(c, "id")
	if aerr != nil {
		errs.RespondError(c, aerr)
		return
	}

	var req struct {
		Name        string `json:"name"`
		Description string `json:"description"`
		CanvasData  string `json:"canvas_data"`
		Status      string `json:"status"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		errs.RespondError(c, errs.ErrBadRequest(err.Error()))
		return
	}

	project, err := h.ProjectService.Update(c.Request.Context(), uid, pid, service.ProjectInput{
		Name:        req.Name,
		Description: req.Description,
		CanvasData:  req.CanvasData,
		Status:      req.Status,
	})
	if err != nil {
		errs.Respond(c, err)
		return
	}
	c.JSON(http.StatusOK, project)
}

func (h *Handler) DeleteProject(c *gin.Context) {
	userID := c.GetString("user_id")
	uid, _ := uuid.Parse(userID)
	pid, aerr := parseParamUUID(c, "id")
	if aerr != nil {
		errs.RespondError(c, aerr)
		return
	}

	if err := h.ProjectService.Delete(c.Request.Context(), uid, pid); err != nil {
		errs.Respond(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Project deleted"})
}

func (h *Handler) GenerateImage(c *gin.Context) {
	userID := c.GetString("user_id")
	uid, _ := uuid.Parse(userID)

	var req struct {
		Prompt string `json:"prompt" binding:"required"`
		Width  int    `json:"width"`
		Height int    `json:"height"`
		Style  string `json:"style"`
		Plan   string `json:"plan"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		errs.RespondError(c, errs.ErrBadRequest(err.Error()))
		return
	}

	if req.Width == 0 {
		req.Width = 800
	}
	if req.Height == 0 {
		req.Height = 800
	}

	gen, newCredits, err := h.GenerationService.Create(c.Request.Context(), uid, service.GenerationInput{
		Type:               "image",
		Prompt:             req.Prompt,
		Params:             marshalParams(map[string]any{"width": req.Width, "height": req.Height, "style": req.Style}),
		Cost:               1,
		InsufficientDetail: "No credits remaining",
	})
	if err != nil {
		errs.Respond(c, err)
		return
	}

	// 任务入队：失败降级（记日志保持 pending），已扣积分的请求不因此失败。
	if h.Queue != nil {
		if err := h.Queue.EnqueueImageTask(taskqueue.ImageTaskPayload{
			GenerationID: gen.ID.String(),
			TaskID:       gen.TaskID,
			Prompt:       req.Prompt,
			Width:        req.Width,
			Height:       req.Height,
			Style:        req.Style,
		}); err != nil {
			log.Printf("[GENERATE] enqueue image task %s failed (stays pending): %v", gen.TaskID, err)
		}
	}

	c.JSON(http.StatusAccepted, gin.H{
		"task_id": gen.TaskID,
		"status":  gen.Status,
		"credits": newCredits,
	})
}

func (h *Handler) GenerateVideo(c *gin.Context) {
	userID := c.GetString("user_id")
	uid, _ := uuid.Parse(userID)

	var req struct {
		Prompt   string `json:"prompt" binding:"required"`
		Duration int    `json:"duration"`
		Style    string `json:"style"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		errs.RespondError(c, errs.ErrBadRequest(err.Error()))
		return
	}

	gen, newCredits, err := h.GenerationService.Create(c.Request.Context(), uid, service.GenerationInput{
		Type:               "video",
		Prompt:             req.Prompt,
		Params:             marshalParams(map[string]any{"duration": req.Duration, "style": req.Style}),
		Cost:               10,
		InsufficientDetail: "Video generation requires 10 credits",
	})
	if err != nil {
		errs.Respond(c, err)
		return
	}

	if h.Queue != nil {
		if err := h.Queue.EnqueueVideoTask(taskqueue.VideoTaskPayload{
			GenerationID: gen.ID.String(),
			TaskID:       gen.TaskID,
			Prompt:       req.Prompt,
			Duration:     req.Duration,
			Style:        req.Style,
		}); err != nil {
			log.Printf("[GENERATE] enqueue video task %s failed (stays pending): %v", gen.TaskID, err)
		}
	}

	c.JSON(http.StatusAccepted, gin.H{
		"task_id": gen.TaskID,
		"status":  gen.Status,
		"credits": newCredits,
	})
}

func (h *Handler) StyleTransfer(c *gin.Context) {
	userID := c.GetString("user_id")
	uid, _ := uuid.Parse(userID)

	var req struct {
		ImageURL string  `json:"image_url" binding:"required"`
		Style    string  `json:"style" binding:"required"`
		Strength float64 `json:"strength"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		errs.RespondError(c, errs.ErrBadRequest(err.Error()))
		return
	}

	gen, newCredits, err := h.GenerationService.Create(c.Request.Context(), uid, service.GenerationInput{
		Type:               "style_transfer",
		Prompt:             req.ImageURL,
		Params:             marshalParams(map[string]any{"style": req.Style, "strength": req.Strength}),
		Cost:               1,
		InsufficientDetail: "No credits remaining",
	})
	if err != nil {
		errs.Respond(c, err)
		return
	}

	if h.Queue != nil {
		if err := h.Queue.EnqueueStyleTransfer(taskqueue.StyleTransferPayload{
			GenerationID: gen.ID.String(),
			TaskID:       gen.TaskID,
			ImageURL:     req.ImageURL,
			Style:        req.Style,
			Strength:     req.Strength,
		}); err != nil {
			log.Printf("[GENERATE] enqueue style transfer task %s failed (stays pending): %v", gen.TaskID, err)
		}
	}

	c.JSON(http.StatusAccepted, gin.H{
		"task_id": gen.TaskID,
		"status":  gen.Status,
		"credits": newCredits,
	})
}

func (h *Handler) GetGenerationStatus(c *gin.Context) {
	userID := c.GetString("user_id")
	uid, _ := uuid.Parse(userID)
	taskID := c.Param("task_id")

	gen, err := h.GenerationService.Status(c.Request.Context(), uid, taskID)
	if err != nil {
		errs.Respond(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"task_id":    gen.TaskID,
		"type":       gen.Type,
		"status":     gen.Status,
		"result_url": gen.ResultURL,
		"error":      gen.Error,
	})
}

func (h *Handler) ListTemplates(c *gin.Context) {
	category := c.Query("category")
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))
	// 与 projects 列表同一钳制口径：limit∈(0,100]、offset≥0（负 limit 在 GORM 中等于取消 LIMIT 全表）。
	limit, offset = clampPage(limit, offset)

	var templates []*models.Template
	var total int64
	var err error

	if category != "" {
		templates, total, err = h.Templates.ListByCategory(c.Request.Context(), category, limit, offset)
	} else {
		templates, total, err = h.Templates.ListAll(c.Request.Context(), limit, offset)
	}

	if err != nil {
		errs.RespondError(c, errs.ErrInternal("Failed to list templates"))
		return
	}

	c.JSON(http.StatusOK, gin.H{"templates": templates, "total": total})
}

func (h *Handler) GetTemplate(c *gin.Context) {
	id := c.Param("id")
	tid, _ := uuid.Parse(id)

	tpl, err := h.Templates.FindByID(c.Request.Context(), tid)
	if err != nil {
		errs.RespondError(c, errs.ErrNotFound("Template not found"))
		return
	}
	c.JSON(http.StatusOK, tpl)
}

type ComplianceViolation struct {
	Keyword    string `json:"keyword"`
	Category   string `json:"category"`
	Suggestion string `json:"suggestion"`
}

func checkComplianceText(text string) (violations []ComplianceViolation, score int) {
	checks := map[string][]struct{ word, category, suggestion string }{
		"绝对化用语": {
			{"最", "绝对化用语", "建议删除或改为'优质'"},
			{"第一", "绝对化用语", "建议删除或提供权威排名数据"},
			{"唯一", "绝对化用语", "建议删除或提供行业认证"},
			{"100%", "绝对化用语", "建议改为'高比例'或'绝大多数'"},
		},
		"虚假宣传": {
			{"根治", "虚假宣传", "建议删除或改为'改善'"},
			{"无副作用", "虚假宣传", "建议删除或提供检测报告"},
		},
	}

	for _, items := range checks {
		for _, item := range items {
			if containsSubstring(text, item.word) {
				violations = append(violations, ComplianceViolation{
					Keyword: item.word, Category: item.category, Suggestion: item.suggestion,
				})
			}
		}
	}

	score = 100 - len(violations)*10
	if score < 0 {
		score = 0
	}
	return violations, score
}

func (h *Handler) CheckCompliance(c *gin.Context) {
	var req struct {
		Text string `json:"text" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		errs.RespondError(c, errs.ErrBadRequest(err.Error()))
		return
	}
	if len(req.Text) > 8000 {
		errs.RespondError(c, errs.ErrBadRequest("text exceeds 8000 characters"))
		return
	}

	violations, score := checkComplianceText(req.Text)
	c.JSON(http.StatusOK, gin.H{
		"is_valid":   len(violations) == 0,
		"violations": violations,
		"score":      score,
	})
}

// CheckComplianceBatch checks an array of texts (e.g. every text-bearing node on a
// canvas) in a single request and returns per-item results.
func (h *Handler) CheckComplianceBatch(c *gin.Context) {
	var req struct {
		Texts []string `json:"texts" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		errs.RespondError(c, errs.ErrBadRequest(err.Error()))
		return
	}
	// 条数与单条长度上限：2MB body 可容纳数万短串，逐条关键词扫描会放大 CPU。
	if len(req.Texts) > 100 {
		errs.RespondError(c, errs.ErrBadRequest("texts are limited to 100 entries"))
		return
	}
	for _, text := range req.Texts {
		if len(text) > 8000 {
			errs.RespondError(c, errs.ErrBadRequest("text exceeds 8000 characters"))
			return
		}
	}

	results := make([]gin.H, 0, len(req.Texts))
	for _, text := range req.Texts {
		violations, score := checkComplianceText(text)
		results = append(results, gin.H{
			"text":       text,
			"is_valid":   len(violations) == 0,
			"violations": violations,
			"score":      score,
		})
	}
	c.JSON(http.StatusOK, gin.H{"results": results})
}

// marshalParams 把生成参数编码为 JSON 字符串。
// 早期实现用字符串拼接，style 等字段含引号/反斜杠时会破坏 JSON（注入类缺陷）。
func marshalParams(params map[string]any) string {
	encoded, err := json.Marshal(params)
	if err != nil {
		return "{}"
	}
	return string(encoded)
}

func containsSubstring(s, sub string) bool {
	for i := 0; i <= len(s)-len(sub); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}

func (h *Handler) ChatCompletion(c *gin.Context) {
	var req struct {
		Messages []struct {
			Role    string `json:"role"`
			Content string `json:"content"`
		} `json:"messages" binding:"required"`
		Scene string `json:"scene"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		errs.RespondError(c, errs.ErrBadRequest(err.Error()))
		return
	}

	// 消息上限与角色白名单：条数无界曾是内存/提示注入面（可塞任意多条 system 覆盖系统提示）。
	if len(req.Messages) > 50 {
		errs.RespondError(c, errs.ErrBadRequest("messages are limited to 50 entries"))
		return
	}
	for _, m := range req.Messages {
		switch m.Role {
		case "user", "assistant":
		default:
			errs.RespondError(c, errs.ErrBadRequest("message role must be user or assistant"))
			return
		}
		if len(m.Content) > 8000 {
			errs.RespondError(c, errs.ErrBadRequest("message content exceeds 8000 characters"))
			return
		}
	}

	systemPrompt := `你是Nova启画AI助手，专注于电商素材、广告宣传片和短剧的AI创作。

你的能力：
1. 电商：主图设计、详情页规划、带货短视频脚本、爆款复刻分析
2. 广告：TVC脚本、品牌宣传片、社媒短视频、节日营销方案
3. 短剧：剧本创作、角色设计、分镜生成、多集编排

请用中文回复，内容要专业、具体、可执行。`

	if req.Scene != "" {
		sceneNames := map[string]string{
			"ecommerce":   "电商素材",
			"advertising": "广告宣传片",
			"drama":       "轻情景剧/短剧",
		}
		if name, ok := sceneNames[req.Scene]; ok {
			systemPrompt += "\n\n当前场景：" + name + "，请聚焦该场景的专业建议。"
		}
	}

	messages := []aimodel.DeepSeekMessage{
		{Role: "system", Content: systemPrompt},
	}
	for _, m := range req.Messages {
		messages = append(messages, aimodel.DeepSeekMessage{Role: m.Role, Content: m.Content})
	}

	reply, err := aimodel.ChatCompletion(c.Request.Context(), messages)
	if err != nil {
		errs.RespondError(c, errs.ErrModelUnavailable("LLM service unavailable: "+err.Error()))
		return
	}

	// 直连 AI 端点计费：每次对话扣 1 积分（与 /generate/* 口径一致，防刷付费 Key）。
	if !h.chargeAIUsage(c, 1) {
		return
	}

	c.JSON(http.StatusOK, gin.H{"reply": reply})
}
