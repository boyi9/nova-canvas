# 通用组件库文档

> 对齐原型 `components.html`（v12.99.0，见 `docs/prototype/`）的六大类控件：按钮、表单、弹窗、下拉菜单、颜色选择器、属性面板，另含标签/键帽/提示块/进度/骨架。
> 代码位置：`web/src/components/ui/`；展示页：`/components`。
> 视觉基线：app 令牌已采纳原型 v12.99.0（`web/src/styles/prototype-tokens.css` + ADR 017；2026-12-29 对照复核 v12.94.0→v12.99.0 令牌与运行时样式逐字节零变化）。

## 1. 组件清单与 API

### 1.1 按钮 `UIButton`（`ui/button.tsx`）

对齐原型 `.btn` 矩阵（7 态 × 6 变体 × 5 尺寸 + block）。

| Prop | 类型 | 说明 |
| --- | --- | --- |
| `variant` | `primary \| secondary \| outline \| ghost \| destructive \| soft \| ok \| warn \| danger` | 视觉风格，默认 `primary`。`soft`=面板底、`ok/warn/danger`=dim 底语义色（原型 `.btn-ok/.btn-warn/.btn-danger`） |
| `size` | `xs \| sm \| default \| lg \| xl \| icon` | 高度 22/26/32/44/52，对齐原型栅格，默认 `default` |
| `loading` | `boolean` | 显示 spinner 并禁用（`aria-busy`） |
| `block` | `boolean` | 撑满容器宽度（原型 `.btn-block`） |
| `leadingIcon` / `trailingIcon` | `ReactNode` | 前后图标 |
| `...ButtonHTMLAttributes` | — | 原生按钮属性透传 |

状态：default / hover（accent-hi）/ active（`translate-y-px`）/ focus-visible（`--nova-line-focus` 环）/ disabled（`opacity-50`）/ loading / danger。导出 `buttonVariants` 供 `cva` 复用。

### 1.2 表单（`ui/form.tsx`）

| 组件 | 说明 |
| --- | --- |
| `UILabel` | Radix Label 封装 |
| `UIInput` | `leadingIcon` / `trailingIcon` / `invalid` / `success`（原型 `.input` 6 态） |
| `UITextarea` | `invalid` / `success` 状态样式 |
| `UISwitch` | Radix Switch 封装 |
| `UICheckbox` | 统一 focus / accent 的原生 checkbox |
| `UISlider` | Radix Slider 封装（原型 `.slider`：accent 填充 + r2 轨道）；API 为 `value: number[] / onValueChange` |
| `FormField` | 标签+必填星号+错误/提示，自动把 `id`/`aria-invalid`/`aria-required` 注入唯一子控件 |
| `FormMessage` | 提示文案 |

### 1.3 弹窗（`ui/dialog.tsx`）

`Dialog` / `DialogTrigger` / `DialogContent` / `DialogHeader` / `DialogTitle` / `DialogDescription` / `DialogFooter` / `DialogClose`，基于 Radix Dialog，Portal 渲染，统一遮罩与动画。`DialogContent` 默认**点击遮罩关闭**（对齐 antd `maskClosable=true`，可用 `closeOnOverlayClick={false}` 关闭该行为）。

### 1.4 下拉菜单（`ui/dropdown-menu.tsx`）

`DropdownMenu` / `DropdownMenuTrigger` / `DropdownMenuContent` / `DropdownMenuItem`（含 `variant="destructive"`）/ `DropdownMenuLabel` / `DropdownMenuSeparator`。

### 1.5 颜色选择器 `UIColorPicker`（`ui/color-picker.tsx`）

预设色板 + 原生取色器 + HEX 输入，`variant="popover" | "inline"`，支持 `allowNone` 与非法输入回退。工具函数 `normalizeHexColor` / `DEFAULT_COLOR_PRESETS` 见 `ui/color-utils.ts`。

### 1.6 属性面板（`ui/property-panel.tsx`）

`PropertyPanel` / `PropertyPanelHeader` / `PropertyPanelBody` / `PropertyPanelFooter` / `PropertySection` / `PropertyRow` / `PropertyGrid`。

### 1.7 选择器 `Select`（`ui/select.tsx`）

既有 shadcn/Radix Select，统一从 `@/components/ui` 再导出。

### 1.8 标签与反馈（`ui/feedback.tsx`）

