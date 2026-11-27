import { expect, test, type Locator, type Page } from "@playwright/test";

const SELECTION_BLUE = "rgb(47, 128, 255)";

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

/** 用鼠标把节点拖到画布上的目标点（页面坐标）。 */
async function dragNodeTo(page: Page, node: Locator, target: { x: number; y: number }) {
    const box = await node.boundingBox();
    if (!box) throw new Error("node is not visible");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 8 });
    await page.mouse.up();
}

async function expectSelected(node: Locator, selected: boolean) {
    await expect(node).toHaveAttribute("data-selected", selected ? "true" : "false");
}

async function readViewport(page: Page) {
    const layer = page.locator('[data-testid="canvas-world-layer"]');
    return {
        x: Number(await layer.getAttribute("data-viewport-x")),
        y: Number(await layer.getAttribute("data-viewport-y")),
        k: Number(await layer.getAttribute("data-viewport-k")),
    };
}

async function cardBorderColor(node: Locator) {
    const card = node.locator(":scope > div.rounded-3xl.border-2").first();
    return card.evaluate((element) => window.getComputedStyle(element).borderTopColor);
}

/** 顶部两个节点 + 一个移到下方的节点，用于验证框选命中与未命中。 */
async function createSelectionScenario(page: Page, box: { x: number; y: number; width: number; height: number }) {
    // 先创建并移走第三个节点，避免创建菜单在画布底部被视口裁切，也避免顶部双击命中已有节点。
    await createNodeAt(page, box.x + box.width * 0.5, box.y + box.height * 0.2, "rectangle");

    const rectangles = page.locator('[data-node-id^="rectangle-"]');
    const bottom = rectangles.first();
    await dragNodeTo(page, bottom, { x: box.x + box.width * 0.45, y: box.y + box.height * 0.72 });

    await createNodeAt(page, box.x + box.width * 0.28, box.y + box.height * 0.2, "rectangle");
    await createNodeAt(page, box.x + box.width * 0.68, box.y + box.height * 0.2, "circle");
    await waitForStableBox(page, page.getByTestId("canvas-container"));

    return {
        rectangleTop: rectangles.last(),
        circle: page.locator('[data-node-id^="circle-"]').first(),
        rectangleBottom: bottom,
    };
}

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1280, height: 800 });
});

test("click selects a node, shift/ctrl toggle multi-selection and empty click clears", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    await createNodeAt(page, box!.x + box!.width * 0.28, box!.y + box!.height * 0.2, "rectangle");
    await createNodeAt(page, box!.x + box!.width * 0.68, box!.y + box!.height * 0.2, "circle");
    await waitForStableBox(page, container);

    const rectangle = page.locator('[data-node-id^="rectangle-"]').first();
    const circle = page.locator('[data-node-id^="circle-"]').first();

    // 单击选中，并给出可见的蓝色描边；另一个节点保持未选中。
    await rectangle.click();
    await expectSelected(rectangle, true);
    await expectSelected(circle, false);
    expect(await cardBorderColor(rectangle)).toBe(SELECTION_BLUE);
    expect(await cardBorderColor(circle)).not.toBe(SELECTION_BLUE);

    // Shift 追加选中。
    await circle.click({ modifiers: ["Shift"] });
    await expectSelected(rectangle, true);
    await expectSelected(circle, true);

    // Ctrl 再次点击切换单个节点，不触发画布临时平移。
    await rectangle.click({ modifiers: ["Control"] });
    await expectSelected(rectangle, false);
    await expectSelected(circle, true);

    // 点击空白清空选择，选中描边随之消失。
    await page.mouse.click(box!.x + box!.width * 0.04, box!.y + box!.height * 0.5);
    await expectSelected(rectangle, false);
    await expectSelected(circle, false);
    expect(await cardBorderColor(circle)).not.toBe(SELECTION_BLUE);
});

test("drag marquee selects intersecting nodes and shows the selection rectangle", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    const { rectangleTop, circle, rectangleBottom } = await createSelectionScenario(page, box!);

    // 从顶部节点下方的空白处起手，向上框住顶部两个节点，避开下方的第三个节点。
    const start = { x: box!.x + 4, y: box!.y + box!.height * 0.4 };
    const end = { x: box!.x + box!.width * 0.9, y: box!.y + box!.height * 0.08 };

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 12 });

    // 拖拽过程中显示框选矩形。
    const selectionBox = page.getByTestId("canvas-selection-box");
    await expect(selectionBox).toBeVisible();
    await expect(selectionBox.locator("rect")).toBeVisible();
    const marqueeBox = await selectionBox.boundingBox();
    expect(marqueeBox).not.toBeNull();
    expect(marqueeBox!.width).toBeGreaterThan(100);
    expect(marqueeBox!.height).toBeGreaterThan(100);

    await page.mouse.up();
    await expect(selectionBox).toBeHidden();

    // 只有与选框相交的两个顶部节点被选中，下方节点不受影响。
    await expectSelected(rectangleTop, true);
    await expectSelected(circle, true);
    await expectSelected(rectangleBottom, false);
    expect(await cardBorderColor(rectangleTop)).toBe(SELECTION_BLUE);

    // 框选结果可直接拖动（多选整体移动）：从已选中节点按下拖动，两个节点仍保持选中。
    const topNodeBox = await rectangleTop.boundingBox();
    expect(topNodeBox).not.toBeNull();
    const dragStart = { x: topNodeBox!.x + topNodeBox!.width / 2, y: topNodeBox!.y + topNodeBox!.height / 2 };
    await page.mouse.move(dragStart.x, dragStart.y);
    await page.mouse.down();
    await page.mouse.move(dragStart.x + 40, dragStart.y + 20, { steps: 5 });
    await page.mouse.up();
    await expectSelected(rectangleTop, true);
    await expectSelected(circle, true);
});

