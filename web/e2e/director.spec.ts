import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1440, height: 900 });
});

test("sidebar opens the AI director page with benchmark analysis and storyboard workspace", async ({ page }) => {
    await page.goto("/home");
    await page.locator('[data-testid="app-sidebar"] a[href="/director"]').click();
    await expect(page).toHaveURL(/\/director$/);
    await expect(page.locator('[data-testid="app-sidebar"] a[aria-current="page"]')).toHaveAttribute("href", "/director");
    await expect(page.locator('[data-testid="app-top-nav"]')).toContainText("AI 导演台");

    await expect(page.getByTestId("director")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "AI 导演台 · 脚本创作" })).toBeAttached();
    await expect(page.getByTestId("director-title")).toHaveText("爆款复刻 · 防晒霜抖音 27s");
    await expect(page.getByTestId("director-step-label")).toHaveText("第 1 步 / 共 5 步 · 脚本创作");
    await expect(page.getByTestId("director-chip-shots")).toHaveText("分镜 6/6");
    await expect(page.getByTestId("director-chip-duration")).toHaveText("总时长 27s");
    await expect(page.getByTestId("director-chip-compliance")).toHaveText("合规 4/4 通过");

    // 左栏爆款分析：9:16 预览 + 指标 + 结构拆解
    const analysis = page.getByTestId("director-analysis");
    await expect(analysis).toContainText("爆款分析");
    await expect(analysis).toContainText("对标 · TOP1");
    await expect(page.getByTestId("director-preview")).toContainText("SPF50+");
    await expect(page.getByTestId("director-preview")).toContainText("清爽一夏，不油腻");
    await expect(page.getByTestId("director-skeleton").locator("> div")).toHaveCount(6);
    await expect(page.getByTestId("director-copy-ratio")).toContainText("钩子");
    await expect(analysis).toContainText("#夏日清爽");

    // 分镜脚本表
    const rows = page.getByTestId("director-shot-row");
    await expect(rows).toHaveCount(6);
    await expect(rows.nth(0)).toContainText("01 · 痛点");
    await expect(rows.nth(5)).toContainText("06 · 结尾钩子");
    await expect(page.getByTestId("director-total")).toHaveText("6 镜 · 27.0s");

    // 状态栏
    await expect(page.getByTestId("director-status-shots")).toHaveText("分镜 6/6 · 27s");
    await expect(page.getByTestId("director-status-compliance")).toHaveText("合规 4/4 通过");
});

test("director page switches views, selects shots and exposes the workflow foundation", async ({ page }) => {
    await page.goto("/director");
    await expect(page.getByTestId("director")).toBeVisible();

    // 行选中 + 预览控制联动
    const rows = page.getByTestId("director-shot-row");
    await rows.nth(2).click();
    await expect(rows.nth(2)).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("director-selected")).toContainText("03 · 效果验证");
    await expect(page.getByTestId("director-preview-shot")).toHaveText("03 · 验证");
    await page.getByTestId("director-preview-next").click();
    await expect(page.getByTestId("director-preview-shot")).toHaveText("04 · 对比");
    await expect(rows.nth(3)).toHaveAttribute("aria-selected", "true");

    // 口播文案视图
    await page.getByTestId("director-tab-voiceover").click();
    await expect(page.getByTestId("director-tab-voiceover")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("director-pane-voiceover")).toBeVisible();
    await expect(page.getByTestId("director-pane-board")).toBeHidden();
    const voiceItems = page.getByTestId("director-voiceover-item");
    await expect(voiceItems).toHaveCount(6);
    await expect(voiceItems.nth(0)).toContainText("01 痛点 · 3s");
    await page.getByTestId("director-tab-board").click();
    await expect(page.getByTestId("director-pane-board")).toBeVisible();

    // AI 重写脚本（演示态）
    const rewrite = page.getByTestId("director-rewrite");
    await rewrite.click();
    await expect(rewrite).toBeDisabled();
    await expect(rewrite).toContainText("已按拆解骨架重写（演示态）");

    // 下一步：工作流基础弹窗
    await expect(page.getByTestId("director-flow")).toContainText("脚本创作");
    await expect(page.getByTestId("director-flow")).toContainText("发布投流");
    await page.getByTestId("director-next").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("工作流基础");
    await expect(dialog).toContainText("脚本体检 4/4");
    const steps = dialog.getByTestId("director-workflow-step");
    await expect(steps).toHaveCount(5);
    await expect(steps.nth(0)).toHaveAttribute("data-step-status", "current");
    await expect(steps.nth(1)).toHaveAttribute("data-step-status", "upcoming");
    await expect(steps.nth(1)).toContainText("前期筹备");
    await dialog.getByRole("button", { name: "知道了" }).click();
    await expect(dialog).toHaveCount(0);
});