对齐原型 §4（标签/键帽）与 §5（反馈）：

| 组件 | 说明 |
| --- | --- |
| `UITag` | `tone`: `default \| accent \| ok \| warn \| danger \| info \| purple`（dim 底 + 语义描边，原型 `.tag-*`） |
| `UIKbd` | 键帽（原型 `.kbd`） |
| `UICallout` | 提示块：`tone` + `title` + `icon`（原型 `.callout`） |
| `UIProgress` | `value` 0-100 自动夹紧，`role="progressbar"` + `aria-valuenow`，`tone` 语义色 |
| `UISkeleton` | `shape`: `line \| rect \| circle`，`lines` 行数；`motion-safe:animate-pulse`，reduced-motion 自动静止 |

## 2. 使用规则

1. 新页面的上述六类控件一律从 `@/components/ui` 引入，不再直接写 antd 同名组件或裸 `<button>`/`<input>`。
2. 主题走 token（`background/foreground/primary/secondary/muted/destructive/popover`），组件内不写死颜色，明暗自动适配。
3. 弹窗、下拉、颜色弹层统一 Portal，避免被局部 `overflow` 裁切。
4. 复杂控件（Table / DatePicker / Drawer / ProForm）仍可用 AntD，逐步替换。

## 3. 复用率度量

命令：`pnpm measure:ui-reuse`（脚本 `web/scripts/measure-ui-reuse.mjs`）。

- 统计范围：`web/src` 生产文件，**排除** `components/ui/`、展示页 `pages/components/`、`*.test.*`。
- 分类：按钮 / 表单 / 弹窗 / 下拉 / 颜色（属性面板作为“新增采纳”单列，不与旧实现做数字对比）。
- 判定：解析每个文件的 import 来源——组件从 `@/components/ui` 引入计为「复用」，从 `antd` 引入或裸标签计为「未复用」。
- 整体复用率 = 5 个可量化分类的 `shared / (shared + legacy)`。

### 3.1 当前基线（2026-12-31 AI 导演台合入后实测）

| 分类 | 复用 | 未复用(antd/原生) | 总数 | 复用率 |
| --- | --- | --- | --- | --- |
| buttons | 525 | 4 | 529 | **99.2%** |
| forms | 105 | 155 | 260 | 40.4% |
| modals | 52 | 0 | 52 | **100%** |
| dropdowns | 6 | 0 | 6 | **100%** |
| colors | 8 | 0 | 8 | **100%** |
| property-panel（新增采纳） | 2 | — | — | 采纳计数 2 |
| **整体** | **696** | **159** | **855** | **81.4%** |

- 2026-12-31 AI 导演台（v12.99.0 `director.html`，旧名 `p3_director.html` → `/director`，`docs/director.md`）：爆款分析侧栏 + 分镜脚本 / 口播文案双视图 + 五步工作流基础；新增 `pages/director/index.tsx` 全部复用通用组件库（UIButton×9、Dialog×1、UITag/UICallout），无新增 AntD 直连。整体 81.2%→81.4%（buttons 516→525、modals 51→52），property-panel 采纳保持 2。新增 `workflow.test.ts`（6 例）、`pages/director/index.test.tsx`（4 例）与 `e2e/director.spec.ts`（2 例）纳入 CI 子集。
- 2026-12-29 错误处理模块（`docs/error-handling.md`）：新增全局错误浮层 `components/common/error-toaster.tsx`（复用 `UIButton`）、`lib/errors/*`（错误归一 / 错误队列 / 全局捕获 / 回滚执行器）、接口层与 React Query 统一错误归一、WebDAV 同步失败自动回滚。实测整体 81.2%（buttons 516/520、forms 105/260，均来自存量存量 antd 直连），仍高于 80 门禁；新增 9 个单测文件与 `e2e/error-handling.spec.ts`（3 例）纳入 CI 子集。
- 2026-12-28 指挥中心（`p1_command_center.html` → `/command-center`）：画布列表 / 最近项目 / 数据统计卡片，支持画布新建、打开、重命名与删除；全部使用通用组件库（UIButton/UIInput/UICallout/UISkeleton + 复用 CanvasDeleteProjectsDialog），无新增 antd 直连。整体 81.3%→81.5%（buttons 512、forms 105），property-panel 采纳保持 2。新增 `e2e/command-center.spec.ts`（1 例）纳入 CI 子集。

