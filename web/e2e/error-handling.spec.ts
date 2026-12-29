import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1280, height: 900 });
});

test("global handlers turn runtime errors and unhandled rejections into dismissible toasts without crashing the page", async ({ page }) => {
    await page.goto("/command-center");
    await expect(page.getByTestId("command-center")).toBeVisible();

    // 1. 运行时同步异常：全局 error 监听捕获并展示原始可读文案
    await page.evaluate(() => {
        window.setTimeout(() => {
            throw new Error("e2e runtime boom");
        }, 0);
    });
    const runtimeToast = page.getByTestId("error-toast").filter({ hasText: "e2e runtime boom" });
    await expect(runtimeToast).toBeVisible();
    await expect(runtimeToast).toHaveAttribute("data-error-source", "global");
    await expect(runtimeToast).toContainText("e2e runtime boom");

    // 页面未被异常打断，仍可正常交互
    await expect(page.getByTestId("command-center")).toBeVisible();

    // 2. 未处理的 Promise 拒绝（例如接口在无 catch 处失败）：阻止默认崩溃并输出网络友好提示
    await page.evaluate(() => {
        window.setTimeout(() => {
            void Promise.reject(new TypeError("Failed to fetch"));
        }, 0);
    });
    const networkToast = page.getByTestId("error-toast").filter({ hasText: "网络连接失败，请检查网络后重试" });
    await expect(networkToast).toBeVisible();

    // 3. 提示可逐条关闭
    await runtimeToast.getByRole("button", { name: "关闭" }).click();
    await expect(runtimeToast).toHaveCount(0);
    await networkToast.getByRole("button", { name: "关闭" }).click();
    await expect(networkToast).toHaveCount(0);
    await expect(page.getByTestId("command-center")).toBeVisible();
});

test("failed API requests show a clear localized message and keep the login page usable", async ({ page }) => {
    await page.route("**/api/v1/auth/login", (route) =>
        route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ error: { code: 500, message: "panic: database connection refused" } }),
        }),
    );

    await page.goto("/login");
    await page.getByTestId("login-email").fill("nova@example.com");
    await page.getByTestId("login-password").fill("wrong-password");
    await page.getByTestId("login-submit").click();

    await expect(page.getByText("服务暂时不可用，请稍后重试").first()).toBeVisible();
    await expect(page.getByText("panic: database connection refused")).toHaveCount(0);

    // 接口失败不崩溃：表单仍在，可继续修改后重试
    await expect(page.getByTestId("login-email")).toBeVisible();
    await expect(page.getByTestId("login-submit")).toBeEnabled();
});

test("network failures on API requests surface the friendly network message", async ({ page }) => {
    await page.route("**/api/v1/auth/login", (route) => route.abort("failed"));

    await page.goto("/login");
    await page.getByTestId("login-email").fill("nova@example.com");
    await page.getByTestId("login-password").fill("secret-password");
    await page.getByTestId("login-submit").click();

    await expect(page.getByText("网络连接失败，请检查网络后重试").first()).toBeVisible();
    await expect(page.getByText("Failed to fetch")).toHaveCount(0);
    await expect(page.getByTestId("login-submit")).toBeEnabled();
});
