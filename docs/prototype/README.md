# 高保真原型参考（vendored prototype）

本目录归档了 **Nova Canvas 高保真 UI 原型 v12.0.2**，是组件库“视觉 1:1”验收的权威参照。当前状态：**已采纳**——app 语义令牌已映射到本原型（见 `web/src/styles/prototype-tokens.css`、ADR 017），app 默认主题与原型一致为 dark-first。

- 来源：`E:\共享文档\九地文件夹\九地营销Marketing\AI电商\拍摄项目\Nova_Canvas_v12.0.2.zip`（2026-11-28，解压约 4 MB）
- 上一版本：v11.1.0（目录 `Nova Canvas 高保真UI原型与开发说明_v11.1.0`，2026-12-08 曾归档）
- 版本结论：v12.0.0 对页面注入菜单脚本、v12.0.1/v12.0.2 修页面交互与导航；**设计系统仅 1 处令牌变化**：`--ui-t3: #9AA0AC → #8A8A8A`。组件页 8 个章节结构不变。
- 归档日期：2026-12-08

## 文件

| 文件 | 说明 |
| --- | --- |
| `components.html` | 原型“组件库”页原件（69 KB，逐字节拷贝，v12.0.2）。章节：颜色令牌、按钮(7态矩阵)、表单控件(6态)、标签/徽章/KBD、反馈(Toast/Modal/Callout/进度/骨架)、动效、间距/圆角/字号、可访问性。 |
| `design-tokens.css` | 从原型 `assets/design-system.css` 抽取的 `:root` 与 `html[data-theme]` 权威令牌块（17 段）。参考用，**不接入运行时**。 |
| `assets/v9.61-styles.min.css` | 原型 `components.html` 直接引用的运行时样式（自包含：含全部令牌与 `.btn/.input/.tag` 等组件类）。 |
| `assets/global-purge.css` | 同上，页面引用的补充样式。 |
| `assets/icons.svg` | 图标 sprite（页面 `use` 引用，缺失仅影响个别图标）。 |

有了 `assets/` 两个 CSS，本目录 `components.html` 可直接以 `file://` 打开渲染出**有样式**的原型页（主题初始化脚本默认 dark），因此可以充当 1:1 基线的渲染源。页面还引用若干 `assets/*.js`（主题切换、菜单注入等），未归档——不影响静态渲染基线。

## 关键令牌（原型 dark 主题）

```css
--bg-base:#0A0C11; --bg-panel:#121620; --bg-panel-2:#171C27; --bg-panel-3:#1E2533; --bg-elev:#232B3A;
--text-1:#EEF2FA; --text-2:#B4BDD1; --text-3:#8A96AE;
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

未采纳部分（迁移批次处理）：原型 `pro` 第三主题、globals.css utilities 中历史硬编码色（stone 系）、存量 AntD 页面控件（复用率迁移）。
