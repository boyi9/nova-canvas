import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 连线几何验收：
 * - 无错位：SVG 路径端点必须落在节点对应边的中点上（基准由节点 DOM 包围盒实测换算，独立于实现公式）；
 * - 锚点吸附：从某个锚点拖出时，预览线吸附到目标节点的朝向锚点，落库后保存拖拽侧锚点。
 */

type Point = { x: number; y: number };
type AnchorSide = "left" | "right" | "top" | "bottom";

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

async function dragNodeTo(page: Page, node: Locator, target: Point) {
    const box = await node.boundingBox();
    if (!box) throw new Error("node is not visible");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 8 });
    await page.mouse.up();
}

async function viewportState(page: Page) {
    const layer = page.getByTestId("canvas-world-layer");
    return {
        x: Number(await layer.getAttribute("data-viewport-x")),
        y: Number(await layer.getAttribute("data-viewport-y")),
        k: Number(await layer.getAttribute("data-viewport-k")),
    };
}

/** 页面坐标换算为世界坐标（容器 rect + 视口变换）。 */
async function pageToWorld(page: Page, point: Point): Promise<Point> {
    const container = await page.getByTestId("canvas-container").boundingBox();
    if (!container) throw new Error("canvas container is not visible");
    const viewport = await viewportState(page);
    return { x: (point.x - container.x - viewport.x) / viewport.k, y: (point.y - container.y - viewport.y) / viewport.k };
}

/** 由节点 DOM 包围盒实测某条边的中点（换算为世界坐标），作为对齐基准。 */
async function anchorWorldOf(page: Page, node: Locator, side: AnchorSide): Promise<Point> {
    const box = await node.boundingBox();
    if (!box) throw new Error("node is not visible");
    const onPage =
        side === "left" ? { x: box.x, y: box.y + box.height / 2 } : side === "right" ? { x: box.x + box.width, y: box.y + box.height / 2 } : side === "top" ? { x: box.x + box.width / 2, y: box.y } : { x: box.x + box.width / 2, y: box.y + box.height };
    return pageToWorld(page, onPage);
}

/** 读取路径的起点与终点（用户坐标，路径位于世界层内即世界坐标）。 */
async function pathEnds(path: Locator): Promise<{ start: Point; end: Point }> {
    return path.evaluate((element) => {
        const svgPath = element as SVGPathElement;
        const start = svgPath.getPointAtLength(0);
        const end = svgPath.getPointAtLength(svgPath.getTotalLength());
        return { start: { x: start.x, y: start.y }, end: { x: end.x, y: end.y } };
    });
}

function expectNear(actual: Point, expected: Point, label: string) {
    const tolerance = 2;
    expect(Math.abs(actual.x - expected.x), `${label} x：实际 ${actual.x}，期望 ${expected.x}`).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(actual.y - expected.y), `${label} y：实际 ${actual.y}，期望 ${expected.y}`).toBeLessThanOrEqual(tolerance);
}

/** 校验连线两端严格落在两个节点对应锚点的边中点上（容差 2 世界单位，覆盖路径两位小数取整）。 */
async function expectEndpointsAligned(page: Page, connection: Locator, fromNode: Locator, fromAnchor: AnchorSide, toNode: Locator, toAnchor: AnchorSide, label: string) {
    const ends = await pathEnds(connection);
    expectNear(ends.start, await anchorWorldOf(page, fromNode, fromAnchor), `${label} 起点 ${fromAnchor}`);
    expectNear(ends.end, await anchorWorldOf(page, toNode, toAnchor), `${label} 终点 ${toAnchor}`);
}

