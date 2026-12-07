# ADR 015：画布高级交互（拖拽、尺寸、分组、吸附与图层）

- 状态：已采纳
- 日期：2026-11-30
- 相关代码：`web/src/lib/canvas/canvas-snap.ts`、`canvas-grouping.ts`、`canvas-layer-order.ts`、`web/src/components/canvas/canvas-node.tsx`、`canvas-toolbar.tsx`、`canvas-context-menu.tsx`、`web/src/pages/canvas/project.tsx`

## 背景

图元已复用节点模型的拖拽、选择和四角缩放；但仍缺少明确的分组/解组操作、拖拽吸附反馈和图层顺序调整。此前节点渲染顺序只依赖数组 DOM 顺序和固定 class，无法持久化用户调整的层级。

## 决策

### 1. 图元拖拽与尺寸调整继续复用节点模型

- 矩形/圆形与其他节点共用 `handleNodeMouseDown`、四角 `ResizeHandle` 和最小尺寸逻辑；
- 世界坐标位移统一走 `screenDeltaToWorld`，缩放下手感一致；
- 拖拽中先计算预览，rAF 合帧提交；mouseup 后完成分组归属和历史提交。

### 2. 拖拽吸附使用纯函数

`canvas-snap.ts` 对整体移动包围盒吸附：

- 智能参考线：对齐静止图元的左/中/右、上/中/下；
- 网格参考线：对齐移动包围盒边/中心最近的 48 世界单位网格线；
- 阈值以 **8 屏幕像素** 定义，拖拽时按 `8 / viewport.k` 换算为世界单位；
- `Alt` 拖拽关闭网格与智能吸附；
- 返回吸附后的 `dx/dy` 与参考线位置，页面只在拖拽期间渲染橙色虚线，mouseup 清理。

### 3. 分组是一层扁平分组

`canvas-grouping.ts`：

- `Ctrl/Cmd + G` 将至少两个非 Group 选中节点包进一个 Group 节点；
- 组节点包围盒等于选择范围；子节点通过 `metadata.groupId` 指向组；
- `Ctrl/Cmd + Shift + G` 解组选中 Group，或把选中子节点移出原组；
- 解组只移除 Group 节点本身，不清除子节点；子节点继续保留在画布并保持选中；
- 不引入嵌套组，保持现有拖拽、删除、连线、导入导出模型。

### 4. 图层顺序同时维护数组顺序和 zIndex

`canvas-layer-order.ts` 支持：

| 操作           | 行为                               |
| -------------- | ---------------------------------- |
| Bring to front | 选中节点整体移到数组末尾           |
| Bring forward  | 每个选中节点与后一个未选中节点交换 |
| Send backward  | 每个选中节点与前一个未选中节点交换 |
| Send to back   | 选中节点整体移到数组开头           |

操作后为所有节点重建连续 `zIndex`。渲染层读取显式 `zIndex`，选中节点临时提升到至少 50；`data-z-index` 供测试与外部工具读取。

入口：

- 右键菜单：置于顶层 / 上移一层 / 下移一层 / 置于底层；
- `Ctrl/Cmd + ]` 上移，`Ctrl/Cmd + ]` + Shift 置顶；
- `Ctrl/Cmd + [` 下移，`Ctrl/Cmd + [` + Shift 置底。

### 5. 工具条与快捷键

- 多选两个及以上节点时，工具条“组”按钮变为“创建组”；
- 选中 Group 或已分组子节点时显示“解组”；
- 快捷键帮助补充分组、解组和图层顺序。

## 影响

- 新增 snap/grouping/layer-order 纯函数测试，覆盖边界、吸附优先级、分组包围盒、子节点保留和连续操作；
- 新增 `web/e2e/canvas-advanced.spec.ts`：网格吸附与参考线、矩形尺寸调整、分组/解组、重叠图元 zIndex 调整与图层持久化；
- `CanvasNodeData.zIndex` 是可选字段；旧数据无值时按 Group=5、普通节点=10 渲染；
- 调整图层顺序会重建全量连续 zIndex，但只应通过 `reorderCanvasNodes` 修改，避免数组顺序和 zIndex 脱节。
