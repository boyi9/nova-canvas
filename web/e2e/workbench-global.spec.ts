import { spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

/**
 * 工作台全局功能验收：用户信息展示 + 退出登录、全局搜索（⌘K/按钮 → 页面与画布项目）、通知中心。
 *
 * 认证流程走 mock API（web/server/mock-api.mjs，/auth/register|login）：
 * 用例自起服务（4174 已被占用时直接复用现有进程）。
 */

let mockApi: ChildProcess | undefined;

test.beforeAll(() => {
    // 4174 已有服务时 spawn 会因端口占用失败——静默忽略并复用现有进程。
    mockApi = spawn(process.execPath, ["server/mock-api.mjs"], {
        cwd: process.cwd(),
        env: { ...process.env, MOCK_PORT: "4174" },
        stdio: "ignore",
    });
    mockApi.on("error", () => undefined);
});

test.afterAll(() => {
    mockApi?.kill();
});

const UNIQUE = () => `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

async function registerAndEnter(page: Page) {
    const unique = UNIQUE();
    await page.goto("/login");
    await page.getByTestId("login-mode-toggle").click();
    await page.getByTestId("login-name").fill(`Nova ${unique}`);
    await page.getByTestId("login-email").fill(`wb-${unique}@novacanvas.test`);
    await page.getByTestId("login-password").fill("wb-password-123");
    await page.getByTestId("login-submit").click();
    await expect(page.getByTestId("user-menu-trigger")).toBeVisible({ timeout: 10000 });
    return { name: `Nova ${unique}`, email: `wb-${unique}@novacanvas.test` };
}

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1280, height: 900 });
});

test("注册后用户信息正常展示，退出登录后回到登录页并清除令牌", async ({ page }) => {
    const { name, email } = await registerAndEnter(page);
    await expect(page).not.toHaveURL(/\/login/);

    // 打开用户菜单：展示姓名/邮箱/版本/积分。
    await page.getByTestId("user-menu-trigger").click();
    const menu = page.getByTestId("user-menu");
    await expect(menu).toBeVisible();
    await expect(menu.getByTestId("user-menu-name")).toHaveText(name);
    await expect(menu.getByTestId("user-menu-email")).toHaveText(email);

    // 退出登录：清除令牌并回到登录页（/login 为独立布局，无顶栏）。
    await menu.getByTestId("user-menu-signout").click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/登录 Nova 启画|Sign in to Nova Canvas/)).toBeVisible();
    await expect(await page.evaluate(() => localStorage.getItem("nova_token"))).toBeNull();
});

test("未登录时顶栏提供登录入口", async ({ page }) => {
    await page.goto("/home");
    await expect(page.getByTestId("user-menu-trigger")).toHaveCount(0);
    await expect(page.getByTestId("user-signin-link")).toBeVisible();
});

test("全局搜索可检索页面并跳转", async ({ page }) => {
    await page.goto("/home");
    // 等壳层就绪再按快捷键（并行全量跑时页面加载可能慢于按键）。
    await expect(page.getByTestId("app-top-nav")).toBeVisible();
    await page.keyboard.press("Control+k");
    const palette = page.getByTestId("command-palette");
    await expect(palette).toBeVisible();

    await page.getByPlaceholder(/搜索|Search/).fill("生图");
    await expect(palette.getByTestId("command-palette-item").first()).toContainText("生图工作台");
    await palette.getByTestId("command-palette-item").first().click();
    await expect(page).toHaveURL(/\/image/);
});

test("全局搜索可检索画布项目并直达画布", async ({ page }) => {
    // 建一个画布项目（?mode=new 自动创建并进入项目页）。
    await page.goto("/canvas?mode=new");
    await expect(page).toHaveURL(/\/canvas\/[^/?]+/);
    await expect(page.getByTestId("canvas-container")).toBeVisible();
    // 等待 localforage 持久化事务提交——随后整页 goto 会中断未完成的写入。
    await page.waitForTimeout(800);
    const projectUrl = page.url();

    await page.goto("/home");
    await expect(page.getByTestId("app-top-nav")).toBeVisible();
    await page.keyboard.press("Control+k");
    const palette = page.getByTestId("command-palette");
    await expect(palette).toBeVisible();

    // 水合完成后画布项目分组才会出现（并行满载时可能晚于面板打开），轮询等待。
    const item = palette.getByTestId("command-palette-item").filter({ hasText: "无限画布" }).first();
    await expect(item).toBeVisible({ timeout: 30000 });
    await item.click();
    await expect(page).toHaveURL(/\/canvas\/[^/?]+/);
    // ?mode=new 仅在建画时存在，直达链接不含查询参数。
    expect(page.url().split("?")[0]).toBe(projectUrl.split("?")[0]);
});

test("通知中心展示空态，打开即标记已读", async ({ page }) => {
    await page.goto("/home");
    await page.getByTestId("notification-center-trigger").click();
    const center = page.getByTestId("notification-center");
    await expect(center).toBeVisible();
    await expect(center.getByTestId("notification-empty")).toBeVisible();
    await expect(page.getByTestId("notification-unread-badge")).toHaveCount(0);

    // 再次打开不再出现未读徽标。
    await page.keyboard.press("Escape");
    await page.getByTestId("notification-center-trigger").click();
    await expect(page.getByTestId("notification-center")).toBeVisible();
    await expect(page.getByTestId("notification-unread-badge")).toHaveCount(0);
});
