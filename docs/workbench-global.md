# 工作台全局功能（用户信息 / 退出登录 / 全局搜索 / 通知中心）

> 交付物：顶栏全局功能组件。代码位置：`web/src/components/layout/`（`user-menu.tsx`、`notification-center.tsx`、`notification-bridge.tsx`）+ `web/src/services/auth-session.ts` + `web/src/stores/use-user-store.ts`、`use-notification-store.ts`。

## 1. 用户信息展示与退出登录

- **数据源**：登录/注册（`/login`，双模式表单）调用后端 `/auth/login`、`/auth/register`（Go 后端与 `web/server/mock-api.mjs` 均提供），响应 `{user, token}`：
  - `token` → `localStorage["nova_token"]`（SDK / 协作 / 画布同步等既有读取方自动生效）；
  - `user` → `use-user-store`（localStorage 持久化 `nova-workbench-user`），字段 `id/email/name/avatar/plan/credits`。
- **仅有令牌时**（外部注入令牌场景）：`UserMenu` 自动调 SDK `me()`（`GET /auth/user/profile`，后端已存在）补拉用户信息；失败显示占位文案，不阻塞。
- **用户菜单**：顶栏头像按钮（头像图或姓名首字母）→ 下拉：姓名 / 邮箱 / 版本 Tag / 积分 + 退出登录。
- **退出登录**：`POST /auth/logout`（尽力，撤销 refresh 会话）+ 本地清除令牌与用户信息 → 跳 `/login`。访问令牌本身存活至 TTL，属后端现状。
- 无令牌时顶栏显示「登录」入口；`/login` 为独立布局（无顶栏）。

## 2. 全局搜索

- 入口：顶栏搜索按钮 + `⌘K`/`Ctrl+K`（既有基建，`command-palette.tsx` 自研面板）。
- 数据源扩展为两组：**页面**（`navigationTools`）+ **画布项目**（本地 store `projects`，直达 `/canvas/:id`）。键盘导航（↑↓/Enter/Esc）保持。
- 结果分组 i18n：`commandPalette.group.pages / canvasProjects`。

## 3. 通知中心

- `use-notification-store`（内存态，上限 50）：`push / markAllRead / clearAll`，`countUnread` 计算未读。
- `NotificationBridge`（挂在 `AppProviders`，SPA 全程存活）：订阅 `use-workbench-agent-store` 的生成任务，`succeeded/failed` 状态迁移推入通知（标题为 i18n 键，detail 为 prompt/错误摘要）。
- 顶栏铃铛 + 未读徽标（>9 显示 9+）；打开面板即全部已读；条目含状态色点、标题、摘要、相对时间；空态与「全部已读/清空」操作。

## 4. 验收与回归

| 项 | 方式 | 结果 |
| --- | --- | --- |
| 注册 → 用户信息展示 → 退出登录清令牌 | `e2e/workbench-global.spec.ts`（5 例，自起 mock-api） | ✅ |
| 全局搜索页面跳转 / 画布项目直达 | 同上 | ✅ |
| 通知中心空态与已读交互 | 同上 | ✅ |
| 通知 store 单测（push 上限/已读/清空） | `use-notification-store.test.ts` | ✅ |
| i18n 中英成对 | `topNav.userMenu/notifications`、`commandPalette.group`、`login.*` 脚本校验 | ✅ |
| CI | `workbench-global.spec.ts` 已加入 canvas-e2e 稳定子集 | ✅ |

## 5. 已知边界

- 登录/注册复用 mock 或 Go 后端；忘记密码仍为占位提示（后端无对应流程）。
- 访问令牌本地存储、退出不即时吊销（后端现状）；refresh 轮换已有接口，前端刷新流程后续接入。
- 通知为本地内存态（刷新清空），跨设备通知需后端 notification 表（`generations` 表已具备字段，扩表成本低）。
