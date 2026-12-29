# 全链路测试报告 —— 轻量智能层 + 前后端全联调

> 评审日期：2026-12-30
> 评审范围：本周「轻量智能层 + 前后端全联调」全部交付 —— 主干提交 `14c19dc…e927109`（后端加固、错误处理模块、全链路 e2e）+ 并行会话未提交的智能层 WIP
> 交付物：本报告（全链路测试报告）
> 验收标准：① 核心流程成功率 100%　② 无阻塞性 Bug
> **结论：两条验收标准均通过。**

## 1. 评审基线

| 项 | 状态 |
| --- | --- |
| 主干 HEAD | `e927109`（已推送；CI 10/10 job 绿，含 Full Flow E2E） |
| 后端 | Go + Gin + PostgreSQL，本地常驻真实后端 :8080（健康检查 `healthy`） |
| 前端 | React + Vite；Playwright e2e 双模式：mock-api（:4174）/ 真实后端（`MOCK_PORT=8080` 经 vite 代理 `/api/v1`） |
| 智能层（WIP，**未提交**） | `backend/internal/aimodel/{client.go, usage.go, ai_test.go}`、`backend/internal/handlers/ai_usage_test.go` 新增；`models.go / providers.go / aimodel.go / handlers.go / main.go / .env.example` 修改 |

本周联调相关主干提交（均已推送、CI 绿）：

- `e927109` 端到端全链路 e2e 用例 + CI `full-e2e` job + i18n 插值缺陷修复 ×2
- `09c6e13` 前端错误处理模块（全局错误捕获、接口失败提示、操作回滚）
- `14c19dc`/`4c443f0`/`430d3bd`/`be73855`/`0879502`/`e2946ce`/`aee2c8e`/`3d7be0d` 后端加固：脚本沙箱 RCE（P0）、画布行级乐观锁、`canvas_data` 直写封堵、生成状态枚举统一、asynq 入队接线、媒体归属隔离与配额、AI 端点计费限流、body 上限、脚本秒制超时、GORM 日志分级

## 2. 测试执行与结果汇总（本次评审实测）

| # | 套件 | 环境 | 结果 | 用时 |
| --- | --- | --- | --- | --- |
| 1 | `go vet ./...` | 工作区（含智能层 WIP） | **0 告警** | — |
| 2 | `go test ./... -count=1`（后端 9 包） | 工作区（含智能层 WIP） | **9/9 ok，0 失败** | aimodel 4.9s、script 1.7s、middleware 0.8s、其余 <0.8s |
| 3 | vitest 前端单元 | HEAD | **422/422** | 15.1s |
| 4 | e2e mock 子集（13 个 spec，与 CI `canvas-e2e` 同口径） | mock-api | **51/51** | 34.7s |
| 5 | e2e 真实后端：`full-flow` + `canvas-backend-sync` | 真实 Go + Postgres | **2/2** | 12.3s |
| 6 | GitHub CI @ `e927109` | 主干 | **10/10 job success** | — |

**门禁内合计：e2e 53/53、前端单元 422/422、后端 9 包 0 失败 —— 全绿，0 阻塞失败。**

口径说明（诚实性）：

- #1/#2 在**工作区**执行，包含未提交的智能层 WIP（`aimodel` 包 10 个新用例 4.9s、handlers 新增 `TestAIUsageEndpoint`），对应「评审态」；
- CI @ `e927109` 的 Backend Tests 是**主干基线**（`aimodel` 包在主干尚无测试文件），对应「主干态」；
- 门禁外另有 4 个早期原型 spec（14 例：6 过 / 8 失败）——失败均为断言随 UI 演进过期、**页面本身正常渲染**，属技术债非产品缺陷，不计入核心流程口径（详见 §5.2 L3）。

## 3. 验收标准 ①：核心流程成功率 100% —— ✅ 通过

