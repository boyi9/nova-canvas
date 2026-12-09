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

async function readViewport(page: Page) {
    const layer = page.getByTestId("canvas-world-layer");
    return {
        x: Number(await layer.getAttribute("data-viewport-x")),
        y: Number(await layer.getAttribute("data-viewport-y")),
        k: Number(await layer.getAttribute("data-viewport-k")),
    };
}

/** 刷新后面板宽度会触发视口补偿，等视口稳定再比较世界坐标。 */
async function waitForStableViewport(page: Page) {
    let previous = await readViewport(page);
    for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(100);
        const next = await readViewport(page);
        if (Math.abs(next.x - previous.x) < 0.5 && Math.abs(next.y - previous.y) < 0.5 && Math.abs(next.k - previous.k) < 0.001) return next;
        previous = next;
    }
    return previous;
}

async function worldCenter(page: Page, node: Locator) {
    const container = await page.getByTestId("canvas-container").boundingBox();
    const nodeBox = await node.boundingBox();
    const viewport = await readViewport(page);
    if (!container || !nodeBox) throw new Error("missing canvas bounds");
    return {
        x: (nodeBox.x + nodeBox.width / 2 - container.x - viewport.x) / viewport.k,
        y: (nodeBox.y + nodeBox.height / 2 - container.y - viewport.y) / viewport.k,
    };
}

/** 视口语义恢复看“容器中心对应的世界坐标”，容器宽度变化会合法地改变 x/y。 */
async function viewportWorldCenter(page: Page) {
    const container = await page.getByTestId("canvas-container").boundingBox();
    const viewport = await readViewport(page);
    if (!container) throw new Error("missing canvas bounds");
    return {
        x: (container.width / 2 - viewport.x) / viewport.k,
        y: (container.height / 2 - viewport.y) / viewport.k,
    };
}

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1280, height: 800 });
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

test("undo and redo restore document edits without reverting the viewport", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    await createNodeAt(page, box!.x + box!.width * 0.28, box!.y + box!.height * 0.2, "rectangle");
    await createNodeAt(page, box!.x + box!.width * 0.68, box!.y + box!.height * 0.2, "circle");
    const rectangle = page.locator('[data-node-id^="rectangle-"]').first();
    const circle = page.locator('[data-node-id^="circle-"]').first();
    // 等创建防抖落账，确保后续撤销针对的是节点拖动而不是创建批次。
    await page.waitForTimeout(300);

    // 先缩放，再拖动节点：撤销文档编辑时不应把视口一起回滚。
    await page.mouse.move(box!.x + box!.width * 0.5, box!.y + box!.height * 0.5);
    await page.mouse.wheel(0, -240);
    const zoomedViewport = await readViewport(page);
    expect(zoomedViewport.k).toBeGreaterThan(1.2);

    const rectangleBefore = await rectangle.boundingBox();
    const circleBefore = await circle.boundingBox();
    expect(rectangleBefore).not.toBeNull();
    expect(circleBefore).not.toBeNull();
    await page.mouse.move(rectangleBefore!.x + rectangleBefore!.width / 2, rectangleBefore!.y + rectangleBefore!.height / 2);
    await page.mouse.down();
    await page.mouse.move(rectangleBefore!.x + rectangleBefore!.width / 2 + 70, rectangleBefore!.y + rectangleBefore!.height / 2 + 35, { steps: 8 });
    await page.mouse.up();
    const rectangleMoved = await rectangle.boundingBox();
    expect(rectangleMoved).not.toBeNull();
    await page.waitForTimeout(300);

    await page.keyboard.press("Control+Z");
    await expect
        .poll(async () => {
            const restored = await rectangle.boundingBox();
            const untouched = await circle.boundingBox();
            if (!restored || !untouched) return Number.POSITIVE_INFINITY;
            return Math.max(Math.abs(restored.x - rectangleBefore!.x), Math.abs(restored.y - rectangleBefore!.y), Math.abs(untouched.x - circleBefore!.x), Math.abs(untouched.y - circleBefore!.y));
        })
        .toBeLessThan(1);

    const viewportAfterUndo = await readViewport(page);
    expect(Math.abs(viewportAfterUndo.k - zoomedViewport.k)).toBeLessThan(0.01);
    expect(Math.abs(viewportAfterUndo.x - zoomedViewport.x)).toBeLessThan(1);

    await page.getByRole("button", { name: "重做" }).click();
    await expect
        .poll(async () => {
            const moved = await rectangle.boundingBox();
            const untouched = await circle.boundingBox();
            if (!moved || !untouched) return Number.POSITIVE_INFINITY;
            return Math.max(Math.abs(moved.x - rectangleMoved!.x), Math.abs(moved.y - rectangleMoved!.y), Math.abs(untouched.x - circleBefore!.x), Math.abs(untouched.y - circleBefore!.y));
        })
        .toBeLessThan(1);

    const viewportAfterRedo = await readViewport(page);
    expect(Math.abs(viewportAfterRedo.k - zoomedViewport.k)).toBeLessThan(0.01);
});

