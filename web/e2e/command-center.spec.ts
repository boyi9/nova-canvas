import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1280, height: 900 });
});

test("command center shows stats and supports canvas create, read, rename and delete", async ({ page }) => {
    await page.goto("/command-center");
    await expect(page.getByTestId("command-center")).toBeVisible();
    await expect(page.getByTestId("command-center").getByRole("heading", { level: 1, name: "指挥中心" })).toBeVisible();

    // 等待本地存储水合完成：初始无画布
    await expect(page.getByTestId("stat-canvas-count-value")).toHaveText("0");
    await expect(page.getByTestId("canvas-list")).toContainText("还没有画布");

    // 新建画布 → 进入画布页
    await page.getByTestId("command-center-create").click();
    await expect(page).toHaveURL(/\/canvas\/[^/?]+/);

    // 等待防抖持久化后回到指挥中心：列表 / 最近项目 / 统计卡片联动更新
    await page.waitForTimeout(700);
    await page.goto("/command-center");
    await expect(page.getByTestId("stat-canvas-count-value")).toHaveText("1");
    await expect(page.getByTestId("recent-project")).toHaveCount(1);
    const row = page.getByTestId("canvas-row");
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("无限画布 1");

    // 打开画布（读取）
    await row.getByTestId("canvas-open").click();
    await expect(page).toHaveURL(/\/canvas\/[^/?]+/);
    await page.goto("/command-center");
    await expect(page.getByTestId("canvas-row")).toContainText("无限画布 1");

    // 重命名（修改）
    await page
        .getByTestId("canvas-row")
        .getByRole("button", { name: /重命名/ })
        .click();
    await page.getByTestId("canvas-rename-input").fill("新品发布画布");
    await page.getByTestId("canvas-rename-save").click();
    await expect(page.getByTestId("canvas-row")).toContainText("新品发布画布");
    await expect(page.getByTestId("recent-project")).toContainText("新品发布画布");

    // 刷新后仍保持
    await page.waitForTimeout(700);
    await page.reload();
    await expect(page.getByTestId("canvas-row")).toContainText("新品发布画布");

    // 搜索过滤
    await page.getByTestId("canvas-search").fill("不存在");
    await expect(page.getByTestId("canvas-list-empty")).toBeVisible();
    await page.getByTestId("canvas-search").fill("发布");
    await expect(page.getByTestId("canvas-row")).toHaveCount(1);

    // 删除（带确认弹窗）
    await page.getByTestId("canvas-row").getByRole("button", { name: /删除/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("删除画布");
    await dialog.getByRole("button", { name: "删除" }).click();
    await expect(page.getByTestId("stat-canvas-count-value")).toHaveText("0");
    await expect(page.getByTestId("canvas-list")).toContainText("还没有画布");
});
