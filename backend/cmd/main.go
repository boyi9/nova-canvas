package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"nova-canvas-backend/internal/config"
	"nova-canvas-backend/internal/database"
	"nova-canvas-backend/internal/errs"
	"nova-canvas-backend/internal/handlers"
	"nova-canvas-backend/internal/logger"
	"nova-canvas-backend/internal/middleware"
	"nova-canvas-backend/internal/repository"
	"nova-canvas-backend/internal/security"
	"nova-canvas-backend/internal/taskqueue"
)

func main() {
	_ = godotenv.Load()
	logger.Init()

	// 安全配置先于任何外部依赖加载：密钥缺失/过弱时立即退出，避免半可用状态。
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("[FATAL] Security config invalid: %v", err)
	}
	tokens, err := security.NewTokenManager(cfg.Auth.JWTSecret, cfg.Auth.Issuer, cfg.Auth.AccessTTL)
	if err != nil {
		log.Fatalf("[FATAL] JWT configuration invalid: %v", err)
	}

	dbCfg := database.LoadConfig()
	db := database.MustConnect(dbCfg)
	defer func() {
		sqlDB, _ := db.DB()
		sqlDB.Close()
	}()

	if err := database.AutoMigrate(db); err != nil {
		log.Fatalf("[FATAL] Migration failed: %v", err)
	}
	if err := database.SeedTemplates(db); err != nil {
		log.Printf("[WARN] Template seeding failed: %v", err)
	}

	repos := &repository.Repos{
		Users:         repository.NewUserRepository(db),
		Projects:      repository.NewProjectRepository(db),
		Generations:   repository.NewGenerationRepository(db),
		Templates:     repository.NewTemplateRepository(db),
		RefreshTokens: repository.NewRefreshTokenRepository(db),
	}

	queue, err := taskqueue.NewRedisQueue()
	if err != nil {
		log.Printf("[WARN] Redis unavailable, async tasks disabled: %v", err)
	}
	if queue != nil {
		go queue.StartProcessor(context.Background(), repos)
		defer queue.Close()
	}

	h := handlers.NewHandler(repos.Users, repos.Projects, repos.Generations, repos.Templates)
	h.EnableAuth(tokens, repos.RefreshTokens, cfg.Auth.RefreshTTL, cfg.Auth.CookieSecure, cfg.Auth.CookieDomain)
	// 生成任务入队（Redis 不可达时端点降级为 pending，日志可见）。
	h.Queue = queue

	gin.SetMode(gin.ReleaseMode)
	r := gin.New()
	// 默认不信任任何代理头，避免伪造 X-Forwarded-For 绕过按 IP 限流；
	// 由 nginx 反代时通过 TRUSTED_PROXIES 显式声明代理地址。
	if err := r.SetTrustedProxies(cfg.TrustedProxies); err != nil {
		log.Fatalf("[FATAL] TRUSTED_PROXIES invalid: %v", err)
	}
	r.Use(gin.Recovery())
	r.Use(logger.Middleware())
	r.Use(middleware.SecurityHeaders())
	r.Use(middleware.CORS(cfg.CORS.AllowedOrigins))
	// 全局 JSON 请求体上限 2MB（与画布文档一致）；/media/ multipart 自带 20MB 校验豁免。
	r.Use(middleware.LimitBody(2 << 20))
	// 未知路由统一 {error:{...}} 包络（gin 默认纯文本 404 破坏错误契约）。
	r.NoRoute(func(c *gin.Context) {
		errs.RespondError(c, errs.ErrNotFound("Route not found"))
	})

	authLimiter := middleware.RateLimit(cfg.RateLimit.RPS, cfg.RateLimit.Burst)
	// AI/脚本/媒体是高成本端点：独立限流（1 req/s，突发 5），防单账号刷爆付费 Key/磁盘。
	aiLimiter := middleware.RateLimit(1, 5)

	v1 := r.Group("/api/v1")
	{
		v1.POST("/auth/register", authLimiter, h.Register)
		v1.POST("/auth/login", authLimiter, h.Login)
		v1.POST("/auth/refresh", authLimiter, h.Refresh)
		v1.POST("/auth/logout", authLimiter, h.Logout)
		v1.GET("/health", h.HealthCheck)

		auth := v1.Group("")
		auth.Use(middleware.Auth(tokens))
		{
			auth.GET("/user/profile", h.GetProfile)
			auth.PUT("/user/profile", h.UpdateProfile)
			// 兼容前端 SDK 路径约定（web/src/sdk/client.ts、services/auth-session.ts 使用 /auth/user/profile）
			auth.GET("/auth/user/profile", h.GetProfile)
			auth.PUT("/auth/user/profile", h.UpdateProfile)

			// 媒体文件上传/取回（核心业务接口）：上传限流防灌盘。
			auth.POST("/media/upload", aiLimiter, h.MediaUpload)
			auth.GET("/media/:key", h.GetMedia)
			auth.GET("/projects", h.ListProjects)
			auth.POST("/projects", h.CreateProject)
			auth.GET("/projects/:id", h.GetProject)
			auth.PUT("/projects/:id", h.UpdateProject)
			auth.DELETE("/projects/:id", h.DeleteProject)
			auth.POST("/generate/image", h.GenerateImage)
			auth.POST("/generate/video", h.GenerateVideo)
			auth.POST("/generate/style-transfer", h.StyleTransfer)
			auth.GET("/generate/status/:task_id", h.GetGenerationStatus)
			auth.GET("/templates", h.ListTemplates)
			auth.GET("/templates/:id", h.GetTemplate)
			auth.POST("/compliance/check", h.CheckCompliance)
			auth.POST("/compliance/check-batch", h.CheckComplianceBatch)
			auth.POST("/agent/chat", aiLimiter, h.ChatCompletion)
			auth.GET("/ai/providers", h.ListProviders)
			auth.POST("/ai/chat", aiLimiter, h.ChatWithProvider)
			auth.POST("/ai/batch-image", aiLimiter, h.BatchGenerateImages)
			auth.GET("/scripts", h.ListScripts)
			auth.POST("/scripts", h.SaveScript)
			auth.GET("/scripts/:id", h.GetScript)
			auth.POST("/scripts/:id/run", aiLimiter, h.RunScript)
			auth.POST("/scripts/run", aiLimiter, h.RunScriptInline)
			auth.POST("/ai/video", aiLimiter, h.GenerateVideoComposition)
			auth.POST("/ai/fission", aiLimiter, h.GenerateFission)
			auth.POST("/ai/ad-script", aiLimiter, h.GenerateAdScript)
			auth.POST("/ai/drama", aiLimiter, h.GenerateDrama)
			auth.POST("/workflows/run", h.RunWorkflow)
			auth.POST("/recipes", h.SaveRecipe)
			auth.GET("/recipes", h.ListRecipes)
			auth.GET("/recipes/:id", h.GetRecipe)
			auth.POST("/recipes/:id/apply", h.ApplyRecipe)

			// 画布（创作域核心页）：整体保存/加载 + 图元 CRUD
			auth.PUT("/projects/:id/canvas", h.SaveCanvas)
			auth.GET("/projects/:id/canvas", h.LoadCanvas)
			auth.POST("/projects/:id/canvas/elements", h.CreateElement)
			auth.GET("/projects/:id/canvas/elements", h.ListElements)
			auth.GET("/projects/:id/canvas/elements/:element_id", h.GetElement)
			auth.PUT("/projects/:id/canvas/elements/:element_id", h.UpdateElement)
			auth.DELETE("/projects/:id/canvas/elements/:element_id", h.DeleteElement)
		}
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	srv := &http.Server{
		Addr:         ":" + port,
		Handler:      r,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 60 * time.Second,
		IdleTimeout:  120 * time.Second,
	}

	go func() {
		log.Printf("[SERVER] Starting on :%s", port)
		if err := srv.ListenAndServe(); err != nil && err.Error() != "http: Server closed" {
			log.Fatalf("[FATAL] Server failed: %v", err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Println("[SERVER] Shutting down gracefully...")
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Printf("[ERROR] Server forced shutdown: %v", err)
	}
	log.Println("[SERVER] Stopped")
}
