# ADR 017：全局采纳原型 v12.0.2 设计令牌（基线现随原型 v12.99.0）

- 状态：已采纳（用户指令：“按最新原型 v12.0.2 执行”）
- 日期：2026-12-08
- 相关代码：`web/src/styles/prototype-tokens.css`、`web/src/styles/globals.css`、`web/src/styles/tokens.css`、`web/src/lib/app-theme.ts`、`web/src/components/ui/`
- 相关文档：`docs/prototype/README.md`、`docs/component-library.md`、ADR 016

## 背景

里程碑"通用组件库封装"验收要求"视觉 1:1 匹配高保真原型"。原型 v11.1.0/v12.0.2 是 dark-first（`--bg-base #0A0C11`、主按钮渲染态为品牌紫 `--primary #6C5CE7`（min.css 后段覆盖，基规则写 accent 蓝）、8pt 栅格、r2=6px 控件圆角）的独立设计系统；此前 app 是 shadcn oklch 中性令牌 + AntD 黑白主色。ADR 016 曾把"是否全局采纳"留为决策点：盲改会回归已验收页面，不改则 1:1 无法签署。

v12.0.2 核查结论：v12 相对 v11.1.0 仅 `--ui-t3` 一处令牌变化，`components.html` 章节结构不变（CHANGELOG 亦载明 assets 除新增脚本外零改动），因此以 v12.0.2 为权威基线执行采纳。

## 决策

1. **以变量间接层采纳，不重写组件类名。** 新增 `prototype-tokens.css`：`--nova-*` 前缀（避免与 shadcn `--accent/--border/--input` 同名冲突），`:root` ← 原型 `html[data-theme=light]`，`.dark` ← 原型 `:root`(dark)。shadcn 语义变量在 `globals.css` 的 `:root` 一次性映射到 `--nova-*`——自定义属性按元素重解析，主题切换自动生效，无需 `.dark` 重复块。
2. **三套色板入口同步改映射**：Tailwind 语义变量（globals.css）、`tokens.css` 品牌/语义/AI 原色、AntD `getAntThemeConfig`（accent 主色、语义色、`borderRadius:6`）。
3. **app 默认主题保持 dark**，与原型 dark-first 一致；light 映射原型 light 主题。原型第三主题 `pro` 暂不引入（app 主题模型只有两态）。
4. **组件库补齐原型矩阵**（向后兼容的加法式扩展）：UIButton 增 `soft/ok/warn/danger` 变体与 `xs/xl` 尺寸、`block`，尺寸/圆角对齐 `.btn` 矩阵（h22/26/32/44/52，r2/r3）；UIInput/UITextarea 增 `success` 态；新增 `feedback.tsx`（UITag/UIKbd/UICallout/UIProgress/UISkeleton，对齐原型 §4/§5）。
5. **原型参考件按 v12.0.2 重新归档** `docs/prototype/`（components.html 原件 + 令牌摘录 + 其引用的两个 CSS，使归档可在仓库内直接渲染基线截图）。

## 影响

- **已验收页面外观有意变化**：主按钮从近黑中性变为原型品牌紫（dark `#6C5CE7` / light `#6938EF`，含 hover 亮度与光晕），焦点环/链接/高亮为原型 accent 蓝，背景/卡片/边框整体转为原型色板。行为类 E2E（33 条）不锁颜色，全量通过；此为用户指令下的预期变化，非回归。
- 残留 1:1 差距（后续批次收敛）：globals.css utilities 历史硬编码 stone 色、各页面局部写死色值、存量 AntD 控件迁移（复用率 1.8% → ≥80%）。
- 视觉 harness（`pnpm test:visual`）现可用归档原型渲染出有样式基线；应用基线待首轮 `--update-snapshots` 生成。
- CI 棘轮 `--min=1` 不受影响；令牌改动不改 import 结构，复用率度量维持 1.8%。

## 备选方案（未采纳）

- 仅在 `/components` 展示页局部引入原型 CSS：能过“组件 1:1”，但 app 其余页面仍不匹配，验收口径失真。
- 把 `design-system.css`（464 KB）整体接入运行时：与 Tailwind/AntD 选择器冲突面不可控，放弃；只迁移令牌值。

## 复核（2026-12-26）：采纳基线随原型更新至 v12.94.0

- 触发：共享目录原型已演进到 v12.94.0，`docs/prototype/` 重新归档（见该目录 README）。
- 核对结论：**v12.0.2 → v12.94.0 令牌零变化**——`assets/design-system.css` 的 `:root` / `html[data-theme=light]` / `html[data-theme=pro]` 权威块、高对比度 `@media (prefers-contrast)` 覆盖与响应式断点覆盖逐值一致，`icons.svg` 逐字节一致；`components.html` 8 个演示章节逐字节不变（变化集中在页面外壳：标题改「组件展示」、注入 9 个壳层脚本、`global-purge.css`→`nova-global-baseline.css`+`nova-responsive-hardening.css`、页脚 ver-pill v12.94.0/状态栏移除/KPI 文本去空格、内联图标 sprite 精简）。
- 决策影响：**无需改动任何令牌映射**——`prototype-tokens.css`/globals/tokens/AntD 三处桥接与组件矩阵继续有效；仅文档基线引用由 v12.0.2 更新为 v12.94.0，`pnpm test:visual` 基线按 v12.94.0 渲染源重生成。原型新增的行业情境主题（`--ia-accent` 七行业色）与 `pro` 主题一致，暂不纳入 app 主题模型。

## 复核（2026-12-29）：采纳基线随原型更新至 v12.99.0

- 触发：共享目录原型已演进到 v12.99.0，`docs/prototype/` 重新归档（见该目录 README）。
- 核对结论：**v12.94.0 → v12.99.0 令牌与运行时样式零变化**——`assets/design-system.css`、`v9.61-styles.min.css`、`icons.svg`、`nova-global-baseline.css` 逐字节一致；`components.html` 8 个演示章节逐字节不变，全页 diff 仅版本字符串刷新（资源 `?v=12.99.0`、og:title、页脚 ver-pill）。唯一实体样式变化是 `nova-responsive-hardening.css` 新增 §41：窄档（≤1024px）紧凑工具条控件命中区下限（仅补 `min-width/min-height:24px`），WCAG 2.5.8 由"仅高两档达标"补齐为"全部支持断点达标"。
- 决策影响：**无需改动任何令牌映射与组件实现**——app 侧 UIButton 命中区已按同一 24px 口径实现；仅文档基线引用由 v12.94.0 更新为 v12.99.0，`pnpm test:visual` 基线按 v12.99.0 渲染源复核重生成。原型 hardening §41 为 HTML 原型自身的紧凑工具条加固，不引入 app 运行时。