test("a new edit after undo clears the redo branch", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    await createNodeAt(page, box!.x + box!.width * 0.42, box!.y + box!.height * 0.28, "rectangle");
    const rectangle = page.locator('[data-node-id^="rectangle-"]');
    await expect(rectangle).toHaveCount(1);
    await page.waitForTimeout(300);

    await page.keyboard.press("Control+Z");
    await expect(rectangle).toHaveCount(0);
    await expect(page.getByRole("button", { name: "重做" })).toBeEnabled();

    // 撤销后发生新编辑：被撤销的矩形分支必须丢弃，不能被 redo 复活。
    await createNodeAt(page, box!.x + box!.width * 0.58, box!.y + box!.height * 0.34, "circle");
    const circle = page.locator('[data-node-id^="circle-"]');
    await expect(circle).toHaveCount(1);
    await page.waitForTimeout(300);

    await expect(page.getByRole("button", { name: "重做" })).toBeDisabled();
    await expect(rectangle).toHaveCount(0);
});

test("nodes, style, connections and viewport survive a page reload", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    await createNodeAt(page, box!.x + box!.width * 0.28, box!.y + box!.height * 0.2, "rectangle");
    await createNodeAt(page, box!.x + box!.width * 0.68, box!.y + box!.height * 0.2, "circle");
    const rectangle = page.locator('[data-node-id^="rectangle-"]').first();
    const circle = page.locator('[data-node-id^="circle-"]').first();

    // 建立连线，验证连接也属于可恢复的文档状态。
    await rectangle.click();
    const source = rectangle.locator("div.cursor-crosshair.-right-6");
    const target = circle.locator("div.cursor-crosshair.-left-6");
    const sourceBox = await source.boundingBox();
    const targetBox = await target.boundingBox();
    expect(sourceBox).not.toBeNull();
    expect(targetBox).not.toBeNull();
    await page.mouse.move(sourceBox!.x + sourceBox!.width / 2, sourceBox!.y + sourceBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(targetBox!.x + targetBox!.width / 2, targetBox!.y + targetBox!.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator("path[data-connection-id]")).toHaveCount(1);

    // 先拉开节点，避免样式面板被左侧元素面板遮挡。
    const styleSafeBox = await rectangle.boundingBox();
    expect(styleSafeBox).not.toBeNull();
    await page.mouse.move(styleSafeBox!.x + styleSafeBox!.width / 2, styleSafeBox!.y + styleSafeBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width * 0.42, box!.y + box!.height * 0.2, { steps: 8 });
    await page.mouse.up();

    // 图元样式写回节点元数据，刷新后必须恢复。
    await rectangle.dblclick();
    const stylePanel = page.getByTestId("canvas-shape-style-panel");
    await expect(stylePanel).toBeVisible();
    await stylePanel.getByTestId("fill-color-trigger").click();
    await page.getByTestId("ui-color-picker-content").locator('button[title="#2563eb"]').click();
    await expect(rectangle.locator('svg[data-shape-kind="rect"] rect')).toHaveAttribute("fill", "#2563eb");
    await stylePanel.getByTestId("fill-color-trigger").click();
    await stylePanel.getByRole("button", { name: "关闭" }).click();
    await expect(stylePanel).toBeHidden();

    // 缩放并移动节点，记录世界坐标与视口，刷新后逐一比对。
    await page.mouse.move(box!.x + box!.width * 0.5, box!.y + box!.height * 0.5);
    await page.mouse.wheel(0, -240);
    const zoomedViewport = await readViewport(page);
    expect(zoomedViewport.k).toBeGreaterThan(1.2);

    const nodeBox = await rectangle.boundingBox();
    expect(nodeBox).not.toBeNull();
    await page.mouse.move(nodeBox!.x + nodeBox!.width / 2, nodeBox!.y + nodeBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(nodeBox!.x + nodeBox!.width / 2 + 45, nodeBox!.y + nodeBox!.height / 2 + 25, { steps: 8 });
    await page.mouse.up();
    const worldBefore = await worldCenter(page, rectangle);
    const rectangleId = await rectangle.getAttribute("data-node-id");
    const circleId = await circle.getAttribute("data-node-id");
    const connectionId = await page.locator("path[data-connection-id]").first().getAttribute("data-connection-id");

    // 面板宽度过渡会补偿视口；先等过渡完成，再记录最终持久化基准。
    await page.waitForTimeout(1200);
    const persistedViewport = await waitForStableViewport(page);
    const persistedViewportWorld = await viewportWorldCenter(page);
    await page.waitForTimeout(700);
    await page.reload();
    await expect(page.getByTestId("canvas-container")).toBeVisible();
    await waitForStableViewport(page);

    const restoredRectangle = page.locator(`[data-node-id="${rectangleId}"]`);
    const restoredCircle = page.locator(`[data-node-id="${circleId}"]`);
    await expect(restoredRectangle).toBeVisible();
    await expect(restoredCircle).toBeVisible();
    await expect(page.locator("path[data-connection-id]")).toHaveCount(1);
    await expect(page.locator(`path[data-connection-id="${connectionId}"]`)).toHaveCount(1);
    await expect(restoredRectangle.locator('svg[data-shape-kind="rect"] rect')).toHaveAttribute("fill", "#2563eb");

    const worldAfter = await worldCenter(page, restoredRectangle);
    expect(Math.abs(worldAfter.x - worldBefore.x)).toBeLessThan(1);
    expect(Math.abs(worldAfter.y - worldBefore.y)).toBeLessThan(1);

    const viewportAfter = await waitForStableViewport(page);
    const viewportWorldAfter = await viewportWorldCenter(page);
    expect(Math.abs(viewportAfter.k - persistedViewport.k)).toBeLessThan(0.01);
    expect(Math.abs(viewportWorldAfter.x - persistedViewportWorld.x)).toBeLessThan(1);
    expect(Math.abs(viewportWorldAfter.y - persistedViewportWorld.y)).toBeLessThan(1);
});
