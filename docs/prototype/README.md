# 高保真原型参考（vendored prototype）

本目录归档了 **Nova Canvas 高保真 UI 原型 v12.99.0**，是组件库"视觉 1:1"验收的权威参照。当前状态：**已采纳**——app 语义令牌已映射到本原型（见 `web/src/styles/prototype-tokens.css`、ADR 017），app 默认主题与原型一致为 dark-first。

- 来源：`E:\共享文档\九地文件夹\九地营销Marketing\AI电商\拍摄项目\Nova_Canvas_v12.99.0_src.zip`（2026-12-29 归档；历史版本 zip 仍留在共享目录）
- 历史版本：v11.1.0（2026-12-08 曾归档）→ v12.0.2（2026-12-08 重新归档，采纳基线）→ v12.94.0（2026-12-26 重新归档）→ **v12.99.0（2026-12-29 重新归档，当前基线）**
- 版本结论：**v12.94.0 → v12.99.0 设计系统令牌与运行时样式零变化**——`assets/design-system.css`、`v9.61-styles.min.css`、`icons.svg`、`nova-global-baseline.css` 与 v12.94.0 **逐字节一致**；`components.html` 的 8 个演示章节**逐字节不变**，全页 diff 仅版本字符串刷新（`?v=12.99.0` 资源版本、og:title、页脚 ver-pill）。唯一实体样式变化是 `nova-responsive-hardening.css` **新增 §41**：窄档（≤1024px）紧凑工具条控件命中区下限（`.topbar-tools>button`、`.ps-top-btn`、`.dr-top-btn`、`.tl-controls .btn`、`.mob-viewer-switch>button`、`.cut-ai-bar .ai-chip`、`.nc-collab-invite`、`.co-toggle-btn` 仅补 `min-width/min-height:24px`，不改配色/圆角/字号/内边距）——WCAG 2.5.8 Target Size 由"仅高两档达标"补齐为"全部支持断点达标"（480/768/1024 三档非默认目标清零，产品态 8 档全量 904/904 通过）。期间 CHANGELOG 载体与 v12.94.0 相同（`CHANGELOG_v12.x.md` 止于 v12.43.0，此后按版本落地报告延续）。

- 归档日期：2026-12-29

## 文件

| 文件 | 说明 |
| --- | --- |
| `components.html` | 原型"组件库"页原件（56.8 KB，逐字节拷贝，v12.99.0）。8 个演示章节与 v12.94.0 逐字节一致，仅版本字符串刷新。 |
| `design-tokens.css` | 从原型 `assets/design-system.css` 抽取的 `:root` 与 `html[data-theme]` 权威令牌块（17 段）。参考用，**不接入运行时**。v12.99.0 复核：与 v12.94.0（进而 v12.0.2）逐值一致。 |
| `assets/v9.61-styles.min.css` | 原型 `components.html` 直接引用的运行时样式（自包含：含全部令牌与 `.btn/.input/.tag` 等组件类）。与 v12.94.0 逐字节一致。 |
| `assets/nova-global-baseline.css` | 页面引用的全局基线样式（v12.94.0 起替代旧 `global-purge.css`）。与 v12.94.0 逐字节一致。 |
| `assets/nova-responsive-hardening.css` | 页面引用的响应式加固样式。v12.99.0 新增 §41 窄档命中区下限（唯一实体变化，+1.6KB）。 |
| `assets/icons.svg` | 图标 sprite（页面 preload 引用；缺失仅影响壳层图标，演示章节图标已内嵌）。与 v12.94.0 逐字节一致。 |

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

未采纳部分（迁移批次处理）：原型 `pro` 第三主题、`nova-global-baseline.css` 的行业情境主题（`--ia-accent` 七行业色，app 无行业域概念）、原型窄档命中区加固（§41 针对 HTML 原型自身的紧凑工具条，app 侧 UIButton 已按同一 24px 命中区口径实现）、globals.css utilities 中历史硬编码色（stone 系）、存量 AntD 页面控件（复用率迁移）。
