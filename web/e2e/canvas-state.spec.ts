import { expect, test, type Locator, type Page } from "@playwright/test";

async function openNewCanvas(page: Page) {
    await page.goto("/canvas?mode=new");
    await expect(page).toHaveURL(/\/canvas\/[^/?]+/);
    const container = page.getByTestId("canvas-container");
    await expect(container).toBeVisible();
    return container;
}

/** 等待容器布局稳定（侧边面板会做一次宽度过渡）。 */
async function waitForStableBox(page: Page, container: Locator) {
    let previous = await container.boundingBox();
    for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(100);
        const next = await container.boundingBox();
        if (next && previous && Math.abs(next.width - previous.width) < 0.5 && Math.abs(next.height - previous.height) < 0.5) return next;
        previous = next;
    }
    return previous;
}

async function createNodeAt(page: Page, x: number, y: number, type: string) {
    await page.mouse.dblclick(x, y);
    const menu = page.getByTestId("canvas-node-create-menu");
    await expect(menu).toBeVisible();
    await menu.locator(`[data-node-type="${type}"]`).first().click();
    await expect(menu).toBeHidden();
}

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1280, height: 800 });
    page.on("console", (message) => {
        if (message.text().startsWith("DBG_")) console.log(message.text());
    });
});

test("canvas document supports undo/redo and persists after reload", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    const center = { x: box!.x + box!.width * 0.42, y: box!.y + box!.height * 0.28 };
    await createNodeAt(page, center.x, center.y, "rectangle");
    const node = page.locator('[data-node-id^="rectangle-"]');
    await expect(node).toHaveCount(1);

    // 等待 180ms 历史防抖提交，再验证撤销/重做。
    await page.waitForTimeout(300);
    await page.keyboard.press("Control+Z");
    await expect(node).toHaveCount(0);
    await page.getByRole("button", { name: "重做" }).click();
    await expect(node).toHaveCount(1);

    // 等待文档持久化防抖完成，再刷新验证本地恢复。
    await page.waitForTimeout(700);
    await page.reload();
    await expect(page.getByTestId("canvas-container")).toBeVisible();
    await expect(page.locator('[data-node-id^="rectangle-"]')).toHaveCount(1);
});
