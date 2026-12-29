# 错误处理模块（全局错误捕获 · 接口失败提示 · 操作失败回滚）

> 目标：**接口报错不崩溃、用户提示清晰、操作可回滚**。统一错误模型沉淀在 `web/src/lib/errors/`，页面与接口层只负责抛出/上报，不再各自拼接错误文案。

## 1. 模块结构

| 文件 | 职责 |
| --- | --- |
| `web/src/lib/errors/app-error.ts` | `AppError` 错误模型与 `normalizeAppError()` / `getErrorMessage()`：把网络异常、超时、取消、HTTP 状态码、校验错误与未知异常归一为 `kind + userMessage + detail + retryable + status` |
| `web/src/lib/errors/error-store.ts` | `useErrorStore` 全局错误提示队列（zustand，最多保留最近 4 条），提供 `push / dismiss / clear` |
| `web/src/lib/errors/global-error-handler.ts` | `reportError()` / `reportApiError()` 上报（1.2s 同来源去重 + 写入通知中心）；`installGlobalErrorHandlers()` 监听 `window.error` 与 `unhandledrejection` |
| `web/src/lib/errors/rollback.ts` | `runWithRollback(plan, operation, options)` 通用回滚执行器 |
| `web/src/components/common/error-toaster.tsx` | `GlobalErrorToaster` 全局错误浮层（`role="alert"`，逐条关闭，复用 `UIButton`） |

i18n 文案位于 `errors.*`（`errors.titles.*` / `errors.messages.*` / `errors.rollback` / `errors.rollbackFailed`），同时补齐了 `errorBoundary.*` 与 `routeError.*` 的中英文 key（此前仅靠 `t(key, fallback)` 显示中文兜底）。

## 2. 全局错误捕获

- 入口 `web/src/main.tsx` 在渲染前调用 `installGlobalErrorHandlers()`。
- `window.error`：捕获同步运行时异常，归一后以 toast 展示，不阻断页面渲染。
- `unhandledrejection`：捕获无人 `catch` 的 Promise/接口异常，调用 `event.preventDefault()` 阻止浏览器默认的未处理拒绝行为，接口报错时页面保持可用。
- `installGlobalErrorHandlers()` 对同一 `window` 幂等（重复调用返回同一卸载函数），测试可用 `resetGlobalErrorHandlersForTests()` 清理。
- 组件级 `ErrorBoundary.componentDidCatch` 与路由级 `RouteErrorPage`（非 404）同样调用 `reportError(..., { source: "boundary" })`，错误既展示兜底 UI，也进入全局提示与通知中心。
- 根节点 `ErrorBoundary` 提供「重试 / 返回首页 / 复制错误信息」，路由 `errorElement` 提供「返回首页 / 重新加载」，异常页面不再白屏。

## 3. 错误归一规则（`normalizeAppError`）

| 输入 | `kind` | 用户文案 |
| --- | --- | --- |
| `TypeError: Failed to fetch`、`ERR_NETWORK`、`ECONNREFUSED` 等 | `network` | `errors.messages.network`（可重试） |
| `AbortError`、`ERR_CANCELED`、取消类文案 | `aborted` | `errors.messages.aborted`（不上报） |
| `TimeoutError`、`ECONNABORTED`、HTTP 408/504 | `timeout` | `errors.messages.timeout`（可重试） |
| HTTP 401 | `unauthorized` | `errors.messages.unauthorized` |
| HTTP 403 | `forbidden` | `errors.messages.forbidden` |
| HTTP 404 | `not_found` | `errors.messages.notFound` |
| HTTP 429 | `rate_limited` | `errors.messages.rateLimited`（可重试） |
| HTTP 5xx | `server` | `errors.messages.server`（可重试） |
| HTTP 400 / 409 / 422 | `validation` | 服务端明确文案优先保留，否则 `errors.messages.validation` |
| 其他 4xx | `client` | 服务端明确文案优先保留，否则 `errors.messages.client` |
| 未知异常 | `unknown` | 可读原文优先，否则 `errors.messages.unknown` |

- 通用占位文案（`Unknown error`、`Failed to fetch`、`Internal Server Error`、`HTTP 500` 等）会被识别并替换为对应类别本地化文案；原始信息保留在 `detail` 便于排查。
- 已归一化的 `AppError` 直接返回；兼容 axios 风格 `{ response: { status, data: { error } } }`、`{ status, message }`、`NovaApiError`、`NovaSDKError`、`CollabApiError` 等结构。
- 文案通过 `i18n.t()` 实时读取，中英文切换后提示同步变化。

## 4. 接口失败提示分层