test("shift marquee adds intersecting nodes to an existing selection", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    await createNodeAt(page, box!.x + box!.width * 0.28, box!.y + box!.height * 0.2, "rectangle");
    await createNodeAt(page, box!.x + box!.width * 0.68, box!.y + box!.height * 0.2, "circle");
    await waitForStableBox(page, container);

    const rectangle = page.locator('[data-node-id^="rectangle-"]').first();
    const circle = page.locator('[data-node-id^="circle-"]').first();

    await rectangle.click();
    await expectSelected(rectangle, true);

    // Shift 框选从顶部节点下方的空白处起手，向上框住第二个节点，原选择保留。
    const start = { x: box!.x + box!.width * 0.5, y: box!.y + box!.height * 0.4 };
    const end = { x: box!.x + box!.width * 0.9, y: box!.y + box!.height * 0.08 };

    await page.keyboard.down("Shift");
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 10 });
    await page.mouse.up();
    await page.keyboard.up("Shift");

    await expectSelected(rectangle, true);
    await expectSelected(circle, true);
});

test("marquee hit-testing matches world-coordinate math at reduced zoom", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    await createNodeAt(page, box!.x + box!.width * 0.3, box!.y + box!.height * 0.25, "rectangle");
    await createNodeAt(page, box!.x + box!.width * 0.7, box!.y + box!.height * 0.25, "circle");
    await waitForStableBox(page, container);

    // 滚轮缩小到约 60%，让屏幕距离与世界坐标不再 1:1。
    await page.mouse.move(box!.x + box!.width * 0.5, box!.y + box!.height * 0.5);
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 120);
    const viewport = await readViewport(page);
    expect(viewport.k).toBeGreaterThan(0.3);
    expect(viewport.k).toBeLessThan(0.9);

    const containerBox = await container.boundingBox();
    expect(containerBox).not.toBeNull();
    const toWorld = (sx: number, sy: number) => ({ x: (sx - containerBox!.x - viewport.x) / viewport.k, y: (sy - containerBox!.y - viewport.y) / viewport.k });
    const toWorldBounds = (screenBox: { x: number; y: number; width: number; height: number }) => ({
        ...toWorld(screenBox.x, screenBox.y),
        width: screenBox.width / viewport.k,
        height: screenBox.height / viewport.k,
    });
    const overlaps = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
        Math.max(a.x, b.x) < Math.min(a.x + a.width, b.x + b.width) && Math.max(a.y, b.y) < Math.min(a.y + a.height, b.y + b.height);

    const rectangle = page.locator('[data-node-id^="rectangle-"]').first();
    const circle = page.locator('[data-node-id^="circle-"]').first();
    const rectBox = await rectangle.boundingBox();
    const circleBox = await circle.boundingBox();
    expect(rectBox).not.toBeNull();
    expect(circleBox).not.toBeNull();

    // 第一个框选只伸进左侧节点一部分：起手在节点左侧空白，终点落在节点内部。
    const start = { x: rectBox!.x - 30, y: rectBox!.y + rectBox!.height / 2 };
    const end = { x: rectBox!.x + rectBox!.width * 0.6, y: rectBox!.y + rectBox!.height + 12 };

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 8 });

    // 选框存世界坐标、经视口变换回到屏幕，其屏幕几何应恰好等于起止点围成的矩形。
    const marquee = page.getByTestId("canvas-selection-box");
    await expect(marquee).toBeVisible();
    const marqueeBox = await marquee.boundingBox();
    expect(marqueeBox).not.toBeNull();
    expect(Math.abs(marqueeBox!.x - Math.min(start.x, end.x))).toBeLessThan(1.5);
    expect(Math.abs(marqueeBox!.y - Math.min(start.y, end.y))).toBeLessThan(1.5);
    expect(Math.abs(marqueeBox!.width - Math.abs(end.x - start.x))).toBeLessThan(1.5);
    expect(Math.abs(marqueeBox!.height - Math.abs(end.y - start.y))).toBeLessThan(1.5);

    await page.mouse.up();
    await expect(marquee).toBeHidden();

    // 用世界坐标独立复算命中结果，再与实际选择比对。
    const marqueeWorld = { ...toWorld(Math.min(start.x, end.x), Math.min(start.y, end.y)), width: Math.abs(end.x - start.x) / viewport.k, height: Math.abs(end.y - start.y) / viewport.k };
    expect(overlaps(marqueeWorld, toWorldBounds(rectBox!))).toBe(true);
    expect(overlaps(marqueeWorld, toWorldBounds(circleBox!))).toBe(false);
    await expectSelected(rectangle, true);
    await expectSelected(circle, false);

    // 第二个框选完整覆盖两个节点：两个都应命中。
    const fullStart = { x: rectBox!.x - 40, y: rectBox!.y - 40 };
    const fullEnd = { x: circleBox!.x + circleBox!.width + 40, y: circleBox!.y + circleBox!.height + 40 };
    await page.mouse.move(fullStart.x, fullStart.y);
    await page.mouse.down();
    await page.mouse.move(fullEnd.x, fullEnd.y, { steps: 8 });
    await page.mouse.up();
    await expectSelected(rectangle, true);
    await expectSelected(circle, true);
});