**核心流程定义**：登录(注册) → 创建画布 → 编辑 → AI 辅助 → 保存 → 分享基础流程。由 `web/e2e/full-flow.spec.ts` 单条用例贯穿（**10 阶段 / 66 处 expect 断言 / 实测 10.4s**），全程真实 Go 后端 + PostgreSQL（非 mock-api）。

执行记录（连续 5 轮，跨本地与 CI 两环境）：

| 轮次 | 环境 | 结果 | 用时 |
| --- | --- | --- | --- |
| 1 | 本地 真实后端 | ✅ pass | 10.4s |
| 2 | 本地 真实后端（稳定性复跑） | ✅ pass | 10.3s |
| 3 | 本地 真实后端（验证轮） | ✅ pass | 10.4s |
| 4 | 本地 真实后端（本评审） | ✅ pass | 10.4s |
| 5 | GitHub CI `full-e2e` job（postgres:16 服务 + 自起 Go 后端） | ✅ success（步骤级：`Start backend` → `playwright test` 均 success） | — |

**成功率 5/5 = 100%**。保存环节做三重验证（后端 API 可查 → 刷新恢复 → **清空 IndexedDB 后仅靠后端恢复**），证明数据真实落库而非本地缓存。

10 阶段断言明细（全部通过）：

| # | 阶段 | 核心断言 |
| --- | --- | --- |
| 1 | 登录（注册） | 离开 `/login`；用户菜单出现；`nova_token` 非空；`nova-workbench-user` 含昵称+邮箱；菜单展示姓名+邮箱 |
| 2 | 创建画布 | `/canvas/<id>` 进入；容器可见；同步映射 localId→remoteId 建立；后端 `GET /projects` 查到该项目 |
| 3 | 编辑 | 建矩形 → 属性面板改 X(+80)、宽 400、填充 `#22c55e`；节点包围盒位移/宽度逐项校验 + `fill` 属性断言 |
| 4 | 编辑 + AI 辅助 | 双击空白建 2 文本节点 → `@文本` 提及 → 智能关联生成 1 条 `autolink-` 连线 |
| 5 | AI 辅助 | 爆款裂变：`/ai/fission` 模板生成「【变体1】」→ 全部落画布 → 文本节点 +10 |
| 6 | AI 辅助 | AI 模型对话：`/ai/chat` 200（无 Key 走 mock 供应商）→ `[mock]` 回复气泡可见 |
| 7 | 保存 | 后端文档 elements=13、version≥1、矩形 width=400 + fill=#22c55e、含 @提及 节点、connections 含 autolink- |
| 8 | 保存（刷新） | reload 后 13 节点 / 1 连线 / 矩形 / 文本内容均在 |
| 9 | 保存（清库） | 删 IndexedDB → 列表显示「13 个节点」→ 点进画布从后端完整恢复 |
| 10 | 分享基础流程 | 创建链接 → `/share/shr_e2e` + 「访问 0 次」+ POST body `{permission:"viewer"}` → 复制 URL → 撤销 → 「已撤销」+ DELETE 发出 |

支撑面（同口径全绿）：`canvas-backend-sync`（画布持久化/刷新/清库三重验证）1/1；mock 子集 51/51 覆盖画布容器/图形/选区/状态/连线/对齐/智能编辑器/主页面/工作台全局/指挥中心/组件库/错误处理。

## 4. 轻量智能层评审（并行会话 WIP，未提交）

范围：`client.go`（统一调用封装）、`usage.go`（用量统计）、`providers.go` 降级链改造、handlers 接线（`/ai/chat` 返回 `degraded`、`/agent/chat` 降级不计费、`GET /ai/usage`）、`models.go` 重构、`main.go` 路由、`.env.example` 配置说明。

### 4.1 能力评审结论

