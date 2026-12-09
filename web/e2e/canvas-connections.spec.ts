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

/** 用鼠标把节点拖到画布上的目标点（页面坐标）。 */
async function dragNodeTo(page: Page, node: Locator, target: { x: number; y: number }) {
    const box = await node.boundingBox();
    if (!box) throw new Error("node is not visible");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 8 });
    await page.mouse.up();
}

/** 在两个节点之间建立连线（源节点右侧 → 目标节点左侧）。 */
async function connectNodes(page: Page, from: Locator, to: Locator) {
    const source = from.locator("div.cursor-crosshair.-right-6");
    const target = to.locator("div.cursor-crosshair.-left-6");
    const sourceBox = await source.boundingBox();
    const targetBox = await target.boundingBox();
    expect(sourceBox).not.toBeNull();
    expect(targetBox).not.toBeNull();
    await page.mouse.move(sourceBox!.x + sourceBox!.width / 2, sourceBox!.y + sourceBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(targetBox!.x + targetBox!.width / 2, targetBox!.y + targetBox!.height / 2, { steps: 8 });
    await page.mouse.up();
}

/** 点击 SVG 路径上的点：路径坐标是世界坐标，按视口换算到页面坐标；跳过被节点遮住的位置。 */
async function clickConnection(page: Page, connection: Locator) {
    const connectionId = await connection.getAttribute("data-connection-id");
    const container = await page.getByTestId("canvas-container").boundingBox();
    if (!container) throw new Error("canvas container is not visible");
    const layer = page.getByTestId("canvas-world-layer");
    const viewportX = Number(await layer.getAttribute("data-viewport-x"));
    const viewportY = Number(await layer.getAttribute("data-viewport-y"));
    const scale = Number(await layer.getAttribute("data-viewport-k"));

    for (const ratio of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
        const world = await connection.evaluate((element, at) => {
            const path = element as SVGPathElement;
            const point = path.getPointAtLength(path.getTotalLength() * at);
            return { x: point.x, y: point.y };
        }, ratio);
        const target = { x: container.x + viewportX + world.x * scale, y: container.y + viewportY + world.y * scale };
        const hitId = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.getAttribute("data-connection-id") ?? null, target);
        if (hitId !== connectionId) continue;
        await page.mouse.click(target.x, target.y);
        return;
    }
    // 路径可能整段被节点或面板遮住：直接派发 click 事件，让选中逻辑仍然执行。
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

test("connection toolbar edits routing, anchors and deletes the edge", async ({ page }) => {
    const container = await openNewCanvas(page);
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();

    await createNodeAt(page, box!.x + box!.width * 0.2, box!.y + box!.height * 0.2, "rectangle");
    await createNodeAt(page, box!.x + box!.width * 0.68, box!.y + box!.height * 0.2, "circle");
    const circleForLayout = page.locator('[data-node-id^="circle-"]').first();
    await dragNodeTo(page, circleForLayout, { x: box!.x + box!.width * 0.8, y: box!.y + box!.height * 0.2 });
    await expect(page.locator("[data-node-id]")).toHaveCount(2);
    await waitForStableBox(page, container);

    const rectangle = page.locator('[data-node-id^="rectangle-"]').first();
    const circle = page.locator('[data-node-id^="circle-"]').first();
    await rectangle.click();
    await connectNodes(page, rectangle, circle);

    const connection = page.locator("path[data-connection-id]").first();
    const toolbar = page.getByTestId("canvas-connection-toolbar");
    await expect(connection).toHaveCount(1);
    await expect(connection).toHaveAttribute("data-routing", "bezier");
    await expect(connection).toHaveAttribute("data-from-anchor", "right");
    await expect(connection).toHaveAttribute("data-to-anchor", "left");
    await expect(toolbar).toHaveCount(0);

    // 选中连线后出现编辑条，且不会触发节点选中。
    await clickConnection(page, connection);
    await expect(toolbar).toBeVisible();
    await expect(rectangle).toHaveAttribute("data-selected", "false");

    // 直线：路径只有起点与终点两个点，没有贝塞尔控制点。
    await toolbar.locator('[data-routing-option="straight"]').click();
    await expect(connection).toHaveAttribute("data-routing", "straight");
    const straightD = await connection.getAttribute("d");
    expect(straightD!.match(/ L /g)).toHaveLength(1);
    expect(straightD).not.toContain(" C ");

    // 直角：出现两段以上的折线。
    await toolbar.locator('[data-routing-option="orthogonal"]').click();
    await expect(connection).toHaveAttribute("data-routing", "orthogonal");
    const orthogonalD = await connection.getAttribute("d");
    expect((orthogonalD!.match(/ L /g) || []).length).toBeGreaterThan(1);

    // 修改起点锚点：右侧 → 上方。
    await pickAnchor(page, "connection-from-anchor", "上");
    await expect(connection).toHaveAttribute("data-from-anchor", "top");

    // 刷新前留出持久化写入时间。
    await page.waitForTimeout(700);
    await page.reload();
    await expect(container).toBeVisible();
    await expect(page.locator("path[data-connection-id]")).toHaveCount(1);
    const reloaded = page.locator("path[data-connection-id]").first();
    await expect(reloaded).toHaveAttribute("data-routing", "orthogonal");
    await expect(reloaded).toHaveAttribute("data-from-anchor", "top");
    await expect(reloaded).toHaveAttribute("data-to-anchor", "left");

    // 重新选中后删除连线。
    await clickConnection(page, reloaded);
    await expect(toolbar).toBeVisible();
    await toolbar.getByRole("button", { name: "删除连线" }).click();
    await expect(page.locator("path[data-connection-id]")).toHaveCount(0);
    await expect(toolbar).toHaveCount(0);
});
