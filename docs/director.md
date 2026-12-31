# AI 导演台（导演台基础页面）

> 对齐原型 v12.99.0 `director.html`（v12.94.0 的 `p3_director.html` 在 v12.99.0 基线中重命名为 `director.html`，页面标题「编导台」）。本期交付 **导演台基础页面**：第 1 步「脚本创作」工作区 + 五步主流程工作流基础。

- 路由：`/director`（`ROUTES.director`），懒加载 + `NovaWorkbenchErrorBoundary` 兜底
- 页面：`web/src/pages/director/index.tsx`
- 数据结构与纯函数：`web/src/lib/director/workflow.ts`
- 导航入口：`web/src/constant/navigation-tools.ts`（「创作」分组，排在指挥中心之后、智能编辑器之前；i18n key `navigation.director` =「AI 导演台」；首项仍为画布，首页 primaryTool 不变）

## 能力范围（本期）

### 左侧：爆款分析

- 标题「爆款分析」+「对标 · TOP1」标签；9:16 对标视频预览（SPF50+ 产品卡与口号、右侧点赞/评论/收藏/分享数据、完播率 48.2%、「3 天前」）。
- 预览控制：播放/暂停切换（`aria-pressed`）、上一个/下一个镜头，与中间分镜表的行选中状态双向联动（选中后在预览左上显示当前镜头，如「03 · 验证」）。
- 数据指标条：点赞 12.8w / 评论 8742 / 完播率 48.2%。
- 结构拆解 · 27s：
  - 骨架（秒）：六段按分镜时长等比渲染（痛点 3s → 登场 4.5s → 验证 4.5s → 对比 6s → 促销 6s → 钩子 3s），与分镜表 / 合计色条同色同比例；
  - 节奏曲线：12 根柱、4 个高峰（阈值 65）；
  - 文案段占比：钩子 11% / 卖点 33% / 证据 30% / CTA 26%（合计 100%）；
  - BGM 标签：#夏日清爽、120 BPM、情绪：轻松愉悦、商用可。

### 中间：脚本创作工作台

- 顶部操作条：项目标题「爆款复刻 · 防晒霜抖音 27s」、步骤「第 1 步 / 共 5 步 · 脚本创作」、徽标「分镜 6/6」「总时长 27s」「合规 4/4 通过」。
- 「AI 重写脚本」：对齐原型 v12.82+ 演示态——点击后按钮禁用并显示「已按拆解骨架重写（演示态）」，不发起真实 AI 请求。
- 「进入前期筹备 →」：顶部与底部「下一步」横幅两个入口均打开 **工作流基础弹窗**（见下）。
- 视图切换：`分镜脚本` / `口播文案`（`tablist` / `tab` / `tabpanel` 语义与 `aria-selected` / `hidden` 切换）。
- 分镜脚本：六镜表格（镜号/段落、时长、景别·运镜、画面描述、口播台词、音效/BGM），行支持鼠标点击与键盘 Enter/Space 选中/取消（`aria-selected`、`data-selected`），底部「合计 6 镜 · 27.0s」+ 与左栏骨架同色同比例的色条。
- 口播文案：按六镜顺序连读，带「01 痛点 · 3s」段落标签与「情绪：...」演绎提示。

### 工作流基础（五步主流程）

- 步骤：`脚本创作 → 前期筹备 → 拍摄 → 剪辑配音 → 发布投流`（`DIRECTOR_WORKFLOW_STEPS`）。
- 当前步骤固定为第 1 步 `script`（`DIRECTOR_CURRENT_STEP_ID`）；底部横幅展示五步流程并高亮当前步骤，其余为待开放。
- 点击「进入前期筹备」打开 `Dialog` 工作流基础弹窗：
  - 展示五步列表、每步职责摘要与状态标签（当前步骤 / 待开放）；
  - 展示「脚本体检 4/4」四项合规检查（前 3 秒钩子、总时长 15–30s、分镜 4–8 个、段落结构完整）；
  - 明确提示下一步「前期筹备」页面将在后续版本开放，当前仅保留工作流入口与数据结构，不创建空壳路由、不发起网络请求。
- 后续接入真实页面时：在 `DIRECTOR_WORKFLOW_STEPS` / `ROUTES` 扩展对应步骤页，并将弹窗入口替换为导航即可。

### 底部状态栏

系统正常 · 模型档位：性价比档 · 本次预估成本 ¥1.24（含 6 分镜）· SLA ≥99.5% · 分镜 6/6 · 27s · 合规 4/4 通过 · 已连接 · AI内容已标识；窄屏横向滚动，不挤压主内容。

