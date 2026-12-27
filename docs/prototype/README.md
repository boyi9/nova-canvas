# 高保真原型参考（vendored prototype）

本目录归档了 **Nova Canvas 高保真 UI 原型 v12.94.0**，是组件库"视觉 1:1"验收的权威参照。当前状态：**已采纳**——app 语义令牌已映射到本原型（见 `web/src/styles/prototype-tokens.css`、ADR 017），app 默认主题与原型一致为 dark-first。

- 来源：`E:\共享文档\九地文件夹\九地营销Marketing\AI电商\拍摄项目\Nova_Canvas_v12.94.0_src.zip`（2026-12-26 归档；`Nova_Canvas_v12.0.2.zip` 仍留在共享目录作历史版本）
- 画布主页原型：`p2_canvas.html` 取自 `Nova_Canvas_v12.24.0_src.zip`（含 p2_canvas 的最新交付包；v12.43.0 起页面从源码包移除）。其画布三栏布局（左图层/中画布+垂直工具条+迷你地图/右属性检查器）与 v11.3.4→v12.24 结构一致，是「画布主页面整合」的权威参照。
- 历史版本：v11.1.0（2026-12-08 曾归档）→ v12.0.2（2026-12-08 重新归档，采纳基线）→ **v12.94.0（2026-12-26 重新归档，当前基线）**
- 版本结论：**v12.0.2 → v12.94.0 设计系统令牌零变化**——`:root` / `html[data-theme=light]` / `html[data-theme=pro]` 三个权威块、高对比度 `@media (prefers-contrast)` 块、响应式断点覆盖逐值核对一致；`assets/icons.svg` 逐字节一致。design-system.css 体积变化（约 465KB→290KB）是页面专属 CSS 拆分去重（p28/p29/p44/p56 拆出 inline/overlay 文件），非令牌改动。`components.html` 的 8 个演示章节（颜色令牌/按钮 7 态/表单 6 态/标签·KBD/反馈/动效/间距·圆角·字号/可访问性）**内容逐字节不变**，变化全部在页面外壳：

| 变化点 | v12.0.2 | v12.94.0 |
| --- | --- | --- |
| 标题/H1 | `Nova v11.3.4` / `Nova Canvas 组件库（v2.0）` | `组件展示` |
| 头部脚本 | 无 | 注入 `nova-api-base/emergency/dock/back-guard/action-feedback/dom-hygiene/nav-manifest/identity/breadcrumb` 等 9 个壳层脚本 |
| 补充 CSS | `global-purge.css` | `nova-global-baseline.css` + `nova-responsive-hardening.css` |
| 内联图标 sprite | 全量内嵌 | 精简（页面体仅用 8 个 symbol；全量 sprite 仍在 `assets/icons.svg`） |
| 页脚 | ver-pill `v11.3.4` + 独立 statusbar | ver-pill `v12.94.0`、状态栏块移除、KPI 文本去空格（`¥ 2.30`→`¥2.30`，对齐 v12.77 口径） |
| CHANGELOG 载体 | 逐版本 `CHANGELOG_v12.x.md` | `CHANGELOG_v12.x.md` 止于 v12.43.0，此后以按版本落地报告（`NovaCanvas_三阶段整改落地报告_v12.xx.0.md` 等）延续 |

- 归档日期：2026-12-26

## 文件

