# ADR 016：通用组件库与组件展示页

- 状态：已采纳
- 日期：2026-12-08
- 相关代码：`web/src/components/ui/`、`web/src/pages/components/index.tsx`、`web/src/router/routes.ts`、`web/src/router.tsx`

## 背景

仓库最初没有随附 `components.html` 原型文件，但产品要求明确列出六类通用控件：按钮、表单、弹窗、下拉菜单、颜色选择器、属性面板。（2026-12-08 补充：原型 v11.1.0 已在共享目录定位，并把 `components.html` 原件与设计令牌摘录归档到 `docs/prototype/` 作为验收参照；见该目录 README。）此前项目内已有零散的 AntD/Radix/shadcn 用法：

- 按钮多为页面局部 class 或 AntD Button；
- 表单控件样式分散；
- 弹窗大量依赖 AntD Modal；
- 下拉菜单依赖页面局部实现；
- 颜色选择只在图元样式面板里手写；
- 属性面板没有统一壳与行布局。

继续在各页面复制这些实现，会导致主题、焦点、无障碍与测试口径不一致。

## 决策

### 1. 组件库放在 `web/src/components/ui`

| 模块                 | 能力                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| `button.tsx`         | primary / secondary / outline / ghost / destructive，sm/default/lg/icon，loading 与前后图标              |
| `form.tsx`           | Label、Input、Textarea、Switch、Checkbox、Field、Message；Field 自动关联 id、aria-invalid、aria-required |
| `dialog.tsx`         | Radix Dialog 壳、Header/Footer/Title/Description/Close，统一遮罩、动画和焦点                             |
| `dropdown-menu.tsx`  | Radix DropdownMenu、Trigger/Content/Item/Separator/Label，支持 destructive item                          |
| `color-picker.tsx`   | 预设色板、原生取色器、HEX 输入、无填充；支持 `none` 值与无效输入回退                                     |
| `property-panel.tsx` | Panel/Header/Body/Footer、Section、Row、Grid，承载颜色、输入、尺寸等配置                                 |
| `select.tsx`         | 沿用既有 shadcn/Radix Select，统一从 `components/ui` 导出                                                |

组件不绑定业务文案；需要文案的展示页通过 i18n 传入。

### 2. 样式与主题

- 使用现有 Tailwind design tokens：`background`、`foreground`、`primary`、`secondary`、`muted`、`destructive`、`popover` 等；
- 不新增第三方依赖；
- 明暗主题由 token 驱动，不在组件里写双主题分支；
- 弹窗、菜单、颜色选择器统一使用 Radix Portal，避免被局部容器 `overflow` 裁切。

### 3. 展示页 `/components`

- 路由：`ROUTES.components = "/components"`；
- 页面按六类控件分区：按钮、表单、弹窗、下拉菜单、颜色选择器、属性面板；
- 页面只做演示与验收，不进入侧边导航；
- 中英文文案在 i18n 中维护；
- 每个分区有稳定 `data-testid`，供 Playwright 验收。

## 影响

- `components/ui/index.ts` 统一导出，页面不直接引用具体文件；
- 新增 `ui-components.test.tsx`：按钮、表单关联与错误、弹窗、下拉菜单、颜色选择器、属性面板；
- 新增 `e2e/component-library.spec.ts`：展示页六类控件实际交互，并纳入 CI `Canvas E2E` 稳定子集；
- 后续业务组件优先使用该 UI 库；确需 AntD 的复杂组件（Table、Drawer 等）再局部引入，避免混用两套基础控件。
- 原型 v11.1.0 归档于 `docs/prototype/`，**仅作文档级参照**：其 `assets/design-system.css`（约 464 KB，dark-first 蓝/紫独立设计系统）不接入 app 运行时，以免回归已按 light/AntD 主题验收的页面；“视觉 1:1”若要求全局采用原型令牌，须作为单独决策分阶段落地（差异与门禁见 `docs/component-library.md` §3/§4 与 `docs/prototype/README.md`）。
