# ADR 014：画布状态管理（状态树、历史栈与本地持久化）

- 状态：已采纳
- 日期：2026-11-28
- 相关代码：`web/src/lib/canvas/canvas-state.ts`、`web/src/lib/canvas/canvas-history.ts`、`web/src/pages/canvas/hooks/use-canvas-history.ts`、`web/src/stores/canvas/use-canvas-store.ts`、`web/src/pages/canvas/project.tsx`

## 背景

画布页面此前已有撤销/重做和 localforage 持久化，但状态结构、比较规则、提交时机和持久化清洗散落在 3000+ 行页面组件里：

- 历史快照类型只在页面内部定义，节点/连线/会话/背景/图片信息没有统一状态树描述；
- 历史提交、防抖、上限、撤销/重做逻辑直接操作 `useRef`，缺少纯函数单测；
- 持久化和导入数据未统一清洗，坏数据会直接进入运行时；
- 文档声称撤销包含视口，但实现不含 viewport；如果简单补上，又会把侧栏展开导致的程序化视口变化写进历史。

## 决策

### 1. 以文档快照作为状态树单位

`CanvasDocumentSnapshot` 统一描述可持久化画布内容：

| 字段                               | 说明                                 |
| ---------------------------------- | ------------------------------------ |
| `nodes` / `connections`            | 画布节点与连线                       |
| `chatSessions` / `activeChatId`    | 画布助手会话                         |
| `backgroundMode` / `showImageInfo` | 画布外观设置                         |
| `viewport`                         | 视口，单独防抖持久化                 |
| `viewportSize`                     | 保存视口时的容器尺寸，用于刷新后换算 |

`createCanvasDocumentSnapshot` 负责补齐数组、枚举、布尔和视口的默认值；`sanitizeCanvasProject` 修复持久化/导入项目中的旧数据或坏数据。

### 2. 历史栈记录内容快照，不记录 viewport

撤销/重做使用 `CanvasHistorySnapshot`（不含 viewport）：

- 节点、连线、背景、助手会话进入历史；
- viewport 随项目持久化，但不进入撤销栈；
- 原因：侧栏展开、窗口分屏、首次测量居中都会程序化改变 viewport，这些不是用户可撤销的编辑操作。

`canvas-history.ts` 提供纯函数：

- `pushCanvasHistory`：防抖提交当前快照，past 有界、清空 future；
- `undoCanvasHistory` / `redoCanvasHistory`：在 past/future 间移动快照；
- 默认保留 100 条 past，提交防抖 180ms。

### 3. React 侧收敛到专用 Hook

`useCanvasHistory` 负责页面侧的历史运行时：

- 接收当前快照、`active`、`paused`、`onApply`、`equals`；
- 防抖提交并维护 `canUndo/canRedo`；
- 撤销/重做期间抑制新历史提交；
- 项目加载、切换时调用 `resetHistory(snapshot)` 清空栈。

页面组件不再直接管理 `past/future` 数组，只声明“当前文档快照”和“如何应用历史快照”。

### 4. 本地持久化仍以项目为单位

- `useCanvasStore` 使用 Zustand persist + localforage；
- 文档字段变化立即写入内存项目，viewport 与保存时的容器尺寸一起 500ms 防抖持久化；
- 刷新恢复时先按 `viewportSize -> 当前容器尺寸` 换算视口，再交给 ResizeObserver 做常规中心补偿；旧项目没有 `viewportSize` 时保持原恢复路径；
- localforage 写入 400ms 防抖；
- persisted/imported 数据在 `getItem`、`importProject`、`replaceProjects`、`updateProject` 均经过 `sanitizeCanvasProject(s)`；
- 写入失败时 `localForageStorage` 回退到 localStorage。

## 影响

- 新增 `canvas-state.test.ts` 与 `canvas-history.test.ts`，覆盖坏数据修复、快照比较、undo/redo、历史上限和 110 次编辑的撤销/重做压力路径；
- 新增 `web/e2e/canvas-state.spec.ts`：撤销清空新节点、重做恢复、撤销后新编辑清空 redo、文档编辑不回滚 viewport、刷新后恢复节点/样式/连线/视口；
- 撤销/重做文档同步更正：viewport 持久化但不进入撤销栈；
- 后续新增画布文档字段时，必须同步 `CanvasDocumentSnapshot`、`createCanvasDocumentSnapshot`、历史快照与项目清洗逻辑。