> forms 的 155 处 legacy 含连线编辑条（`canvas-connection-toolbar`）的 2 个 antd `Select`——按规则 4「复杂控件保留」计入未复用，属已知口径。

- 画布主页面集成（p2_canvas.html → 三栏布局，2026-12-27）：新增垂直工具条 `canvas-tool-rail.tsx`（选择/抓手 UIButton×2 + 快速创建矩形/圆/文字/AI 节点 UIButton×4，带 V/H 角标与属性面板开关，快捷键 V/H 接入全局键表）、右侧属性检查器 `canvas-property-panel.tsx`（**PropertyPanel/PropertyRow 首次业务采纳**：设计分区 UIInput×4 提交位置/尺寸、外观分区 UIColorPicker×2 + UISlider×2 复用 `canvas.shape.*` 口径、排版 UISlider 字号；空态画布概览；头部可收起）、迷你地图按原型改造（`canvas-mini-map.tsx`：标题栏「迷你地图」+隐藏按钮+面板 chrome，保留原左下定位与拖拽交互）。**布局为自适应三栏**：宽屏（≥1600px）属性面板默认展开，窄屏默认收起由工具条开关——避免与 Agent 右坞挤压画布（1280 下画布宽度与集成前一致，存量用例零回归）。创建菜单（`NodeCreateMenu`/`ConnectionCreateMenu`）从世界层内迁至世界层外的屏幕坐标浮层（`z-[1200]`，不随画布缩放、不被容器/面板裁剪，双击锚点语义不变）。`UIColorPicker` 弹层 z-50→z-[1200]（修复被 Agent 右坞 z-[70] 遮挡）。整体 81.1%→81.3%，property-panel 采纳 1→2。新增 e2e `canvas-main-page.spec.ts`（2 例）入 CI 子集、单测 `canvas-property-panel.test.tsx`（5 例）。验证：typecheck/lint 0err(494w=基线)/vitest 337/E2E 42/42 通过。
  - 2026-12-28 评审修复：①工具条激活态背景由覆盖 span 改画在按钮自身（原实现不透明 span 按绘制规则遮挡图标，像素实测激活钮亮像素 8→41 恢复）；②迷你地图根元素补回高度并按内容区（150px）计算 scale（原实现根高塌陷至 30px、地图区 0 高且纵向溢出 28px；DOM 实测 root 178/内容 148）；③加载壳迷你地图骨架同步 178px。e2e 加固：迷你地图用例断言内容区尺寸与点击移动视口、工具条用例断言激活图标渲染于按钮内；新增视觉回归 `e2e/visual/canvas-main-page.spec.ts`（工具条+迷你地图基线，防绘制层遮挡类回归——此类缺陷 DOM/aria 断言均会漏过）。验证：E2E 42/42、test:visual 3/3、vitest 342/342、复用率 81.3%。

- 批次 12c（Button 清零：82 文件，antd 46 处 + 原生 186 处）：29 个文件的 46 处 antd `Button→UIButton`（home/zoom-controls/ErrorBoundary/RouteErrorPage/app-top-nav/settings-popover×4/agent-skills-view/canvas-toolbar/nova 面板/散页等；映射：text→ghost、无 type→soft、primary→primary、dashed→outline、link→ghost+text-primary、danger→destructive 或 ghost+text-destructive、shape circle→size icon+rounded-full、small/large→sm/lg、icon→leadingIcon、iconPlacement end→trailingIcon、htmlType submit→type submit），**原生 `<button>` chrome 全量收敛**（canvas-side-panel 16、PSDLayerTree 13、SVGEditor 10、canvas-node 10、TimelineToolbar 9、ClipPropertiesPanel 8、Timeline 6、cmdhub 19、ExportPanel/JianyingDraftPreview 9、settings-panel pill/卡片 7、页面杂项等）。逐条尺寸/显示中和：图标方块 `size-N p-0`、块级/卡片 `h-auto`+`block`（防 inline-flex 塌陷多子元素）、左对齐菜单项 `justify-start`、多行文案 `whitespace-normal`（防基类 nowrap 破坏 line-clamp）、tab `rounded-none`、拖拽手柄与遮罩等结构件 `h-full p-0 rounded-none`、`Space.Compact` 尾部按钮 `rounded-l-none` 保拼接。另清理 settings-popover 调用方 `buttonClassName` 的失效 `!` 前缀串、pages/image 随 antd DOM 失效的 `[&_.ant-btn-icon]` 选择器（改 `<span>` + truncate）。**按钮 52%→100%，整体 51%→80.6%（达成 §3.2 的 80% 目标）**。CI 地板 48→80（按 §3.2 计划，整体 ≥80% 后把 `--min` 设为硬门禁）。验证：typecheck/301单测/lint 0err(495w=基线)/build/E2E 35/35（CI 子集）全绿；`nova-homepage.spec.ts` 7 例为存量失败（在未改动的 HEAD 上同样失败，不在 CI 子集内）。已知轻微偏差（如实记录）：无 `size-*` 类的裸 `<svg>` 图标被基类归一为 16px；ghost 统一带入 focus-visible ring 与 `active:translate-y-px`；`disabled:pointer-events-none` 使原 `disabled:cursor-not-allowed` 失效。格式说明：本批 82 个文件里 44 个在 HEAD 即非 prettier 合规（存量债，prettier 归一约 1.09 万行），为避免把无关重排混进重构 diff，仅对本批新产生不合规的 4 个文件跑了 prettier，其余留待独立 style 批次。

