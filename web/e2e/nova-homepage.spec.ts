import { test, expect } from "@playwright/test";

// Nova 首页加载和基本交互
test("nova homepage loads and displays scene selector", async ({ page }) => {
    await page.goto("/nova");

    // 页面标题与场景选择器
    await expect(page.getByRole("heading", { level: 1, name: "Nova启画" })).toBeVisible();
    await expect(page.getByRole("button", { name: "电商素材" })).toBeVisible();
    await expect(page.getByRole("button", { name: "广告宣传片" })).toBeVisible();
    await expect(page.getByRole("button", { name: "轻情景剧/短剧" })).toBeVisible();
    await expect(page.getByRole("button", { name: /创建新项目/ })).toBeVisible();
});

// Nova 首页场景切换
test("nova homepage scene switching works", async ({ page }) => {
    await page.goto("/nova");

    // 默认电商场景工作台
    await expect(page.getByRole("heading", { level: 3, name: "电商素材工作台" })).toBeVisible();

    // 切换到广告场景
    await page.getByRole("button", { name: "广告宣传片" }).click();
    await expect(page.getByRole("heading", { level: 3, name: "广告宣传片工作台" })).toBeVisible();

    // 切换到短剧场景
    await page.getByRole("button", { name: "轻情景剧/短剧" }).click();
    await expect(page.getByRole("heading", { level: 3, name: "轻情景剧/短剧工作台" })).toBeVisible();
});

// Nova 工作台导航：创建新项目应新建画布项目并进入沉浸式画布页
test("nova workbench navigation works", async ({ page }) => {
    await page.goto("/nova");
    await expect(page.getByRole("heading", { level: 1, name: "Nova启画" })).toBeVisible();

    await page.getByRole("button", { name: /创建新项目/ }).click();

    // 应为真实存在的画布项目 id，停留在 /canvas/:id 而不是被退回 /canvas
    await expect(page).toHaveURL(/\/canvas\/[A-Za-z0-9_-]+/);
    await expect(page.getByTestId("app-top-nav")).toHaveCount(0);
});

// 画布库页面加载
test("canvas page loads with empty state", async ({ page }) => {
    await page.goto("/canvas");

    await expect(page.getByRole("heading", { level: 1, name: "我的画布" })).toBeVisible();
    await expect(page.getByRole("button", { name: /新建画布/ }).first()).toBeEnabled();
});

// 图片工作台页面加载
test("image workbench page loads", async ({ page }) => {
    await page.goto("/image");

    // 侧边栏与页面标题同名，取主内容区标题（第二个 H1）
    await expect(page.getByRole("heading", { level: 1, name: "生图工作台" }).last()).toBeVisible();
    await expect(page.getByRole("button", { name: /开始生成/ })).toBeVisible();
});

// 视频工作台页面加载
test("video workbench page loads", async ({ page }) => {
    await page.goto("/video");

    await expect(page.getByRole("heading", { level: 1, name: "视频创作台" }).last()).toBeVisible();
    await expect(page.getByRole("button", { name: /添加片段/ })).toBeVisible();
});

// 404 页面
test("not found page displays for invalid route", async ({ page }) => {
    await page.goto("/nonexistent-page");

    await expect(page.getByRole("heading", { level: 1, name: "页面不存在" })).toBeVisible();
    await expect(page.getByText("404", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "返回首页" })).toBeVisible();
});

// 响应式布局 - 移动端
test("nova homepage is responsive on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/nova");

    await expect(page.getByRole("heading", { level: 1, name: "Nova启画" })).toBeVisible();
    // 页面不应出现横向溢出
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
});

// 键盘导航
test("nova homepage supports keyboard navigation", async ({ page }) => {
    await page.goto("/nova");

    await page.keyboard.press("Tab");
    const focusedElement = page.locator(":focus");
    await expect(focusedElement).toBeVisible();
});