| 能力 | 验收口径 | 结论 | 证据 |
| --- | --- | --- | --- |
| 模型调用正常 | 统一封装、可配置 | ✅ 良好 | `postJSON` 统一入口；`AI_MAX_RETRIES`(0..5) / `AI_RETRY_BASE_MS`(0..5000ms) / `AI_TIMEOUT_SECONDS`(0..900s) 全部钳制；chat 60s / image 120s / video 600s 分类默认超时；响应体 4MB 读取上限 |
| 失败重试 | 仅瞬时错误重试 | ✅ 正确 | 仅网络错 / 429 / 5xx 指数退避（单次上限 5s），尊重 `Retry-After`（钳制）；4xx 不重试（`TestChatNoRetryOnClientError`） |
| 超时处理 | 分类明确 | ✅ 正确 | 每次尝试独立 `context.WithTimeout`（重试不继承旧 deadline）；超时 vs 取消用父/子 context 精确区分（`TestChatTimeoutClassification`）；`aiHTTPClient` 不设全局 Timeout，注释说明缘由 |
| 失败自动降级 | 链式降级 | ✅ 正确 | 指定供应商 → 其余已启用 chat 供应商 → 离线 mock，返回 `degraded:true`（`TestChatDegradesToSecondProviderOnFailure` / `TestChatDegradesToMockWhenAllProvidersFail`）；`/agent/chat` 降级回复**不计费**（与防刷付费 Key 口径一致） |
| 无敏感信息泄露 | 错误脱敏 | ✅ 良好 | `AIError` 仅含 Kind/Provider/Status + `redact()` 处理的 detail；`PublicError()` 泛化文案不回显上游；`redact()` 覆盖 Bearer / `sk-*` / key 型赋值 / URL query 并截断 200 字符；`api_key` 永不序列化（`TestUpstreamErrorDoesNotLeakSecrets` / `TestDefaultProvidersLoadsAPIKeyButNeverSerializesIt` / `TestRedact`） |
| 用量统计 | 脱敏聚合 | ✅ 良好 | kind+provider 维度 requests/successes/failures/retries/fallbacks/tokens/latency/avg/last_used；`UsageSnapshot()` 排序 + totals 汇总；仅标识与计数，无密钥/内容；`GET /ai/usage` 挂 auth 组 |

### 4.2 测试覆盖（本地实测全过：aimodel 4.909s + handlers 0.322s）

11 个用例：重试后成功 / 4xx 不重试 / 降级第二供应商 / 全失败降级 mock / 超时分类 / 密钥不泄露 / 无 Key 降级 / 用量汇总 / api_key 不序列化 / redact / usage 端点。主干基线上 `aimodel` 包测试覆盖为 **0** —— 该层把核心调用路径全部补上了测试。

### 4.3 非阻塞观察项

| # | 观察 | 影响 | 建议 |
| --- | --- | --- | --- |
| O1 | 用量统计为进程内聚合：重启清零、多实例不汇总 | 与「轻量」定位相符，单副本无影响 | 多副本部署前外置（Redis/表） |
| O2 | `classifyStatus` 对 4xx 与 5xx 同归 `ErrKindUpstream` | 不影响重试判定（4xx 不重试），仅分类粒度粗 | 可细分 `invalid_request` |
| O3 | token 估算（≈4 字符/token）仅用于离线 mock 占位 | 统计口径已在代码注明 | 无需改 |
| O4 | `GET /ai/usage`、`/ai/providers` 未挂 `aiLimiter` | 只读端点、auth 组内，风险低 | 可顺带加限流 |
| O5 | 真实外部上游未进 e2e（无 Key 环境按设计走降级） | 单元测试用本地假上游已验证（`docs/ai-service-verification.md`） | 有 Key 的预发环境补手工验证 |

**智能层结论：实现质量良好，「模型调用正常、失败自动降级、无敏感信息泄露」口径在单元 + 假上游联调层面均满足；无阻塞问题。WIP 未提交，本报告不代为提交——建议并行会话尽快提交，使上述 11 个用例进入主干门禁。**

## 5. 验收标准 ②：无阻塞性 Bug —— ✅ 通过

### 5.1 本周发现并已修复（当日修复、已提交、CI 绿）