- 批次 12b（散页 Button 清扫 28 处）：MagicCanvas/channel-editor-drawer/agent-chat-message/canvas-project-card/split-dialog/mask-edit-dialog/scene-workbench 的 antd Button→UIButton（Tooltip 内按钮借 ref 转发安全迁移；danger text→ghost+text-destructive，失效 `!h-8` 类语义化）。按钮 45.5%→52%，整体 47.1%→51%。验证：typecheck/301单测/lint/build/E2E 38/38 全绿。CI 地板 46→48（docs 其余行下次线程继续校准）。

- 批次 1：`canvas-compliance-modal`、`prompt-library`、`prompt-detail-dialog`、`prompt-select-dialog`、`version-release-modal`、`membership-onboarding`（2 处）、`ai-provider-chat` —— 8 处 `Modal→Dialog`，并顺带迁移同文件的 Button/Input/Select/TextArea/Tag。
- 批次 2：`hit-fission`、`video-generator`、`batch-hero-image`、`ecommerce-full-flow`、`script-runner`、`scenario-studio` —— 6 处 `Modal→Dialog` + antd `Select/Input/TextArea/Button/Tag` 全量转库组件（Radix Select 为子树结构，一个下拉 = `Select/SelectTrigger/SelectContent/SelectItem×N` 多个标签实例，切换后实例计数被天然放大、总数分母也随之增长；口径偏乐观但均为真实采纳，后续批次可考虑按控件实例归一化）。
- 批次 3（画布节点弹窗）：`canvas-delete-projects-dialog`、`canvas-node-angle-dialog`、`canvas-node-upscale-dialog`、`canvas-node-crop-dialog`、`canvas-node-split-dialog`、`canvas-node-mask-edit-dialog`、`canvas-zoom-controls`（快捷键弹窗） —— 7 处 `Modal→Dialog`，独立 `Button→UIButton`，antd `Slider→UISlider`（新增库组件）、`Input.TextArea→UITextarea`；Tooltip 包裹的图标按钮暂保留 antd（rc-trigger 依赖子元素 ref，复杂控件按使用规则允许后手）。新增稳定 E2E「画布内快捷键弹窗开关」（稳定子集 33→34）。

- 批次 4（配置/选择器族）：`model-script-editor`、`asset-picker-modal`、`model-select-modal`、`canvas-node-hover-toolbar`（节点信息弹窗） —— 4 处 `Modal→Dialog`；`Input→UIInput`（allowClear/onPressEnter 用 leadingIcon/onKeyDown 等价实现）、`Checkbox→UICheckbox+label`、独立 `Button→UIButton`；globals.css 中 `.canvas-node-info-modal` 的 antd 内部选择器样式随迁移删除。

- 批次 5（复合弹窗专项）：`canvas-plugin-manager-modal`（Button→UIButton×11、Switch→UISwitch×2、Input→UIInput×3、TextArea→UITextarea、警告块→UICallout、Modal→Dialog；保留 Popconfirm 子 Button、Checkbox.Group、Tabs）、`canvas-image-toolbar-settings-modal`（Modal→Dialog、装饰性 Form 壳拆除、Checkbox.Group→UICheckbox 网格、Switch→UISwitch、Button→UIButton、Tag→UITag）。预览滚动条的定制 range input 保留（thumb 比例样式无 UISlider 等价物，如实计 legacy）。

