# 高保真原型参考（vendored prototype）

本目录是从共享目录归档进仓库的 **Nova Canvas 高保真 UI 原型**参考件，用于组件库“视觉 1:1”对照的权威依据。此前组件库验收报告标注“仓库内未发现 components.html”，该阻塞点现已通过把原型纳入版本控制解除。

- 来源：`E:\共享文档\九地文件夹\九地营销Marketing\AI电商\拍摄项目\Nova Canvas 高保真UI原型与开发说明_v11.1.0\`
- 原型版本：v11.1.0（页面标题 `组件库 · Nova v11.1.0`）
- 归档日期：2026-12-08

## 文件

| 文件 | 说明 |
| --- | --- |
| `components.html` | 原型“组件库”页原件（73 KB，逐字节拷贝）。含 8 个章节：颜色令牌、按钮(7态)、表单控件(6态)、标签/徽章/KBD、反馈(Toast/Modal/Callout/进度/骨架)、动效参数、间距/圆角/字号、可访问性清单。 |
| `design-tokens.css` | 从原型 `assets/design-system.css` 抽取的 `:root` 与 `html[data-theme]` 权威令牌块（17 段）。参考用，**不接入运行时**。 |

## 关键令牌（原型 dark 主题）

```css
--bg-base:#0A0C11; --bg-panel:#121620; --bg-panel-2:#171C27;
--text-1:#EEF2FA; --text-2:#B4BDD1; --text-3:#8A96AE;
--accent:#5B9BFF; --ok:#4ADE80; --warn:#FBBF24; --danger:#FF6B6B; --info:#5CC9E6; --purple:#B084FF;
--primary:#6C5CE7;           /* light: #2E6FD6; pro: #4C9AFF */
--s1:4 .. --s9:56; --r1:4 --r2:6 --r3:10 --r4:14; --f1:.6875rem .. --f8:1.875rem;
```

原型按钮矩阵：`.btn` + `{primary|ghost|soft|danger|warn|ok}` × `{xs|sm|默认|lg|xl|block}`，7 态（default/hover/active/focus/disabled/loading/error），主按钮高度 32/26/44/52、圆角 6/10。

## 与当前实现的已知偏差（“1:1” 需先做的决策）

原型是 **dark-first + 蓝/紫 accent** 的独立静态设计系统；现有 app 是 **light + AntD + Tailwind(oklch)**。直接逐像素 diff 会因下列系统性差异而不一致，需产品/设计确认后再统一（不宜在未看渲染基线的情况下盲改已验收页面）：

| 维度 | 原型 v11.1.0 | 当前 app 令牌 |
| --- | --- | --- |
| 默认主题 | dark（`#0A0C11`） | light（`oklch(1 0 0)`） |
| 主色 | `--primary #6C5CE7` / accent `#5B9BFF` | `--primary oklch(0.205)`（近黑中性） |
| 文本 | `#EEF2FA/#B4BDD1` | `oklch(0.145 …)` 中性 |
| 圆角/字号 | 8pt 栅格 + rem | Tailwind `--radius` |

对齐方案与状态见 `docs/component-library.md` 的“视觉 1:1”与“复用率”两节。

## 使用注意（基线渲染）

`components.html` 引用的是原型目录下的 `assets/v9.61-styles.min.css` 等资源，本仓库只归档了 HTML 与令牌摘录、**未**归档这些运行时资源。因此直接以 `file://` 打开本目录 HTML 会得到**无样式**页面，不能拿它截图充当 1:1 基线。正确做法二选一：

1. 在完整原型目录（来源路径见上）渲染 `components.html` 后，把成品截图作为基线放入 `web/e2e/visual/__screenshots__/`；
2. 或把所需 `assets/*.css`（约 448 KB 的 `design-system.css` 等）一并归档后再本地渲染。

在未统一主题令牌之前，1:1 对齐应在**令牌层**核对（`design-tokens.css` 对照 `web/src/index.css` 的 `:root`），像素 diff 只用于防止自身回退。