| 缺陷 | 发现环节 | 处置 |
| --- | --- | --- |
| i18n 插值单花括号 ×2：`collab.share.views`「访问 {count} 次」、`collab.members.removeConfirm`「移除成员 {name}」——界面原样显示占位符 | 全链路 e2e 联调 | `e927109`（zh/en 成对修正，已验证插值正常） |
| 节点悬浮工具条（z-70）遮挡顶栏按钮 | e2e 用例设计 | 用例内节点下移规避 + 文档记录（悬浮层设计使然，非产品缺陷） |
| P0 脚本沙箱 RCE；H1-H9：画布乐观锁 / `canvas_data` 绕过 / 生成状态枚举 / asynq 接线 / 媒体归属与配额 / AI 计费限流 / body 上限 / 脚本超时秒制 | 接口安全评审 | `14c19dc…aee2c8e` 全部已提交，CI 绿 |

### 5.2 当前遗留项（全部非阻塞，均有口径与去处）

| # | 遗留 | 定性 | 处置建议 |
| --- | --- | --- | --- |
| L1 | 协作面板对接 Python 演示服务（令牌 / vite 代理 / 项目 id 三不通）；分享步骤仅对 `/api/collab/**` 打桩驱动真实 UI，其余 `/api/v1/**` 全真实 | 边界（已文档化 `docs/full-flow-e2e.md` §2） | 协作服务 Go 化 + JWT 验签 |
| L2 | `/generate/*` 生成端点需 Redis asynq 队列，e2e 未覆盖 | 边界（AI 辅助离线路径已覆盖） | CI 加 Redis 服务后补 generate e2e |
| L3 | 4 个早期原型 spec（navigation-shell / nova-homepage / sandbox-plugin / script）共 14 例，8 例失败——断言随 UI 演进过期（旧首页文案「Nova AI助手」、404 页双文本命中 strict mode、旧移动端抽屉结构）；**错误快照显示当前页面正常渲染**（工作台壳、404 页均工作） | 技术债，非产品缺陷；不在 CI 门禁内 | 清理或按当前 UI 重写后纳入门禁 |
| L4 | 智能层 WIP 未提交 | 状态项（质量已评审、11 用例全过） | 并行会话提交 |
| L5 | 分享链接列表展示用 `share_id`，后端返回 `url` 为 `/share/<token>`；前端无 `/share/:token` 路由 | 小不一致 | 随 L1 协作改造统一 |

**判定：核心流程 5 轮 0 失败；本周发现缺陷 100% 当日修复；遗留 5 项均为边界 / 技术债 / 状态项，不影响核心流程可用性 —— 无阻塞性 Bug。**

## 6. CI 门禁状态

@ `e927109`：**10/10 job success** —— Type Check / Lint / Unit Tests(422) / Backend Tests / Build / Canvas E2E(51) / **Full Flow E2E（本周新增）** / UI Reuse Report / Commit Messages / CI success。

`Full Flow E2E` 步骤级核验：`postgres:16-alpine` 服务就绪 → `Start backend`（健康检查轮询通过）→ `playwright test e2e/full-flow.spec.ts` success → 无失败产物上传（skipped）。

## 7. 总结论

| 验收标准 | 判定 | 依据 |
| --- | --- | --- |
| 核心流程成功率 100% | ✅ | 全链路用例本地 ×4 + CI ×1 = **5/5 全过**（10 阶段 66 断言，保存三重验证）；门禁内 e2e 53/53、单元 422/422、后端 9 包 0 失败 |
| 无阻塞性 Bug | ✅ | 本周发现缺陷全部当日修复提交（含 2 个 i18n 插值缺陷）；遗留 5 项逐项列出，均为非阻塞且各有处置去处 |

**本周全链路评审通过。** 后续优先级建议：① 并行会话提交智能层（测试已备好）→ ② 协作服务 Go 化（L1/L5）→ ③ 遗留原型 spec 清理（L3）→ ④ Redis 队列 e2e（L2）。