- 批次 6（project.tsx 专项，画布主文件 3654 行）：6 处 `Modal→Dialog`（workflowRun 工作流结果 / superResolve / imageDetails 预览 / 清空画布确认 / 合规报告 / VideoEditor 容器）；`modal.confirm` 停止生成确认改为 `stopConfirmId` 状态驱动的共享 Dialog；页脚 3 处 antd `Button→UIButton`；合规报告 amber 硬编码色转 `--nova-warn` 令牌。
- 批次 7（全仓声明式 Modal 清零，14 文件）：`prompt-source-content-modal`、`agent-chat-message`、`scene-workbench`、`recipe-browser`、`canvas-node-prompt-panel`、`canvas-top-bar`、`agent-skills-view`(2)、`pages/video`、`pages/image`、`pages/assets`(2)、`CollabPanel`(2 壳)、`VideoEditor`、`app-config-modal`；`ErrorBoundary` 顺手移除死 `Modal` import。**声明式 `Modal` 复用率 100%（50/50）**：命令式 `Modal.confirm`（`CollabPanel`×3，非声明式、不在度量口径）按规则保留待后续；antd `Form` 内核（`agent-skills-view`、`app-config-modal`、`assets`）依规则 4 保留，仅外壳 Dialog 化。

- 批次 8A（Button 清扫第一轮：image/video 工作台）：`pages/image/index.tsx` 14 处、`pages/video/index.tsx` 19 处 `Button→UIButton`（default→soft、text→ghost、danger→destructive、size/block/loading 按原型矩阵映射；轮播导航圆钮用 `size="icon"+className` 覆盖）；image 页 3 处 Tooltip 包裹的结果按钮按既定口径保留 antd。按钮 16.9%→23.7%，整体 28.1%→32.3%。验证：typecheck/301单测/lint 0err/build/E2E 37/37。

- 批次 8B（Button 清扫第二轮）：`pages/canvas/index`（6 处，含空态 CTA）、`components/video/TimeSegmentPromptEditor`（7 处：模板 chips primary/soft、删除分段 ghost+text-destructive、reference 快捷插入 ghost、copy/download soft）。按钮 23.7%→26.4%，整体 32.3%→34%。验证：typecheck/301单测/lint/build/E2E 37/37。

- 批次 9A（Button 清扫第三轮）：`pages/assets` 8 处（卡片操作栏/抽屉按钮/选图按钮；Space.Compact 表单绑定对 1 处按口径保留 antd）、`config-prompt-sources` 6 处 Button + Switch→UISwitch + Tag→UITag。按钮 26.4%→29.3%，整体 34%→35.9%。验证：typecheck/301单测/lint/build/E2E 37/37。

- 批次 9B-1（Button 清扫第四轮）：`agent-skills-view` 3 处独立 Button→UIButton + Switch→UISwitch（Tooltip/Dropdown 包裹的 4 处与 Dropdown 本体留下一并迁移）、`app-config-modal` 8 处 Button→UIButton（图标-only 删除按钮补 aria-label）。按钮 29.3%→31.3%，整体 35.9%→37.3%。验证：typecheck/301单测/lint 0err/build/E2E 37/37。
- 批次 9B-2（Button 清扫第五轮 + ref 转发）：`UIButton` 显式转发 `ref`（React 19 ref-as-prop，使 rc-trigger 系 Tooltip/Upload/Popconfirm 内可安全使用库按钮）；`VideoEditor` 18 处 Button→UIButton；`CollabPanel` 14 处 Button→UIButton（触发 Modal.confirm 的按钮转换、confirm 行为保留）。按钮 31.3%→37.9%，整体 37.3%→41.3%。验证：typecheck/301单测/lint 0err/build/E2E 37/37。

- 批次 10（顶栏与下拉战场）：`canvas-top-bar` 16 处 antd Button→UIButton（ghost+canvasThemes 内联样式保留，`!` 前缀类修正为 twMerge 兼容写法）、1 处 Dropdown(menu 对象 API)→DropdownMenu(19 项+分隔线+destructive 删除当前项目+MenuLabel 快捷键)、4 处原生 button→UIButton ghost；`agent-skills-view` createMenu→DropdownMenu（conversation/canvas/manual 三项，删除 MenuProps 对象）。按钮 37.9%→42.3%，下拉 0%→50%，整体 41.3%→44.3%。剩余 dropdown 2 处在 `agent-chat-composer`（ConfirmationOption 选中态标签+Tooltip 嵌套，留下一批）。验证：typecheck/301单测/lint 0err/build/E2E 37/37。

