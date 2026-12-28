import { expect, test, type Page } from "@playwright/test";

/**
 * 画布主页面视觉回归（对齐原型 p2_canvas.html 的 tool-bar-v / minimap）。
 *
 * 覆盖功能 e2e 断言不到的「绘制层」回归：例如激活态工具按钮的图标被不透明覆盖层遮挡、
 * 迷你地图面板 chrome 塌陷等（此类缺陷 DOM/aria 断言均会通过）。
 * 基线生成：`pnpm test:visual -- e2e/visual/canvas-main-page.spec.ts --update-snapshots`。
 */

async function openNewCanvas(page: Page) {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/canvas?mode=new");
    await expect(page).toHaveURL(/\/canvas\/[^/?]+/);
    await expect(page.getByTestId("canvas-container")).toBeVisible();
    await page.waitForTimeout(500);
}

test("tool rail renders active and inactive tool icons without occlusion", async ({ page }) => {
    await openNewCanvas(page);
    const rail = page.getByTestId("canvas-tool-rail");
    await expect(rail).toBeVisible();
    await expect(rail).toHaveScreenshot("canvas-tool-rail.png", { animations: "disabled", maxDiffPixelRatio: 0 });
});

test("minimap renders the header and map area", async ({ page }) => {
    await openNewCanvas(page);
    // 建一个节点让地图内容非空。
    await page.getByTestId("canvas-tool-rail").locator('[data-canvas-tool="rectangle"]').click();
    await expect(page.locator('[data-node-id^="rectangle-"]')).toHaveCount(1);
    await page.getByTestId("canvas-toggle-minimap").click();
    const minimap = page.getByTestId("canvas-minimap");
    await expect(minimap).toBeVisible();
    await expect(minimap.locator(".cursor-crosshair")).toBeVisible();
    await page.waitForTimeout(300);
    await expect(minimap).toHaveScreenshot("canvas-minimap.png", { animations: "disabled", maxDiffPixelRatio: 0 });
});
