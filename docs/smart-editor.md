# 智能编辑器（基础版）

> 对齐原型 `p4_editor.html`（v12.94.0 起重命名为 `pro-editing.html`）的编辑器形态，本期落地 **文本 / 图片基础编辑**，并 **预留 AI 编辑入口**（只保留入口与说明弹窗，不发起真实 AI 调用）。

- 路由：`/editor`（`ROUTES.editor`）
- 页面：`web/src/pages/editor/index.tsx`
- 纯函数与模型：`web/src/lib/editor/editor-state.ts`
- 主导航入口：`web/src/constant/navigation-tools.ts`（「创作」分组，i18n key `navigation.editor`）

## 能力范围（本期）

### 文本基础编辑

| 能力 | 控件 | 说明 |
| --- | --- | --- |
| 文本内容 | `UITextarea` | 最多 500 字，实时同步左侧画布预览 |
| 字号 | `UISlider` | 12–72px，步长 1 |
| 行高 | `UISlider` | 1.2–2.4，步长 0.1 |
| 文字颜色 | `UIColorPicker` | 预设色板 + 自定义 HEX |
| 画布背景 | `UIColorPicker` | 编辑舞台背景色，默认 `#0f172a` |
| 加粗 / 斜体 | `UIButton` | `aria-pressed` 切换态 |
| 对齐 | `UIButton` | 左 / 中 / 右 |
| 重置 | `UIButton` | 恢复默认文本状态 |

### 图片基础编辑

| 能力 | 控件 | 说明 |
| --- | --- | --- |
| 上传 / 更换图片 | `UIButton` + `<input type="file" accept="image/*">` | 仅接受图片 MIME，`FileReader` 读为 dataURL；非图片给出 `UICallout` 错误提示 |
| 示例图片 | `UIButton` | 内联 SVG dataURL，离线可演示 |
| 左转 / 右转 90° | `UIButton` | `rotateImage` 归一化到 0/90/180/270 |
| 水平 / 垂直翻转 | `UIButton` | 通过 `scale(±1)` 实现 |
| 缩放 | `UISlider` | 50%–200%，步长 5 |
| 亮度 / 对比度 / 饱和度 | `UISlider` | 50–150 / 50–150 / 0–200 |
| 重置调整 | `UIButton` | 恢复 `DEFAULT_IMAGE_STATE` |

### AI 入口（预留）

- 页头提供「AI 编辑」按钮并带「预留入口」`UITag` 标记（`data-testid="editor-ai-open"`）。
- 点击后打开共享 `Dialog` 说明弹窗（标题「AI 编辑（预留入口）」），列出后续能力清单，并显示「即将上线」标签；关闭后不产生任何状态变更或网络请求。
- 后续接入真实 AI 编辑时，只需替换该弹窗的提交行为与数据适配层，入口位置不变。

## 与原型的关系

- v12.94.0 原型中 `p4_editor.html` 已按重命名映射改为 `pro-editing.html`（专业编辑，视频 NLE 原型）；本期按照需求约定先实现「智能编辑器基础」：文本与图片的基础属性编辑 + AI 入口预留，暂不包含时间轴、多轨、字幕与调色等专业视频能力。
- 页面全部复用通用组件库（`UIButton` / `UITextarea` / `UISlider` / `UIColorPicker` / `Dialog` / `PropertyPanel` / `UITag` / `UICallout`），不新增 AntD 直接引用。

## 验证

| 项 | 方式 | 结果 |
| --- | --- | --- |
| 纯函数（旋转归一、transform/filter 拼接、数值夹紧、默认态判断） | `src/lib/editor/editor-state.test.ts` | 通过 |
| 页面交互（文本编辑/样式切换/重置、图片示例与变换/重置、AI 预留弹窗开合） | `src/pages/editor/index.test.tsx` | 通过 |
| 真实浏览器（文本编辑 + AI 预留弹窗；图片上传/变换/示例） | `e2e/smart-editor.spec.ts`（已纳入 CI `Canvas E2E`） | 2/2 |
| 路由与导航 | `src/router/routes.test.ts` + `e2e/navigation-shell.spec.ts` | 通过 |
