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