- 批次 11（colors/dropdowns 清零）：`ShapeStylePanel` 色板逻辑收敛到 UIColorPicker（移除手写色块网格与原生取色 input，触发器 testid 为 fill/stroke-color-trigger）、`NovaTextNode` 字体颜色、`SVGEditor` 填充/描边转 UIColorPicker；`agent-chat-composer` 2 处 Dropdown→DropdownMenu（ConfirmationOption 标签保留，Tooltip 外层不动）。**下拉 50%→100%、颜色 0%→100%**。E2E：canvas-shapes/canvas-state 颜色步骤改为弹层交互（发现 popover 选中后不自动关，会遮挡相邻触发器——脚本显式用自身 trigger 关闭），新增「色板自定义 HEX」回归用例（稳定子集 37→38，38/38 全绿）。另修正提交遗漏：button.tsx 的 ref 显式转发此前未入库，随本批提交。整体 44.3%→45.2%。验证：typecheck/301单测/lint 0err/build/E2E 38/38。

- 批次 12a（agent 系 Button 清扫）：`agent-chat-composer`（发送/停止/上传图标钮→UIButton icon+rounded-full，清除失效的 `!h-10` 类）、`agent-history-view`（danger text→ghost+text-destructive）、`agent-log-view`（3 圆钮）、`agent-connect-view`（2 复制钮+连接开关）、`local-agent-panel`（面板头 3 钮）——共 13 处 antd Button→UIButton。按钮 42.4%→45.5%，整体 45.2%→47.1%。验证：typecheck/301单测/lint 0err/build/E2E 38/38/sandbox+script 2/2。agent-skills-view(3,Tooltip 内)与 agent-chat-message(5)留下一子批。

- 2026-12-10 评审修复（无新增复用计数）：P2 布局回归 3 处补 `p-0`（`asset-picker-modal` 卡片、`canvas-project-card` 标题、`canvas-top-bar` 菜单钮及同源侧栏钮），`UIButton` 的 `px-3.5` 不再内缩卡片内容；移除 `agent-skills-view` 未用 antd `Dropdown` 导入（回收 lint 配额）；停止生成确认 Dialog 补 `closeOnOverlayClick={false}` 对齐原 `modal.confirm` 语义；连线预览对「右→左」复用 legacy 曲率（拖拽松手线条不再跳变，含单测锁定）；组件库门面 `select/AiBadge/TaskStatus` 与 `canvas-side-panel` 完成 prettier/LF 归一。验证：typecheck/321单测/lint/build/E2E 通过。

**结论：应用侧组件复用率当前为 81.3%（批次 12c + 连线功能 + 智能编辑器 + 画布主页面集成后）。按钮/弹窗/下拉/颜色四类已 100% 清零（antd `Button` 与原生 `<button>` 共 232 处全部收敛进 `UIButton`）。剩余集中地：** forms 154 处未复用（画布手写原生 `input`/`select`/`textarea`，其中 file/hidden/range 等按口径本就合理保留，另含连线编辑条 2 个 antd `Select`）；命令式 `Modal.confirm`（CollabPanel×3，非声明式、不在度量口径）待改状态驱动；antd `Form`/`Input`/`Select`/`Segmented`/`Collapse`/`Popconfirm` 等复杂控件按规则 4 保留待后续批次；`globals.css` 中 `.canvas-composer-icon.ant-btn` 等 4 条选择器已随 Button 迁移成为死规则（`canvas-composer-icon`/`canvas-composer-tools` 在 TSX 中已无使用者），待随样式清理批次删除。该指标不是“组件不存在”，而是“存量页面尚未迁移”——forms 是当前唯一低于 50% 的分类，下一批从画布原生 input 收敛起。

### 3.2 迁移到 ≥80% 的计划（已达成，保留为后续批次路线）

