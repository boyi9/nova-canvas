# 端到端全链路 E2E（登录 → 创建画布 → 编辑 → AI 辅助 → 保存 → 分享基础流程）

> 交付物：`web/e2e/full-flow.spec.ts`（1 条贯穿主链路的 Playwright 用例）
> 验收口径：核心流程无断点、从登录到保存全程走通（真实 Go 后端 + PostgreSQL，不走 mock-api）。

## 1. 用例覆盖（按执行顺序，单条用例内连续断言）

| 阶段 | 步骤 | 关键断言 |
| --- | --- | --- |
| 登录 | `/login` 切换「创建账号」模式 → 填昵称/邮箱/密码 → 提交 | 离开 `/login`；顶栏用户菜单出现；`localStorage.nova_token` 非空；`nova-workbench-user` 含昵称/邮箱；用户菜单展示姓名 + 邮箱 |
| 创建画布 | `/canvas?mode=new`（自动建本地项目并跳 `/canvas/<id>`） | URL 进入画布页；`canvas-container` 可见；同步层写入 `nova-canvas:backend_sync:v1`（本地 id → 远端 id）；后端 `GET /projects` 能查到该项目 |
| 编辑 | 工具条建矩形 → 属性面板（≥1600 视口默认展开，否则点工具条开关）改 X（+80 世界单位）、改宽 400、填充 `#22c55e` | 节点包围盒位移/宽度与属性值一致；图元 `fill` 属性变化 |
| 编辑 + AI 辅助 | 双击空白建两个文本节点 → 第二个写入 `@文本 e2e 引用` → 点「智能关联」 | 纯前端 `analyzeAutoLinks` 生成 1 条 `autolink-` 连线（`path[data-connection-id^="autolink-"]`） |
| AI 辅助 | 「爆款裂变」：输入参考文案 → 生成变体（`/ai/fission` 模板）→ 全部生成到画布 | 弹窗出现「【变体1】」；画布文本节点 +10；弹窗关闭 |
| AI 辅助 | 「AI 模型对话」：发送「e2e 你好」（`/ai/chat`，无 Key 时走 mock 供应商） | 响应 200；对话框出现 `[mock]` 回复气泡 |
| 保存 | 等同步防抖（1.2s）后查询后端画布文档 | 后端文档 `elements`=13（1 矩形 + 12 文本）、`version≥1`；矩形 `width=400` 且 `metadata.fill=#22c55e`；含 `@文本 e2e 引用` 文本节点；`connections` 含 `autolink-` 连线 |
| 保存 | 刷新页面 | 节点数 13、`autolink` 连线 1 条、矩形与文本内容仍在 |
| 保存 | `indexedDB.deleteDatabase("nova-canvas")` 清空本地存储 → 打开 `/canvas` 列表 | 列表卡片显示「13 个节点」；点进画布后节点/连线完整恢复（数据确实落在后端） |
| 分享基础流程 | 画布菜单 →「团队协作」→「分享链接」tab →「创建链接」→ 撤销 | 创建后列表出现 `/share/shr_e2e` 链接与「访问 0 次」；`POST /api/collab/<pid>/shares` 请求体为 `{permission:"viewer"}`；撤销后显示「已撤销」且发出 `DELETE .../shares/shr_e2e` |
| （附带）i18n 修正 | `collab.share.views` / `collab.members.removeConfirm` 单花括号 `{count}`/`{name}` → `{{count}}`/`{{name}}` | 之前界面原样显示 `访问 {count} 次` / `移除成员 {name}`；修正后正确插值 |

## 2. 分享步骤说明（协作服务边界）

仓库内「团队协作」面板（`web/src/components/collab/CollabPanel.tsx`）对接的是 **Python 演示协作服务**（`/api/collab`，独立进程 :8000）：

- Go 后端没有 `/api/collab` 路由；vite 代理未配置 `/api/collab`；
- 该服务令牌体系为 `tok_<user_id>`，与登录页写入的 Go JWT 不兼容；
- 面板传的 projectId 是本地 nanoid，与 Python 侧项目 id 不同。

因此本用例内用 `page.route("**/api/collab/**")` 打桩（成员/角色=owner、分享创建/列表/撤销、版本/审批/排期空列表），目的是**驱动真实 UI 流程**验证分享基础链路（创建 → 展示 URL → 复制回退 → 撤销）。打桩范围严格限定 `/api/collab/**`，其余 `/api/v1/**` 全部走真实 Go 后端。

> 已知遗留（不在本轮 e2e 范围）：分享 URL 展示用 `share_id`（后端返回 `url: /share/<token>`）；前端无 `/share/:token` 路由；Python 协作服务需按评审结论完成 Go 化与验签改造。

## 3. 本地运行

前置：

```powershell
# 1) PostgreSQL（仓库文档同款：docker 或本机 :5432，库名 nova_canvas）
# 2) 启动真实 Go 后端 :8080
cd F:\dev\nova启画\novacanvas\backend
$env:JWT_SECRET = '0123456789abcdef0123456789abcdef'   # ≥32 字节
$env:DB_PASSWORD = '...'
go run ./cmd/main.go

# 3) 运行 e2e（vite 把 /api/v1 代理到 8080）
cd F:\dev\nova启画\novacanvas\web
$env:MOCK_PORT = '8080'
pnpm exec playwright test e2e/full-flow.spec.ts
```

无外部 AI Key 时：`/ai/chat` 走 `mock` 供应商（回复含 `[mock]`）；`/ai/fission`、`/ai/ad-script`、`/ai/drama` 为纯模板；`/ai/batch-image`、`/ai/video` 走 mock 图。`/generate/*` 需要 Redis 任务队列，本用例未使用。

## 4. CI

`.github/workflows/ci.yml` 新增 `full-e2e` job：

- `services.postgres`（`postgres:16-alpine`，健康检查 `pg_isready`）；
- 启动 Go 后端（`DB_HOST=localhost` 等 + `JWT_SECRET` + `GIN_MODE=release`），轮询 `/api/v1/health` 就绪；
- `pnpm exec playwright test e2e/full-flow.spec.ts`，`MOCK_PORT=8080`；
- 失败时上传 Playwright 结果与后端日志；
- 已加入 `ci-success` 聚合门禁的 `needs`。

`canvas-e2e`（mock-api 模式）保持不动；`full-flow.spec.ts` 不进 mock 子集（依赖真实 Postgres + Go 后端）。
