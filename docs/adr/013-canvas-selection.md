# ADR 013：基础选择交互（点击选中、框选、选中态）

- 状态：已采纳
- 日期：2026-11-21
- 相关代码：`web/src/lib/canvas/selection.ts`、`web/src/pages/canvas/project.tsx`、`web/src/components/canvas/canvas-node.tsx`、`web/src/components/canvas/nova-canvas.tsx`

## 背景

画布已有节点拖拽、缩放和连线，但选择链路存在几处不一致：

- 点击节点、框选、空白取消分散在 capture / bubbling / window 三层事件里，缺少可单测的纯逻辑；
- 框选只识别 Shift，点击却识别 Shift / Ctrl / Meta，同一套多选在不同入口行为不一致；
- Ctrl 被 NovaCanvas 当作临时平移键，Ctrl+点击节点时既切换选择又开始平移；
- 鼠标在画布外释放时 `mouseup` 可能丢失，框选矩形会残留；
- 图元单击会顺带打开样式面板，单击选中的语义被对话框打断。

## 决策

### 1. 选择计算抽成纯函数

`web/src/lib/canvas/selection.ts` 提供：

| 函数                      | 职责                                         |
| ------------------------- | -------------------------------------------- |
| `normalizeWorldRect`      | 起止点转左上角 + 正宽高，支持反向拖拽        |
| `worldRectIntersectsNode` | 世界坐标选框与节点包围盒相交判定             |
| `selectionAfterClick`     | 点击后的选择集合（普通点击 / 叠加切换）      |
| `selectionAfterMarquee`   | 框选后的选择集合（叠加模式保留起手已选节点） |

组件只负责事件和状态，不再手写集合与相交公式；`selection.test.ts` 固定边界行为（仅边缘接触不算命中）。

### 2. 交互约定

- **单击节点**：单选；点击已选中的节点保持当前多选，便于直接拖动整组；
- **Shift / Ctrl / Meta + 单击**：切换该节点，保留其他选择；
- **空白处按下拖动**：框选，选框从空白处起手，命中判定使用世界坐标；
- **Shift / Meta + 框选**：在起手时的已选集合上追加，移出选框的节点不会被移除；
- **点击空白**：清空节点与连线选择，并关闭浮动面板；
- **Ctrl + 点击节点**：优先多选，不触发临时平移；空格 + 拖拽仍可从任意位置平移画布；
- **浮层跟随真实选择**：单节点面板只跟本次实际按下的单选节点；多选、空选或连线选中时关闭节点工具条/面板。

### 3. 选中态

- 节点外壳统一使用 `#2f80ff` 描边与 1px 外发光，透明图元同样可见；
- 选中节点提升到 `z-50`，避免被未选中的重叠节点遮挡；
- 根节点输出 `data-selected`，供 E2E 与外部检查读取；
- 多选时工具栏展示选中数量，删除等批量操作作用于整个选择集合。

### 4. 收尾与防残留

- `pointerup`、`pointercancel`、`window blur` 与 `mouseup` 都会清空框选状态，画布外释放不会留下选框；
- 单击图元只负责选中，样式面板仍通过双击或悬浮工具条的“样式”入口打开。

## 影响

- 新增 `web/e2e/canvas-selection.spec.ts`：点击选中、Shift/Ctrl 多选、空白取消、框选命中/未命中、Shift 追加框选、框选后整体拖动、选中描边颜色；并覆盖多选面板目标、Ctrl+A 浮层清理与连线选中清理；
- 稳定的画布 E2E 子集运行在 CI `Canvas E2E` job 中；
- 选择相关公式改动应先跑 `selection.test.ts` 与画布 E2E；
- 后续若加入 Alt 复制、框选连线或框选组内节点，只需扩展 `selection.ts`，不要在组件里复制判定逻辑。