| 层 | 位置 | 行为 |
| --- | --- | --- |
| 全局处理器 | `lib/errors/global-error-handler.ts` | 未捕获的 Promise/运行时异常 → 全局浮层 + 通知中心；同来源同文案同细节 1.2s 内去重 |
| React Query | `components/layout/app-providers.tsx` | 全局 `QueryCache` / `MutationCache` `onError` → `reportError(error, { source: "api" })` |
| 接口封装 | `services/nova/api.ts` | `request` / `retouchRequest` / `billingRequest` / `uploadMedia` / `exportPsd` / `projectReal` 系列 / `chatCompletionStream` 统一走 `fetchJson` 与 `normalizeNovaApiError`：网络异常与 `!res.ok` 都转为带友好文案的 `NovaApiError`（保留 `code` / `detail` 供调用方分支） |
| SDK | `sdk/client.ts` | 保留 `NovaSDKError` 与状态码；网络异常与非 2xx 响应文案归一为友好提示 |
| 协作 API | `services/nova/collab-api.ts` | 保留 `CollabApiError` 与 `status`；403 保留后端原始 message 以维持 `CollabPanel` 权限串（如 `'member:manage'`）的本地化映射，其余状态使用友好文案 |

## 5. 操作失败回滚

### 5.1 通用执行器

```ts
const result = await runWithRollback(
    {
        snapshot: () => structuredClone(state), // 1. 操作前快照
        restore: (snapshot) => setState(snapshot), // 2. 失败恢复（支持异步）
        context: "feature.operation",
    },
    async () => {
        /* 3. 可能失败的异步操作 */
    },
);
// { ok: true, value } 或 { ok: false, error: AppError, rolledBack: boolean }，不向调用方抛未捕获异常
```

- 失败时先 `restore(snapshot)`，再由 `reportError(..., { source: "operation", hint })` 上报：
  - 回滚成功 → 提示 `errors.rollback`（「已自动恢复到操作前的状态」）并写入通知中心；
  - 回滚本身失败 → `rolledBack=false`，提示 `errors.rollbackFailed`（「操作失败，且未能自动恢复状态，请刷新页面重试」）。
- `options.report === false` 可关闭上报（调用方自行提示），仍返回结构化结果。

### 5.2 WebDAV 同步接入点

`services/app-sync.ts` 的 `syncDomain`：

1. 读取远端清单与本地数据 `localData` 作为快照；
2. 合并远端数据并 `applyData(mergedData)` 写入本地（记录 `applied`）；
3. 上传媒体与清单；
4. 后续任一步失败 → `restore` 用 `localData` 回滚 `applyData(localData)`，避免「本地已并入远端、远端清单却没上传成功」的半完成状态，随后抛出错误。
5. `components/layout/app-config-modal.tsx` 的同步失败处理改为 `reportError(..., { source: "operation" })`，与 `runWithRollback` 的上报在 1.2s 去重窗口内合并，不重复弹窗；失败原因（含回滚结果）显示在全局浮层与同步状态栏。

## 6. 验收对账

| 验收标准 | 实现与验证 |
| --- | --- |
| 接口报错不崩溃 | 全局 `unhandledrejection` 捕获并 `preventDefault()`；`e2e/error-handling.spec.ts` 验证未处理拒绝仅弹 toast、页面仍可交互；`/login` 接口 500/断网仅提示不白屏 |
| 用户提示清晰 | `normalizeAppError` 分类本地化文案（中英双语）；登录 500 显示「服务暂时不可用，请稍后重试」、断网显示「网络连接失败，请检查网络后重试」，不暴露 `panic` / `Failed to fetch` 原文；接口层与 React Query 统一走同一套归一逻辑 |
| 操作可回滚 | `runWithRollback` 快照/恢复/回滚提示；`services/app-sync.test.ts` 验证 WebDAV 清单上传失败后 `replaceProjects` 回滚到本地快照且浮层提示「已自动恢复到操作前的状态」 |

## 7. 测试与验证

| 范围 | 文件 | 说明 |
| --- | --- | --- |
| 错误归一 | `src/lib/errors/app-error.test.ts` | 网络/超时/取消/401–503/校验/未知异常、中英文切换 |
| 错误队列 | `src/lib/errors/error-store.test.ts` | 最多 4 条、唯一 id、关闭与清空 |
| 全局捕获与上报 | `src/lib/errors/global-error-handler.test.ts` | 上报、去重、silent/aborted、`error` 与 `unhandledrejection`（含 `preventDefault`）、幂等与卸载 |
| 回滚执行器 | `src/lib/errors/rollback.test.ts` | 成功不恢复、失败恢复并提示、恢复失败提示、异步 restore、静默上报 |
| 浮层 UI | `src/components/common/error-toaster.test.tsx` | 标题/文案/细节/回滚提示/关闭 |
| 错误边界 | `src/components/common/ErrorBoundary.test.tsx` | 兜底 UI + 上报 + 重试恢复 |
| 接口层 | `src/services/nova/api.test.ts`、`src/sdk/client.test.ts` | 状态码映射、校验文案保留、断网归一、流式接口 |
| WebDAV 回滚 | `src/services/app-sync.test.ts` | 成功合并上传；上传失败回滚本地快照 |
| 端到端 | `e2e/error-handling.spec.ts`（3 例，已加入 CI `Canvas E2E` 子集） | 全局运行时异常/未处理拒绝 toast 与关闭、接口 500 友好提示、断网友好提示 |

验证命令（`web/` 下）：`pnpm typecheck`、`pnpm test`、`pnpm lint:ci`、`pnpm build`、`pnpm exec playwright test e2e/error-handling.spec.ts`。
