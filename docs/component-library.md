# 通用组件库文档

> 对齐原型 `components.html` 的六大类控件：按钮、表单、弹窗、下拉菜单、颜色选择器、属性面板。
> 代码位置：`web/src/components/ui/`；展示页：`/components`。

## 1. 组件清单与 API

### 1.1 按钮 `UIButton`（`ui/button.tsx`）

| Prop | 类型 | 说明 |
| --- | --- | --- |
| `variant` | `primary \| secondary \| outline \| ghost \| destructive` | 视觉风格，默认 `primary` |
| `size` | `sm \| default \| lg \| icon` | 尺寸，默认 `default` |
| `loading` | `boolean` | 显示 spinner 并禁用 |
| `leadingIcon` / `trailingIcon` | `ReactNode` | 前后图标 |
| `...ButtonHTMLAttributes` | — | 原生按钮属性透传 |

导出 `buttonVariants` 供 `cva` 复用。

### 1.2 表单（`ui/form.tsx`）

| 组件 | 说明 |
| --- | --- |
| `UILabel` | Radix Label 封装 |
| `UIInput` | 支持 `leadingIcon` / `trailingIcon` / `invalid` |
| `UITextarea` | `invalid` 状态样式 |
| `UISwitch` | Radix Switch 封装 |
| `UICheckbox` | 统一 focus / accent 的原生 checkbox |
| `FormField` | 标签+必填星号+错误/提示，自动把 `id`/`aria-invalid`/`aria-required` 注入唯一子控件 |
| `FormMessage` | 提示文案 |

### 1.3 弹窗（`ui/dialog.tsx`）

`Dialog` / `DialogTrigger` / `DialogContent` / `DialogHeader` / `DialogTitle` / `DialogDescription` / `DialogFooter` / `DialogClose`，基于 Radix Dialog，Portal 渲染，统一遮罩与动画。

### 1.4 下拉菜单（`ui/dropdown-menu.tsx`）

`DropdownMenu` / `DropdownMenuTrigger` / `DropdownMenuContent` / `DropdownMenuItem`（含 `variant="destructive"`）/ `DropdownMenuLabel` / `DropdownMenuSeparator`。

### 1.5 颜色选择器 `UIColorPicker`（`ui/color-picker.tsx`）

预设色板 + 原生取色器 + HEX 输入，`variant="popover" | "inline"`，支持 `allowNone` 与非法输入回退。工具函数 `normalizeHexColor` / `DEFAULT_COLOR_PRESETS` 见 `ui/color-utils.ts`。

### 1.6 属性面板（`ui/property-panel.tsx`）

`PropertyPanel` / `PropertyPanelHeader` / `PropertyPanelBody` / `PropertyPanelFooter` / `PropertySection` / `PropertyRow` / `PropertyGrid`。

### 1.7 选择器 `Select`（`ui/select.tsx`）

既有 shadcn/Radix Select，统一从 `@/components/ui` 再导出。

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

### 3.1 当前基线（2026-12-08 实测）

| 分类 | 复用 | 未复用(antd/原生) | 总数 | 复用率 |
| --- | --- | --- | --- | --- |
| buttons | 0 | 473 | 473 | 0% |
| forms | 13 | 195 | 208 | 6.3% |
| modals | 0 | 49 | 49 | 0% |
| dropdowns | 0 | 4 | 4 | 0% |
| colors | 0 | 4 | 4 | 0% |
| property-panel（新增采纳） | 0 | — | — | 采纳计数 0 |
| **整体** | **13** | **725** | **738** | **1.8%** |

**结论：应用侧组件复用率当前为 1.8%，未达到 ≥80% 的目标。** 原因是既有应用早于本组件库、以 AntD 为主，库目前仅被展示页和少量既有 `Select` 使用。该指标不是“组件不存在”，而是“存量页面尚未迁移”。

### 3.2 迁移到 ≥80% 的计划

1. 已在 CI 加入 `UI Reuse Report` job（`node scripts/measure-ui-reuse.mjs --min=1`），作为**只增不减的棘轮**：任何删除/绕开复用导致低于地板的 PR 会被拦下。
2. 按风险从低到高迁移：① 错误/空状态等无像素验收的独立页；② 弹窗 `Modal→Dialog`；③ 表单 `Input/Switch/Checkbox→UI*`；④ 高频 `Button→UIButton`（保留 loading/danger/size 映射）；⑤ 属性/样式面板（`ShapeStylePanel` 等重复色板逻辑收敛到 `UIColorPicker`）。
3. 每迁完一批，上调 `--min` 与本文基线，直到整体 ≥80%，再把 `UI Reuse Report` 的 `--min` 设为 80 作为硬门禁。

## 4. 视觉 1:1 校验

- 参照物：高保真原型 v11.1.0 已归档入仓库 `docs/prototype/`（`components.html` 原件 + `design-tokens.css` 权威令牌摘录 + `README.md` 说明），来源见该目录 README。
- 机制：`pnpm test:visual`（`playwright.visual.config.ts`，用例 `e2e/visual/component-library.spec.ts`）；默认功能 E2E 通过 `testIgnore: ['**/visual/**']` 排除，互不影响。
- 步骤：① `pnpm test:visual:update` 生成当前实现基线；② 渲染原型基线——注意 `docs/prototype/components.html` 未随附其 CSS 资源，需按 `docs/prototype/README.md`“使用注意”在完整原型目录渲染（或补齐资源后渲染），成品截图放入 `__screenshots__`；③ `pnpm test:visual`（严格 1:1 时 `maxDiffPixelRatio:0`）得到像素 diff。
- **当前状态：参照物已具备，但尚不能签署 1:1 通过。** 原因不是缺文件，而是两套设计系统的系统性偏差：原型是 dark-first（`--bg-base #0A0C11`、accent `#5B9BFF`、primary `#6C5CE7`），现有 app 是 light + AntD + Tailwind(oklch)（`--primary oklch(0.205)` 近黑中性）。逐像素 diff 在“是否全局采用原型令牌”这一产品/设计决策落定前必然发散——把 app 整体改色会回归此前已按当前主题验收的画布/状态/选择页面，故未盲改。
- 差距明细（按钮 7 态/5 尺寸/soft·ok·warn、输入 success 态、tag/callout/progress/skeleton 等）见 `docs/prototype/README.md` 与 `design-tokens.css`。功能与结构层面的验证见下。

## 5. 已验证部分（本轮通过）

| 项 | 方式 | 结果 |
| --- | --- | --- |
| 六大类组件存在且可用 | 单测 `ui-components.test.tsx` | 7/7 |
| 展示页真实交互（含表单校验/弹窗计数/下拉选择/颜色/属性面板） | `e2e/component-library.spec.ts` | 1/1 |
| 复用率可度量、可回归拦截 | `measure-ui-reuse.mjs` + CI 棘轮 | 生效 |
| 类型 / 静态检查 / 构建 | `typecheck` / `lint:ci` / `build` | 通过 |
