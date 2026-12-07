import { expect, test, type Locator, type Page } from "@playwright/test";

const CANVAS_GRID_SIZE = 48;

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

async function readViewport(page: Page) {
    const layer = page.getByTestId("canvas-world-layer");
    return {
        x: Number(await layer.getAttribute("data-viewport-x")),
        y: Number(await layer.getAttribute("data-viewport-y")),
        k: Number(await layer.getAttribute("data-viewport-k")),
    };
}

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1280, height: 800 });
});

test("dragging a shape snaps its edge to the grid and shows a guide", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    await createNodeAt(page, box!.x + box!.width * 0.28, box!.y + box!.height * 0.18, "rectangle");
    await createNodeAt(page, box!.x + box!.width * 0.68, box!.y + box!.height * 0.35, "rectangle");
    const second = page.locator('[data-node-id^="rectangle-"]').last();

    const secondBox = await second.boundingBox();
    expect(secondBox).not.toBeNull();
    const viewport = await readViewport(page);
    // 把屏幕目标换算成世界坐标：让矩形顶边接近世界网格线上方 6px。
    const secondWorldTop = (secondBox!.y - box!.y - viewport.y) / viewport.k;
    const targetWorldTop = Math.round(secondWorldTop / CANVAS_GRID_SIZE) * CANVAS_GRID_SIZE;
    const start = { x: secondBox!.x + secondBox!.width / 2, y: secondBox!.y + secondBox!.height / 2 };
    const end = {
        x: start.x + 24,
        y: box!.y + viewport.y + (targetWorldTop + 6) * viewport.k + secondBox!.height / 2,
    };

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 10 });
    await expect(page.locator('[data-snap-axis="horizontal"]')).toHaveCount(1);
    await page.mouse.up();

    await expect
        .poll(async () => {
            const moved = await second.boundingBox();
            const currentViewport = await readViewport(page);
            const containerBox = await page.getByTestId("canvas-container").boundingBox();
            if (!moved || !containerBox) return Number.POSITIVE_INFINITY;
            const movedWorldTop = (moved.y - containerBox.y - currentViewport.y) / currentViewport.k;
            return Math.abs(movedWorldTop - targetWorldTop);
        })
        .toBeLessThan(1);
    await expect(page.locator("[data-snap-axis]")).toHaveCount(0);
});

test("resizing a rectangle updates its width and height from the bottom-right handle", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    await createNodeAt(page, box!.x + box!.width * 0.42, box!.y + box!.height * 0.24, "rectangle");
    const rectangle = page.locator('[data-node-id^="rectangle-"]').first();
    const before = await rectangle.boundingBox();
    expect(before).not.toBeNull();

    const handle = rectangle.locator('[data-resize-handle="bottom-right"]');
    const handleBox = await handle.boundingBox();
    expect(handleBox).not.toBeNull();
    await page.mouse.move(handleBox!.x + handleBox!.width / 2, handleBox!.y + handleBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBox!.x + handleBox!.width / 2 + 80, handleBox!.y + handleBox!.height / 2 + 50, { steps: 10 });
    await page.mouse.up();

    await expect
        .poll(async () => {
            const resized = await rectangle.boundingBox();
            if (!resized) return Number.POSITIVE_INFINITY;
            return Math.max(Math.abs(resized.width - before!.width - 80), Math.abs(resized.height - before!.height - 50));
        })
        .toBeLessThan(1);
});

test("selected shapes can be grouped and ungrouped", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    await createNodeAt(page, box!.x + box!.width * 0.28, box!.y + box!.height * 0.22, "rectangle");
    await createNodeAt(page, box!.x + box!.width * 0.68, box!.y + box!.height * 0.22, "rectangle");
    const first = page.locator('[data-node-id^="rectangle-"]').first();
    const second = page.locator('[data-node-id^="rectangle-"]').last();

    await first.click();
    await second.click({ modifiers: ["Shift"] });
    await expect(first).toHaveAttribute("data-selected", "true");
    await expect(second).toHaveAttribute("data-selected", "true");

    await page.keyboard.press("Control+G");
    const group = page.locator('[data-node-id^="group-"]');
    await expect(group).toHaveCount(1);
    const groupId = await group.getAttribute("data-node-id");
    await expect(first).toHaveAttribute("data-group-id", groupId!);
    await expect(second).toHaveAttribute("data-group-id", groupId!);

    await page.keyboard.press("Control+Shift+G");
    await expect(group).toHaveCount(0);
    await expect(first).not.toHaveAttribute("data-group-id");
    await expect(second).not.toHaveAttribute("data-group-id");
});

test("context menu can reorder overlapping shapes by z-index", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    await createNodeAt(page, box!.x + box!.width * 0.28, box!.y + box!.height * 0.3, "rectangle");
    await createNodeAt(page, box!.x + box!.width * 0.68, box!.y + box!.height * 0.3, "rectangle");
    const firstBefore = page.locator('[data-node-id^="rectangle-"]').first();
    const secondBefore = page.locator('[data-node-id^="rectangle-"]').last();
    const firstId = await firstBefore.getAttribute("data-node-id");
    const secondId = await secondBefore.getAttribute("data-node-id");
    const first = page.locator(`[data-node-id="${firstId}"]`);
    const second = page.locator(`[data-node-id="${secondId}"]`);
    expect(firstId).not.toBeNull();
    expect(secondId).not.toBeNull();

    // 先在空白处创建，再拖到重叠位置，避免双击命中已有节点。
    const firstBox = await first.boundingBox();
    const secondBox = await second.boundingBox();
    expect(firstBox).not.toBeNull();
    expect(secondBox).not.toBeNull();
    await page.mouse.move(secondBox!.x + secondBox!.width / 2, secondBox!.y + secondBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(firstBox!.x + firstBox!.width / 2 + 24, firstBox!.y + firstBox!.height / 2 + 18, { steps: 8 });
    await page.mouse.up();

    await second.click({ button: "right" });
    await page.getByRole("button", { name: "下移一层" }).click();

    await expect(second).toHaveAttribute("data-z-index", "1");
    await expect(first).toHaveAttribute("data-z-index", "2");

    // 图层顺序随项目持久化，刷新后仍按调整后的 zIndex 渲染。
    await page.waitForTimeout(700);
    await page.reload();
    await expect(page.getByTestId("canvas-container")).toBeVisible();
    await expect(second).toHaveAttribute("data-z-index", "1");
    await expect(first).toHaveAttribute("data-z-index", "2");
});