## 数据口径与纯函数（`src/lib/director/workflow.ts`）

| 导出 | 说明 |
| --- | --- |
| `DIRECTOR_DEMO_SHOTS` | 六镜演示数据：`id / index / tone / duration / isHook`（总时长 27s） |
| `DIRECTOR_TONE_COLORS` | 六段配色（骨架、分镜圆点、色条、文案占比共用） |
| `DIRECTOR_COPY_RATIO` / `totalCopyRatioPercent()` | 文案段占比与总和校验（100%） |
| `DIRECTOR_RHYTHM_BARS` / `isRhythmPeak()` / `countRhythmPeaks()` | 节奏曲线高度、高峰判定（≥65）与计数（4） |
| `DIRECTOR_BENCHMARK` | 对标指标、BPM、预估成本、SLA 演示数据 |
| `summarizeStoryboard()` / `formatStoryboardDuration()` / `formatVoiceoverDuration()` | 分镜数与总时长汇总；`27s` / `27.0s` / `4.5s` 等格式化 |
| `evaluateDirectorCompliance()` | 四项脚本体检（钩子 / 时长 / 分镜数 / 结构），返回 `passed / total / checks` |
| `DIRECTOR_WORKFLOW_STEPS` / `DIRECTOR_CURRENT_STEP_ID` | 五步工作流定义与当前步骤 |
| `getWorkflowProgress()` / `getNextWorkflowStep()` / `getWorkflowStepStatus()` | 步骤进度、下一步、步骤状态（completed / current / upcoming） |
| `cycleIndex()` | 预览上一个/下一个镜头的循环索引 |

## 与原型 / 设计系统的关系

- 视觉与信息层级对齐 `docs/prototype/` v12.99.0 基线（令牌见 `web/src/styles/prototype-tokens.css`，ADR 017），不引入原型页内嵌的旧版独立顶栏/侧栏（由 app 的 `UserLayout` 统一承载）。
- 全部控件复用 `@/components/ui`：`UIButton` / `Dialog` / `UITag` / `UICallout`，无新增 AntD 直连；新增 1 个 Dialog、9 个 UIButton。
- 响应式：宽屏为 320px 爆款分析 + 剩余宽度工作台的两栏布局；窄屏（<1024px）上下堆叠整页滚动，分镜表横向滚动；状态栏横向滚动。明暗主题由语义令牌自动切换。

## 验收对账

| 验收标准 | 实现与验证 |
| --- | --- |
| 导演台基础页面可访问 | 侧边栏「AI 导演台」/ 直接访问 `/director` 打开；顶栏显示「AI 导演台」、侧边栏高亮；页面含爆款分析、分镜/口播双视图、下一步横幅与状态栏（E2E 验证侧边栏入口 + 页面内容） |
| 分镜脚本 / 口播切换与选中核对 | 双视图 tab 切换；六镜表行点击 / 键盘 Enter/Space 选中/取消；预览上一个/下一个与行选中双向联动；合计 6 镜 · 27.0s（单测 + E2E） |
| 工作流基础可用 | 五步流程条、当前步骤高亮、工作流弹窗展示五步职责 / 状态与脚本体检 4/4、下一步占位提示；`getWorkflowProgress` 等纯函数单测覆盖 |
| AI 重写脚本入口对齐原型 | 点击后进入禁用演示态并显示「已按拆解骨架重写（演示态）」，无网络请求（单测 + E2E） |

## 验证

| 项 | 方式 | 结果 |
| --- | --- | --- |
| 工作流数据与纯函数（汇总/格式化/体检/占比/节奏/步骤状态/循环索引） | `src/lib/director/workflow.test.ts` | 6/6 通过 |
| 页面组件交互（侧栏/表格/合计/状态栏、tab 切换、行选中与键盘、预览联动、AI 重写、工作流弹窗） | `src/pages/director/index.test.tsx` | 4/4 通过 |
| 路由与导航 | `src/router/routes.test.ts`、`src/constant/navigation-tools.test.ts` | 通过 |
| 真实浏览器（侧边栏导航 + 内容、视图切换/选中/预览/AI 重写/工作流弹窗） | `e2e/director.spec.ts`（已纳入 CI `Canvas E2E` 子集） | 2/2 通过 |

验证命令（`web/` 下）：`pnpm typecheck`、`pnpm test`、`pnpm lint:ci`、`pnpm build`、`pnpm exec playwright test e2e/director.spec.ts`。
