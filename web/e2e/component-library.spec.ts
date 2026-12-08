import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1280, height: 900 });
});

test("component library page exposes the shared controls from the prototype", async ({ page }) => {
    await page.goto("/components");
    await expect(page.getByTestId("components-buttons")).toBeVisible();
    await expect(page.getByTestId("components-forms")).toBeVisible();
    await expect(page.getByTestId("components-dialog")).toBeVisible();
    await expect(page.getByTestId("components-dropdown")).toBeVisible();
    await expect(page.getByTestId("components-color-picker")).toBeVisible();
    await expect(page.getByTestId("components-property-panel")).toBeVisible();
    await expect(page.getByTestId("components-feedback")).toBeVisible();

    // 表单：输入、校验和开关都能驱动状态。
    const nameInput = page.getByTestId("components-forms").getByLabel("名称");
    await nameInput.fill("Nova Dialog");
    await expect(nameInput).toHaveValue("Nova Dialog");
    const emailInput = page.getByTestId("components-forms").getByLabel("邮箱", { exact: false });
    await emailInput.fill("invalid-email");
    await expect(page.getByTestId("components-forms")).toContainText("请输入有效邮箱");

    // 弹窗：打开、确认、关闭后状态回写。
    await page.getByRole("button", { name: "打开弹窗" }).click();
    await expect(page.getByRole("dialog", { name: "确认组件配置" })).toBeVisible();
    await page.getByRole("button", { name: "确认" }).click();
    await expect(page.getByTestId("components-dialog")).toContainText("弹窗确认次数: 1");

    // 下拉菜单：打开并执行菜单项。
    await page.getByRole("button", { name: "更多操作" }).click();
    await page.getByRole("menuitem", { name: "创建副本" }).click();
    await expect(page.getByTestId("components-dropdown")).toContainText("最近操作: duplicate");

    // 颜色选择器：原生取色器写回 HEX，并支持无填充。
    await page.getByTestId("showcase-color-picker").click();
    const colorInput = page.getByTestId("ui-color-picker-content").locator("input[type='color']");
    await colorInput.fill("#dc2626");
    await expect(page.getByTestId("components-color-picker")).toContainText("#dc2626");
    await page.getByRole("button", { name: "无填充" }).click();
    await expect(page.getByTestId("components-color-picker")).toContainText("无填充");

    // 属性面板：输入、下拉、颜色和开关组合承载配置。
    const panel = page.getByTestId("components-property-panel");
    await panel.getByLabel("标签").fill("Property Button");
    await panel.getByRole("combobox", { name: "尺寸" }).click();
    await page.getByRole("option", { name: "大" }).click();
    await expect(panel.getByRole("combobox", { name: "尺寸" })).toContainText("大");
});