/** 按下某个锚点手柄并拖到目标点（不松开，便于断言预览线）。 */
async function startHandleDrag(page: Page, node: Locator, side: AnchorSide, to: Point) {
    const dot = node.locator(`[data-connection-handle="${side}"]`);
    const dotBox = await dot.boundingBox();
    if (!dotBox) throw new Error(`handle ${side} is not visible`);
    await page.mouse.move(dotBox.x + dotBox.width / 2, dotBox.y + dotBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
}

/** 点击 SVG 路径上的点：按视口换算到页面坐标；整段被遮住时直接派发 click。 */
async function clickConnection(page: Page, connection: Locator) {
    const connectionId = await connection.getAttribute("data-connection-id");
    const container = await page.getByTestId("canvas-container").boundingBox();
    if (!container) throw new Error("canvas container is not visible");
    const viewport = await viewportState(page);

    for (const ratio of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
        const world = await connection.evaluate((element, at) => {
            const path = element as SVGPathElement;
            const point = path.getPointAtLength(path.getTotalLength() * at);
            return { x: point.x, y: point.y };
        }, ratio);
        const target = { x: container.x + viewport.x + world.x * viewport.k, y: container.y + viewport.y + world.y * viewport.k };
        const hitId = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.getAttribute("data-connection-id") ?? null, target);
        if (hitId !== connectionId) continue;
        await page.mouse.click(target.x, target.y);
        return;
    }
    await connection.dispatchEvent("click");
}

async function pickAnchor(page: Page, testId: "connection-from-anchor" | "connection-to-anchor", label: string) {
    await page.getByTestId(testId).getByRole("combobox").click();
    await page.getByRole("option", { name: label, exact: true }).click();
}

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1280, height: 800 });
});

test("连线端点在移动、缩放与三种路径样式下都贴合锚点（无错位）", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    // 坐标与既有用例一致：创建菜单需滚动到底，y=0.2 可让菜单项避开右下角悬浮按钮。
    await createNodeAt(page, box!.x + box!.width * 0.2, box!.y + box!.height * 0.2, "rectangle");
    await createNodeAt(page, box!.x + box!.width * 0.68, box!.y + box!.height * 0.2, "circle");
    await expect(page.locator("[data-node-id]")).toHaveCount(2);
    await waitForStableBox(page, container);

    const rectangle = page.locator('[data-node-id^="rectangle-"]').first();
    const circle = page.locator('[data-node-id^="circle-"]').first();

    // 右手柄 → 左手柄拖拽建连。
    await rectangle.click();
    const sourceBox = await rectangle.locator('[data-connection-handle="right"]').boundingBox();
    const targetBox = await circle.locator('[data-connection-handle="left"]').boundingBox();
    expect(sourceBox).not.toBeNull();
    expect(targetBox).not.toBeNull();
    await page.mouse.move(sourceBox!.x + sourceBox!.width / 2, sourceBox!.y + sourceBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(targetBox!.x + targetBox!.width / 2, targetBox!.y + targetBox!.height / 2, { steps: 8 });
    await page.mouse.up();

    const connection = page.locator("path[data-connection-id]").first();
    await expect(page.locator("path[data-connection-id]")).toHaveCount(1);
    await expect(connection).toHaveAttribute("data-from-anchor", "right");
    await expect(connection).toHaveAttribute("data-to-anchor", "left");
    await expect(connection).toHaveAttribute("data-routing", "bezier");
    await expectEndpointsAligned(page, connection, rectangle, "right", circle, "left", "建连后");

    // 移动节点：连线跟随，两端仍贴合新位置的锚点（向下移，避免与右侧节点重叠）。
    const rectBox = await rectangle.boundingBox();
    expect(rectBox).not.toBeNull();
    await dragNodeTo(page, rectangle, { x: rectBox!.x + rectBox!.width / 2, y: rectBox!.y + rectBox!.height / 2 + 60 });
    await expectEndpointsAligned(page, connection, rectangle, "right", circle, "left", "移动节点后");

    // 缩放视口：世界坐标换算正确，端点不错位。
    const kBefore = (await viewportState(page)).k;
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.wheel(0, -240);
    await page.waitForTimeout(300);
    const kAfter = (await viewportState(page)).k;
    expect(Math.abs(kAfter - kBefore), `缩放未生效：k ${kBefore} → ${kAfter}`).toBeGreaterThan(0.01);
    await expectEndpointsAligned(page, connection, rectangle, "right", circle, "left", "缩放后");

    // 切换路径样式：直线与直角的端点同样贴合锚点。
    await clickConnection(page, connection);
    const toolbar = page.getByTestId("canvas-connection-toolbar");
    await expect(toolbar).toBeVisible();
    for (const routing of ["straight", "orthogonal"] as const) {
        await toolbar.locator(`[data-routing-option="${routing}"]`).click();
        await expect(connection).toHaveAttribute("data-routing", routing);
        await expectEndpointsAligned(page, connection, rectangle, "right", circle, "left", `样式 ${routing}`);
    }

    // 修改锚点：端点重新贴合新锚点。
    await pickAnchor(page, "connection-from-anchor", "上");
    await expect(connection).toHaveAttribute("data-from-anchor", "top");
    await expectEndpointsAligned(page, connection, rectangle, "top", circle, "left", "改锚点后");
});