| 文件 | 说明 |
| --- | --- |
| `components.html` | 原型"组件库"页原件（56.8 KB，逐字节拷贝，v12.94.0）。8 个演示章节内容与 v12.0.2 逐字节一致，外壳变化见上表。 |
| `p2_canvas.html` | 原型"无限画布"主页原件（107 KB，逐字节拷贝，v12.24.0 包内版本）：顶栏+左图层栏+垂直工具条(tool-bar-v)+画布标尺+右属性检查器(inspector)+迷你地图(minimap)。app 侧集成见 `web/src/components/canvas/canvas-tool-rail.tsx`、`canvas-property-panel.tsx`、`canvas-mini-map.tsx`。 |
| `design-tokens.css` | 从原型 `assets/design-system.css` 抽取的 `:root` 与 `html[data-theme]` 权威令牌块（17 段）。参考用，**不接入运行时**。v12.94.0 复核：与 v12.0.2 逐值一致。 |
| `assets/v9.61-styles.min.css` | 原型 `components.html` 直接引用的运行时样式（自包含：含全部令牌与 `.btn/.input/.tag` 等组件类）。v12.94.0 版本：错误态 focus 光晕拆分、`:focus-visible` 双色环、toast 定位调整、行业情境主题（`--ia-accent`）等增量。 |
| `assets/nova-global-baseline.css` | v12.94.0 页面引用的全局基线样式（替代 v12.0.2 的 `global-purge.css`）。 |
| `assets/nova-responsive-hardening.css` | v12.94.0 页面引用的响应式加固样式。 |
| `assets/icons.svg` | 图标 sprite（页面 preload 引用；缺失仅影响壳层图标，演示章节图标已内嵌）。 |

有了 `assets/` 三个 CSS，本目录 `components.html` 可直接以 `file://` 打开渲染出**有样式**的原型页（主题初始化脚本默认 dark），因此可以充当 1:1 基线的渲染源。页面还引用若干 `assets/*.js`（壳层注入、主题切换、菜单注入等）与 `manifest.webmanifest`，未归档——不影响静态渲染基线。

## 关键令牌（原型 dark 主题）

```css
--bg-base:#0A0C11; --bg-panel:#121620; --bg-panel-2:#171C27; --bg-panel-3:#1E2533; --bg-elev:#232B3A;
--text-1:#EEF2FA; --text-2:#B4BDD1; --text-3:#7E8AA3;
--accent:#5B9BFF; /* 主按钮底色 */ --ok:#4ADE80; --warn:#FBBF24; --danger:#FF6B6B; --info:#5CC9E6; --purple:#B084FF;
--primary:#6C5CE7;           /* 品牌紫标识；light:#6938EF（light accent:#2E6FD6）；pro:#4C9AFF */
--s1:4 .. --s9:56; --r1:4 --r2:6 --r3:10 --r4:14; --f1:.6875rem .. --f8:1.875rem;
--z-nav:30 --z-popover:50 --z-drawer:70 --z-modal:90 --z-toast:110;
```

按钮矩阵：`.btn` × `{primary|ghost|soft|danger|warn|ok}` × `{xs22|sm26|默认32|lg44|xl52|block}`，7 态。注意：`.btn-primary` 基规则底色为 accent（蓝），但 `v9.61-styles.min.css` **后段覆盖** `.btn-primary,.nova-btn.primary{background:var(--primary,#6C5CE7)}`——真实渲染主按钮是**品牌紫**（dark `#6C5CE7` / light `#6938EF`），hover 用 `brightness(1.1)` + 紫光晕；accent 蓝用于焦点环/链接/高亮。输入 6 态含 success。

## 采纳方式（app 侧映射）

| 原型令牌 | app 落点 |
| --- | --- |
| 全套颜色/圆角/间距/字号/动效 | `web/src/styles/prototype-tokens.css`（`--nova-*` 前缀，`:root`←原型 light、`.dark`←原型 dark，避免与 shadcn 同名变量冲突） |
| shadcn 语义变量（`--background/--primary/--ring` 等） | `web/src/styles/globals.css` 单次映射到 `--nova-*`，主题切换由变量间接层完成 |
| `--color-brand-*`/语义色/AI 色 | `web/src/styles/tokens.css` 重指到 `--nova-*` |
| AntD ConfigProvider | `web/src/lib/app-theme.ts` 按主题写入原型 accent/语义色，`borderRadius:6`（--r2） |
| 按钮矩阵 / 输入 success / 标签·KBD·Callout·进度·骨架 | `web/src/components/ui/button.tsx`、`form.tsx`、`feedback.tsx` |

未采纳部分（迁移批次处理）：原型 `pro` 第三主题、`nova-global-baseline.css` 的行业情境主题（`--ia-accent` 七行业色，app 无行业域概念）、globals.css utilities 中历史硬编码色（stone 系）、存量 AntD 页面控件（复用率迁移）。
