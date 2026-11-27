# 周评审：无限画布骨架（核心交互）

- 日期：2026-11-21
- 范围：`ec2201f..b5a77e2`（视口坐标/DPI、缩放平移、基础图元与样式、选择交互）
- 评审方式：代码走查 + 单元测试 + 画布 Playwright + 针对性边界复现
- 结论：**通过**。坐标数学、缩放平移、框选计算、图元渲染和选择交互验收通过；评审发现的 C-01/C-02/C-03 已整改，C-04 保留为后续体验优化。

## 1. 结论摘要

| 维度             | 结论 | 证据                                                                                                               |
| ---------------- | ---- | ------------------------------------------------------------------------------------------------------------------ |
| 坐标系统一与 DPI | 通过 | `viewport.ts` 纯函数收口；容器、网格、节点、框选共用世界坐标；容器 E2E 12/12                                       |
| 缩放与平移       | 通过 | 鼠标锚点缩放、5%–500% 夹取、连续滚轮、空白/中键/空格平移通过；额外验证“空格从节点上起手”只平移、不拖节点、不误选中 |
| 点击选中与框选   | 通过 | 选择单测 15/15；点击、Shift/Ctrl 多选、空白取消、框选命中/未命中与状态清理回归通过                                 |
| 选中态高亮       | 通过 | 选中节点蓝色描边与 `data-selected` 正确；hover 与 selected 同色的体验风险见 C-04                                   |
| 图元渲染与样式   | 通过 | 矩形/圆形/文本/图片及样式面板 E2E 通过；几何纯函数覆盖描边内缩、圆角夹取、非法值清洗                               |
| 工程门禁         | 通过 | typecheck/lint/test/build 通过；稳定的画布 E2E 子集已接入 CI，见 C-03 整改                                         |

## 2. 评审发现与整改

### C-01 · P1 · 多选取消一个节点后，会误打开“剩余节点”的面板

**位置**

- `web/src/pages/canvas/project.tsx:1228-1249`
- `web/src/pages/canvas/project.tsx:1262-1263`
- `web/src/pages/canvas/project.tsx:1293-1303`

**原复现**

1. 创建图片节点 A、B，点击 A 使其选中；
2. Shift+点击 B，此时 A、B 均被选中；
3. Shift+点击 A，意图只是取消 A，保留 B；
4. 实际给 **B** 打开了提示词面板，尽管本次按下/释放都发生在 A 上。

**原因**

`handleNodeMouseDown` 只保存修饰键切换后的 `initialSelectedNodes`。第 3 步后选择集合只剩 B，因此：

- `wasClick` 因“未移动且剩余节点数为 1”被误判为一次普通单节点点击；
- `clickedNodeId` 取自 `initialSelectedNodes[0]`，即 B，而不是实际按下的 A；
- `finishNodeDrag` 随后执行 `setDialogNodeId(B)`。

**整改**

- `dragRef` 新增 `clickPanelNodeId`，在节点 mousedown 时记录真实按下节点；
- 只有“未拖动、选择集合为 1、且唯一节点就是真实按下节点”才允许在 mouseup 打开面板；
- `selectNodeByEvent` 在多选、清空或切换后剩余节点不是本次按下节点时关闭旧面板；
- 回归用例：`multi-selection does not open the panel of an unclicked node`。

状态：**已修复**。

### C-02 · P2 · 多选/连线选择后，单节点悬浮工具条与面板未一致清理

**位置**

- `web/src/pages/canvas/project.tsx:669-672`
- `web/src/pages/canvas/project.tsx:1204-1209`
- `web/src/pages/canvas/project.tsx:1552-1558`
- `web/src/pages/canvas/project.tsx:3248-3256`

**原复现：Ctrl+A**

1. 点击矩形节点，出现单节点悬浮工具条；
2. Ctrl+A 选中矩形与圆形；
3. 两个节点的 `data-selected` 都为 `true`，但“配置图元样式”单节点工具条仍保留 1 个。

同根因路径还包括：Shift 追加为多选后原提示词面板保留；点击/右键连线只清空 `selectedNodeIds`，节点工具条与面板可能继续显示。

