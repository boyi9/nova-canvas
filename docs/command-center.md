# 指挥中心（Command Center）

> 对齐原型 `p1_command_center.html`（v12.94.0 重命名为 `command-center.html`）的指挥中心页定位，本期落地 **画布列表 / 最近项目 / 数据统计卡片**，并支持画布项目的新建、打开、重命名与删除。

- 路由：`/command-center`（`ROUTES.commandCenter`）
- 页面：`web/src/pages/command-center/index.tsx`
- 数据统计纯函数：`web/src/lib/command-center/stats.ts`
- 主导航入口：`web/src/constant/navigation-tools.ts`（「创作」分组，i18n key `navigation.command-center`）
- 数据来源：`useCanvasStore`（与「我的画布」共享同一持久化画布库）；挂载时调用 `initCanvasBackendSync()`（无 token 时立即返回）

## 页面结构

1. **数据统计卡片**（`data-testid="command-center-stats"`，4 张）
   - 画布总数（`stat-canvas-count`）
   - 图元总数（`stat-node-count`，所有画布 `nodes.length` 之和）
   - 连线总数（`stat-connection-count`，所有画布 `connections.length` 之和）
   - 近 7 天更新（`stat-recent-count`，`updatedAt` 落在最近 7 天内的画布数）
2. **最近项目**（`data-testid="recent-projects"`）
   - 按 `updatedAt` 倒序取前 4 个；卡片显示标题、更新时间、节点/连线统计与「打开」按钮
3. **画布列表**（`data-testid="canvas-list"`）
   - 完整画布列表（按更新时间倒序），含标题、节点/连线统计、更新时间
   - 搜索框（`data-testid="canvas-search"`）按标题子串过滤（忽略大小写），无匹配显示空态
   - 行操作：打开、重命名（行内输入 + 保存/取消，Enter 保存 / Esc 取消）、删除（复用共享删除确认弹窗 `CanvasDeleteProjectsDialog`）
4. **新建画布**（`data-testid="command-center-create"`）：创建后跳转到 `/canvas/:id`
5. 空态 / 加载态：`hydrated=false` 时显示 `UISkeleton` 骨架；无画布 / 无最近项目 / 无搜索结果均有提示

## 验收标准对应

| 验收标准 | 实现与验证 |
| --- | --- |
| 画布列表正常展示 | 列表渲染全部画布并展示标题/统计/更新时间；单测 `canvas-list` 行数/内容与搜索过滤；E2E 验证空态→新建后列表出现→重命名后更新→刷新后保持→删除后恢复空态 |
| 项目增删改查正常 | 增：`createProject` + 跳转画布页；查：列表 + 打开画布；改：行内 `renameProject`（更新时间刷新，最近项目/统计联动）；删：行内删除触发共享确认弹窗后 `deleteProjects` |

## 数据口径（`src/lib/command-center/stats.ts`）

- `computeCommandCenterStats(projects, now?, windowDays=7)`：返回 `{ canvasCount, nodeCount, connectionCount, recentUpdatedCount }`
- `sortProjectsByUpdated(projects)`：按 `updatedAt` 倒序（不改入参，无效日期排最后）
- `pickRecentProjects(projects, limit=4)`：取最近 `limit` 个
- `filterProjectsByTitle(projects, query)`：忽略大小写按标题过滤

## 验证

| 项 | 方式 | 结果 |
| --- | --- | --- |
| 统计/排序/过滤纯函数 | `src/lib/command-center/stats.test.ts` | 5/5 |
| 页面：统计卡片/最近项目/列表展示/新建跳转/重命名/取消重命名/搜索/删除确认/加载态 | `src/pages/command-center/index.test.tsx` | 8/8 |
| 真实浏览器：空态 → 新建 → 打开 → 重命名 → 刷新持久化 → 搜索 → 删除确认 | `e2e/command-center.spec.ts`（CI `Canvas E2E` 子集） | 1/1 |
| 路由与导航 | `src/router/routes.test.ts` + `e2e/navigation-shell.spec.ts` | 通过 |