test("从指定锚点拖出时预览线吸附目标，落库保存该锚点", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    await createNodeAt(page, box!.x + box!.width * 0.2, box!.y + box!.height * 0.2, "rectangle");
    await createNodeAt(page, box!.x + box!.width * 0.68, box!.y + box!.height * 0.2, "circle");
    await expect(page.locator("[data-node-id]")).toHaveCount(2);
    await waitForStableBox(page, container);

    const rectangle = page.locator('[data-node-id^="rectangle-"]').first();
    const circle = page.locator('[data-node-id^="circle-"]').first();
    const preview = page.locator('path[stroke-dasharray="5,5"]');

    // 1) 从矩形「上」锚点起拖，光标停在圆心：预览终点应吸附到圆的朝向锚点（左），而非跟随光标。
    await rectangle.click();
    const circleBox = await circle.boundingBox();
    expect(circleBox).not.toBeNull();
    const circleCenter = { x: circleBox!.x + circleBox!.width / 2, y: circleBox!.y + circleBox!.height / 2 };
    await startHandleDrag(page, rectangle, "top", circleCenter);

    await expect(preview).toHaveCount(1);
    const expectedEnd = await anchorWorldOf(page, circle, "left");
    await expect
        .poll(
            async () => {
                const ends = await pathEnds(preview);
                return Math.hypot(ends.end.x - expectedEnd.x, ends.end.y - expectedEnd.y);
            },
            { timeout: 5000 },
        )
        .toBeLessThan(2);
    const draggedStart = await anchorWorldOf(page, rectangle, "top");
    const snappedEnd = await pathEnds(preview);
    expectNear(snappedEnd.start, draggedStart, "预览起点（拖拽锚点）");
    const cursorWorld = await pageToWorld(page, circleCenter);
    expect(Math.hypot(snappedEnd.end.x - cursorWorld.x, snappedEnd.end.y - cursorWorld.y), "预览终点应吸附到锚点而不是跟随光标").toBeGreaterThan(20);
    await page.mouse.up();

    const topEdge = page.locator('path[data-connection-id][data-from-anchor="top"][data-to-anchor="left"]');
    await expect(topEdge).toHaveCount(1);
    await expectEndpointsAligned(page, topEdge, rectangle, "top", circle, "left", "上锚点建连");

    // 2) 从圆的「左」锚点（目标侧手柄）拖回矩形：保存圆左锚点，矩形端自动朝右。
    await circle.click();
    const rectBox = await rectangle.boundingBox();
    expect(rectBox).not.toBeNull();
    const rectCenter = { x: rectBox!.x + rectBox!.width / 2, y: rectBox!.y + rectBox!.height / 2 };
    await startHandleDrag(page, circle, "left", rectCenter);

    await expect(preview).toHaveCount(1);
    const expectedStart = await anchorWorldOf(page, rectangle, "right");
    const expectedSecondEnd = await anchorWorldOf(page, circle, "left");
    await expect
        .poll(
            async () => {
                const ends = await pathEnds(preview);
                return Math.hypot(ends.start.x - expectedStart.x, ends.start.y - expectedStart.y) + Math.hypot(ends.end.x - expectedSecondEnd.x, ends.end.y - expectedSecondEnd.y);
            },
            { timeout: 5000 },
        )
        .toBeLessThan(4);
    await page.mouse.up();

    const leftEdge = page.locator('path[data-connection-id][data-from-anchor="left"][data-to-anchor="right"]');
    await expect(leftEdge).toHaveCount(1);
    await expect(page.locator("path[data-connection-id]")).toHaveCount(2);
    await expectEndpointsAligned(page, leftEdge, circle, "left", rectangle, "right", "左锚点建连");
});