**整改**

- `toolbarNode` 只在当前选择为单节点时显示，并要求 `toolbarNodeId` 等于唯一选中节点；
- Ctrl+A 同步关闭节点面板与工具条状态；
- Shift 切换导致非单选时，`selectNodeByEvent` 关闭旧节点面板；
- 连线选中/右键显式关闭节点面板与工具条状态；
- 回归用例：`Ctrl+A hides the single-node hover toolbar and closes panels`、`selecting a connection closes node selection UI`。

状态：**已修复**。

### C-03 · P2 · 画布 E2E 未进入自动质量门禁

**位置**

- `.github/workflows/e2e.yml:1-6`
- `.github/workflows/ci.yml:60-71`

E2E 工作流此前仅支持 `workflow_dispatch`；CI 只运行 Vitest，不运行 Playwright。全量 Playwright 另有 `nova-homepage` 7 项历史失败（期望旧文案“Nova AI助手”），不应与画布回归混为一谈，但也说明“直接恢复全量 E2E”不可行。

**整改**

- `ci.yml` 新增 `Canvas E2E` job，并纳入 `CI success` 聚合门禁；
- 自动门禁只跑当前稳定子集：`canvas-container.spec.ts`、`canvas-shapes.spec.ts`、`canvas-selection.spec.ts`；
- 失败时上传 `web/test-results/` 便于排查；
- 全量 E2E 与历史首页用例继续单独修复，暂不阻断主干。

状态：**已修复**。

### C-04 · P3 · hover 与 selected 使用同一蓝色高亮，选中态不够可辨识

**位置**

- `web/src/pages/canvas/project.tsx:681-682`
- `web/src/components/canvas/canvas-node.tsx:158-161`
- `web/src/components/canvas/canvas-node.tsx:375-393`

`activeNodeId` 优先取 `hoveredNodeId`，`isFocusRelated` 又与 `isSelected` 一起进入 `isActive`，最终都使用 `selectionBlue`。因此未选中节点仅被 hover 时也会呈现与选中相同的蓝色描边。

这不影响 `data-selected` 和框选命中正确性，但视觉上不能可靠地区分“悬停”与“已选中”。建议后续 hover 使用更弱描边/阴影，选中保留蓝色实线；若这是明确设计，可降级为体验备注。样式面板随缩放/底部裁切已在 ADR 012 记录。

状态：**保留，不阻断本周骨架验收**。

## 3. 已验证通过的重点

- 选择纯逻辑：500 组确定性随机框选、8000 次命中判定与独立参考实现一致；边缘接触不命中、反向拖拽等价。
- 缩放下框选：约 60% 缩放时，选框屏幕几何与鼠标起止矩形误差小于 1.5px；命中结果与独立世界坐标复算一致。
- 空格从节点上拖拽：视口发生平移，节点世界坐标保持不变，节点不被误选中。
- 图元：矩形/圆形 SVG 几何、圆形等比缩放、文本草稿、图片 blob 渲染、样式面板配置均通过。

## 4. 验证记录

| 检查                                              | 结果                         |
| ------------------------------------------------- | ---------------------------- |
| `pnpm test`                                       | 260/260 通过                 |
| 画布 Playwright（container + shapes + selection） | 24/24 通过                   |
| 原评审复现：多选取消后的面板目标                  | 整改后通过                   |
| 原评审复现：Ctrl+A 隐藏单节点工具条               | 整改后通过                   |
| 原评审复现：空格从节点上平移                      | 通过                         |
| `pnpm typecheck` / `lint:ci` / `build`            | 通过 / 0 error / 通过        |
| CI `Canvas E2E` 子集                              | 已接入 `CI success` 聚合门禁 |

## 5. 剩余事项

1. 修复 C-04 的 hover/selected 视觉区分；如产品确认 hover 语义，可转为说明文档。
2. 修复全量 Playwright 中的 `nova-homepage` 历史失败，再把剩余套件并入自动门禁。
3. 后续加入 Alt 复制、框选连线或框选组内节点时，扩展 `selection.ts`，不要在组件复制判定逻辑。