1. 已在 CI 加入 `UI Reuse Report` job（`node scripts/measure-ui-reuse.mjs --min=80`，随批次推进上调），作为**只增不减的棘轮**：任何删除/绕开复用导致低于地板的 PR 会被拦下。
2. 按风险从低到高迁移：① 错误/空状态等无像素验收的独立页；② 弹窗 `Modal→Dialog`；③ 表单 `Input/Switch/Checkbox→UI*`；④ 高频 `Button→UIButton`（保留 loading/danger/size 映射）；⑤ 属性/样式面板（`ShapeStylePanel` 等重复色板逻辑收敛到 `UIColorPicker`）。**①②④⑤与原生 button chrome 收敛已在批次 1–12c 完成（按钮 100%），剩余主战场是 ③ 的画布原生 input/select。**
3. 每迁完一批，上调 `--min` 与本文基线。**批次 12c 已把整体推过 80% 并把地板设为 80 作为硬门禁**（后续每批只增不减地继续上调）；forms 清零后按钮+表单即可逼近 90%+。

## 4. 视觉 1:1 校验

- 参照物：原型 v12.99.0 归档于 `docs/prototype/`（`components.html` + 令牌摘录 + 其引用的 `assets/*.css`，**仓库内可直接 `file://` 渲染出有样式基线**）。
- 采纳状态（ADR 017）：app 语义令牌已映射到原型 v12.99.0——`styles/prototype-tokens.css`（`--nova-*` 双主题）+ globals/tokens/AntD 三处桥接；app 默认主题 dark 与原型一致。组件层已对齐按钮矩阵（7 态 × soft/ok/warn/danger × xs–xl/block）、输入 success、tag/kbd/callout/progress/skeleton。
- 机制：`pnpm test:visual`（`playwright.visual.config.ts`，用例 `e2e/visual/component-library.spec.ts`，含 `components-feedback` 分区）；默认功能 E2E 通过 `testIgnore: ['**/visual/**']` 排除，互不影响。
- 步骤：① `pnpm test:visual:update` 生成当前实现基线（防自身回退）；② 同视口渲染 `docs/prototype/components.html` 作为 1:1 对照基线；③ `pnpm test:visual`（严格模式 `maxDiffPixelRatio:0`）。
- **剩余 1:1 差距（明说）**：令牌层已对齐；像素级仍有来源——`globals.css` utilities 历史硬编码 stone 色、各页面局部写死色值、存量 AntD 复杂控件（Form/Input/Select/Segmented 等）未迁移（整体复用率 80.5%，按钮/弹窗/下拉/颜色已 100%，剩余集中在 forms 的画布原生控件）。这些按迁移批次收敛，每批跑 `test:visual` 防回退。

## 5. 已验证部分（本轮通过）

| 项 | 方式 | 结果 |
| --- | --- | --- |
| 六大类 + 反馈组件存在且可用（含按钮矩阵/soft·ok·warn·block/input success/tag/callout/progress/skeleton/UISlider） | 单测 `ui-components.test.tsx` | 13/13 |
| 展示页真实交互（含表单校验/弹窗计数/下拉选择/颜色/属性面板/反馈区可见） | `e2e/component-library.spec.ts` | 1/1 |
| 令牌采纳与弹窗/下拉/色板迁移未破坏已验收行为（画布/选择/状态/高级交互 + 画布内 Dialog 冒烟 + 色板弹层回归） | 稳定 E2E 子集 | 38/38（批次 12c 复验：CI 子集 35 + 导航壳 3 全绿；`nova-homepage` 7 例为存量失败，在 HEAD 上同样失败） |
| 智能编辑器（文本/图片基础编辑 + AI 入口预留） | 单测 `src/lib/editor/editor-state.test.ts`、`src/pages/editor/index.test.tsx` + `e2e/smart-editor.spec.ts` | 10/10 单测 + 2/2 E2E（已纳入 CI `Canvas E2E`） |
| 指挥中心（画布列表 / 最近项目 / 数据统计卡片 + 项目增删改查） | 单测 `src/lib/command-center/stats.test.ts`、`src/pages/command-center/index.test.tsx` + `e2e/command-center.spec.ts` | 13/13 单测 + 1/1 E2E（已纳入 CI `Canvas E2E`） |
| 复用率可度量、可回归拦截 | `measure-ui-reuse.mjs` + CI 棘轮 | 生效（81.5%，地板 80；按钮/弹窗/下拉/颜色 100%） |
| 类型 / 静态检查 / 构建 | `typecheck` / `lint:ci` / `build` | 通过 |

