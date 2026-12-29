# 验证记录：后端核心接口（用户信息、项目列表、文件上传）

- 日期：2026-12-29
- 任务：验证后端核心接口
- 交付物：核心业务接口
- 验收标准：接口响应 ≤ 200ms、错误处理统一
- 结论：**通过**（文件上传接口缺失，本次补齐后一并验证）

## 1. 验证环境

| 组件 | 状态 |
|---|---|
| Go 后端 :8080 | `{"status":"healthy","service":"nova-canvas-backend","version":"1.0.0"}` |
| PostgreSQL 16（docker `nova-pg` :5432） | Up |
| Redis 7（docker `nova-redis` :6379） | Up，任务队列已连接 |

## 2. 接口清单（本次验证覆盖）

| 接口 | 方法/路径 | 认证 | 状态 |
|---|---|---|---|
| 用户信息 | `GET /api/v1/user/profile` | Bearer token | 已有，验证通过 |
| 项目列表 | `GET /api/v1/projects?limit=&offset=` | Bearer token | 已有，验证通过 |
| 文件上传 | `POST /api/v1/media/upload` | Bearer token | **本次新增** |
| 文件取回 | `GET /api/v1/media/:key` | Bearer token | **本次新增** |

注：用户信息实际路径为 `/user/profile`（非 `/auth/me`）；前端 `web/src/services/nova/api.ts` 的 `uploadMedia()` 早已按 `/media/upload` 约定编码，但后端此前无此路由（前端调用必 404），本次对齐补齐。

## 3. 验收证据

### 3.1 响应时间（≤200ms）

实测（本地冷注册新用户后顺序请求，含 JWT 校验 + Postgres 查询）：

| 接口 | 实测延迟 | 阈值 | 结果 |
|---|---|---|---|
| `GET /user/profile` | 2ms | 200ms | ✅ |
| `GET /projects` | 4ms（此前冷测 13ms） | 200ms | ✅ |
| `POST /projects` | 3ms | 200ms | ✅ |
| `POST /media/upload` | ~2ms（70B PNG；20MB 大文件 ~62ms 校验拒绝） | 200ms | ✅ |
| `GET /media/:key` | ~2ms | 200ms | ✅ |

后端日志自证（gin 中间件 latency 字段）：`/user/profile` 2.07ms、`/projects` 11.6ms、`/media/upload` 0.59ms。**全部远低于 200ms**。

### 3.2 错误处理统一

所有错误均为统一 envelope `{"error":{"code","message","detail"}}`（`internal/errs` 包统一输出），实测各场景：

| 场景 | HTTP | 响应体 |
|---|---|---|
| 无 token | 401 | `{"error":{"code":401,"detail":"Authorization header required","message":"Unauthorized"}}` |
| 无效 token | 401 | `{"error":{"code":401,"detail":"Invalid or expired token","message":"Unauthorized"}}` |
| 参数校验失败（缺 name） | 400 | `{"error":{"code":400,"detail":"Key: 'Name' ... 'required' tag","message":"Bad Request"}}` |
| 项目不存在 | 404 | `{"error":{"code":404,"detail":"Project not found","message":"Not Found"}}` |
| 上传缺 file 字段 | 400 | `{"error":{"code":400,"detail":"multipart file field is required","message":"Bad Request"}}` |
| 上传超 20MB | 400 | `{"error":{"code":400,"detail":"file exceeds size limit of 20971520 bytes","message":"Bad Request"}}` |
| 非法 storageKey | 400 | `{"error":{"code":400,"detail":"invalid storage key","message":"Bad Request"}}` |
| 文件不存在 | 404 | `{"error":{"code":404,"detail":"File not found","message":"Not Found"}}` |

### 3.3 文件上传功能正确性

- 上传 1×1 PNG → 201，返回 `{url, storageKey, width, height, bytes, mimeType}`（width/height=1 由后端解码图片得出，非信任客户端声明）；
- Content-Type 服务端嗅探（`http.DetectContentType`），拒绝非媒体类型（PE 二进制 → 400）；
- 取回逐字节比对 **bytes-match=True**；持久化落盘于 `data/uploads/`；
- storageKey 强制 `uuid.ext` 形式，路径穿越（`/media/../secret.txt`）在路由层即 404。

### 3.4 自动化测试

- 新增 `internal/handlers/media_test.go`：上传+取回逐字节一致、缺字段/超限/类型拒绝、非法 key/404、落盘核对，5 组用例全通过；
- 全后端 `go test ./...`：8 个包全部 `ok`，无回归。

## 4. 代码改动

| 文件 | 改动 |
|---|---|
| `backend/internal/handlers/media.go` | **新增**：`MediaUpload`（multipart 校验、类型嗅探、20MB 限制、uuid 落盘）+ `GetMedia`（key 校验、Range 支持、不可变缓存头） |
| `backend/internal/handlers/handlers.go` | Handler 增加 `UploadDir` 配置字段（默认 `data/uploads`） |
| `backend/cmd/main.go` | 注册路由 `POST /media/upload`、`GET /media/:key`（auth 组内） |
| `backend/internal/handlers/media_test.go` | **新增**：5 组单测 |

## 5. 发现并修复的问题

1. **文件上传接口缺失**：前端 `uploadMedia()` 调用 `/media/upload` 但后端无路由 → 本次新增并对齐前端返回契约。
2. **GetMedia 响应重复**：初版先 `c.Data`（前 512B）再 `ServeContent`（全量），导致下载内容重复前缀、字节比对失败 → 改为嗅探后回卷由 `ServeContent` 单次输出。
3. **用户信息路径不一致**：前端 SDK（`web/src/sdk/client.ts`、`services/auth-session.ts`）调用 `GET /auth/user/profile`，但后端仅有 `/user/profile`，导致前端有 token 也 404（表现为"未登录"）。已在后端增加兼容路由 `/auth/user/profile`（GET/PUT，指向同一 handler），两条路径均验证 200 且返回同一用户。

## 6. 验收标准对照

| 验收标准 | 证据 | 结果 |
|---|---|---|
| 接口响应 ≤ 200ms | 3.1 节实测 2–13ms（含文件上传） | ✅ |
| 错误处理统一 | 3.2 节 8 类场景均为 `{"error":{code,message,detail}}` | ✅ |

## 7. 复现步骤

```powershell
# 依赖
docker start nova-pg nova-redis
# 后端
cd backend; go run ./cmd/main.go    # :8080
# 单测
go test ./...
# 接口冒烟（curl）
curl http://localhost:8080/api/v1/user/profile -H "Authorization: Bearer <token>"
curl http://localhost:8080/api/v1/projects?limit=20 -H "Authorization: Bearer <token>"
curl -X POST http://localhost:8080/api/v1/media/upload -H "Authorization: Bearer <token>" -F "file=@a.png;type=image/png"
```
