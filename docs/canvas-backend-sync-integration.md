# 联调记录：创作域核心页（画布）前后端联调

- 日期：2026-12-28
- 任务：画布数据从后端拉取、修改后实时保存
- 交付物：本联调记录
- 验收标准：画布数据可持久化到后端、刷新后不丢失
- 结论：**通过**（E2E 与 API 双向验证，含"清空本地存储后从后端恢复"的最强证据）

## 1. 联调环境

| 组件 | 版本/端口 | 说明 |
|---|---|---|
| Go 后端 | localhost:8080（`backend/cmd/main.go`） | GORM + PostgreSQL |
| PostgreSQL | docker `postgres:16-alpine`，localhost:5432 | 用户 nova / 库 nova_canvas |
| Redis | docker `redis:7-alpine`，localhost:6379 | 异步任务队列（可选依赖） |
| 前端 dev server | vite :4173（Playwright 自动拉起） | `MOCK_PORT=8080` 使 `/api/v1` 代理指向真实后端（默认指向 mock-api，联调必须覆盖） |
| E2E | Playwright chromium（headless） | `web/e2e/canvas-backend-sync.spec.ts` |

## 2. 数据流与约定

```
本地画布项目 (zustand + localForage)
   │  编辑变更（防抖 1.2s，签名去重）
   ▼
PUT /api/v1/projects/:id/canvas          全量保存（客户端为准，服务端 version 自增）
   ▼
projects.canvas_data（JSON 文档）
   ▲  启动拉取 + 补拉
GET /api/v1/projects/:id/canvas          加载（刷新/换浏览器后恢复）
```

映射约定（与后端 `internal/canvasdoc` 一致）：

- 本地 `nodes` → 文档 `elements`（`id`/`type` 为一等字段，`title/position/width/height/zIndex/metadata` 为属性）
- 其余画布级字段（`connections`、`chatSessions`、`viewport`、`backgroundMode` 等）→ 文档扩展字段透传
- 本地项目 id（nanoid）→ 后端项目 id（uuid），映射存于 `localStorage["nova-canvas:backend_sync:v1"]`

合并策略（谁有变更谁赢）：

1. 远端为空（version 0）→ 推送本地
2. 本地自上次同步后有变更（内容签名不一致）→ 推送本地
3. 其余（首次同步 / 本地无新改动）→ 以远端为准，应用到本地

## 3. 代码改动

| 文件 | 改动 |
|---|---|
| `web/src/sdk/client.ts` | NovaSDK 新增 `getCanvas` / `saveCanvas`（画布文档加载/保存） |
| `web/src/services/canvas-backend-sync.ts` | **新增**：映射管理、远端/本地文档互转、启动拉取 + 补拉、防抖实时保存、删除联动 |
| `web/src/pages/canvas/index.tsx` | 列表页挂载时初始化同步（幂等） |
| `web/src/pages/canvas/project.tsx` | 编辑器页挂载时初始化同步（幂等） |
| `web/src/services/canvas-backend-sync.test.ts` | **新增**：映射/往返/签名单测（vitest，5 用例） |
| `web/e2e/canvas-backend-sync.spec.ts` | **新增**：页面级联调 E2E |

## 4. 联调证据

### 4.1 API 直连（统一返回格式 + 持久化核对）

```
SAVE CANVAS  -> version=1 elements=2
LOAD CANVAS  -> version=1 elements=2 background.color=#fff      # 扩展字段透传不丢
UPDATE ELEMENT -> id=e2 content=updated y=99                    # 图元级浅合并
RELOAD      -> version=2 e2.content=updated                     # version 随写自增，修改已落库
```

错误格式统一（与全后端一致，`{"error":{code,message,detail}}`）：

```
POST elements 缺 type  -> {"error":{"code":400,"detail":"Element requires a non-empty type","message":"Bad Request"}}
GET 他人项目画布        -> HTTP 404（不泄露存在性）
```

### 4.2 页面级 E2E（真实 vite dev + 真实后端）

`pnpm exec playwright test e2e/canvas-backend-sync.spec.ts`（`MOCK_PORT=8080`）：

1. 新建画布 → 工具条创建矩形图元 → **防抖同步后，后端 API 可查到 `"type":"rectangle"`，version ≥ 1**
2. 页面刷新 → 图元仍在
3. **清空本地 IndexedDB（localForage）后刷新 → 画布在本地重建，图元恢复** —— 数据确实落在后端而非本地缓存
4. 后端复核：文档 version 随保存自增、elements 非空

结果：`1 passed`；相邻回归 `canvas-main-page`（3）、`canvas-state`（3）共 6 个用例全部通过，未破坏既有画布交互。

### 4.3 单元测试

`pnpm vitest run src/services/canvas-backend-sync.test.ts`：5 passed（映射、往返不丢数据、空文档默认值、非法数据容错、签名脏检查）。
`pnpm typecheck`：通过。

## 5. 联调过程中发现并修复的问题

| 问题 | 根因 | 修复 |
|---|---|---|
| 清空本地存储后画布未从后端恢复（列表一直为空） | 同步映射（localStorage）比本地数据活得久，形成"悬空映射"；补拉逻辑跳过了已映射的远端项目 | 补拉改为仅跳过「已映射且本地项目仍存在」的项目；映射悬空时在本地重建项目并复用映射 |
| 首次同步可能用空本地覆盖远端内容 | 原合并策略按 `updatedAt` 比较，新建项目时间戳总是更新 | 改为内容签名脏检查：远端有内容且本地无未同步变更时以远端为准 |

## 6. 验收标准对照

| 验收标准 | 证据 | 结果 |
|---|---|---|
| 画布数据可持久化到后端 | E2E 步骤 1–2：编辑后后端 API 查到图元；API 直连 SAVE→LOAD version=1 | ✅ |
| 刷新后不丢失 | E2E 步骤 2–4：普通刷新保留；清空 IndexedDB 后仍从后端完整恢复 | ✅ |
| （附带）接口返回格式统一 | 4.1 节错误体 `{"error":{...}}`，与后端任务验收一致 | ✅ |

## 7. 复现步骤

```powershell
# 1. 依赖
docker run -d --name nova-pg -e POSTGRES_USER=nova -e POSTGRES_PASSWORD=nova_dev_password -e POSTGRES_DB=nova_canvas -p 5432:5432 postgres:16-alpine
docker run -d --name nova-redis -p 6379:6379 redis:7-alpine

# 2. 后端
cd backend; go run ./cmd/main.go     # :8080，curl /api/v1/health 应返回 healthy

# 3. 单测
cd ../web; pnpm vitest run src/services/canvas-backend-sync.test.ts

# 4. 页面级联调（/api/v1 代理指向真实后端）
$env:MOCK_PORT='8080'; pnpm exec playwright test e2e/canvas-backend-sync.spec.ts
```
