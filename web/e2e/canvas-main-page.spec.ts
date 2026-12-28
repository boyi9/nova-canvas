import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 画布主页面整合验收（对齐原型 p2_canvas.html）：
 * - 垂直工具条：选择/抓手切换（含 V/H 快捷键）、快速创建图元与 AI 节点；
 * - 右侧属性面板：单选节点可编辑位置/尺寸与填充，改动实时落到画布；
 * - 迷你地图：原型样式（标题栏+隐藏按钮），可开关。
 */

type Point = { x: number; y: number };

async function openNewCanvas(page: Page) {
    await page.goto("/canvas?mode=new");
    await expect(page).toHaveURL(/\/canvas\/[^/?]+/);
    const container = page.getByTestId("canvas-container");
    await expect(container).toBeVisible();
    return container;
}

/** 等待容器布局稳定（左右侧面板会做一次宽度过渡）。 */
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

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1280, height: 800 });
});

test("工具条创建图元、属性面板编辑几何与填充、V/H 切换工具", async ({ page }) => {
    const container = await openNewCanvas(page);
    await waitForStableBox(page, container);

    const rail = page.getByTestId("canvas-tool-rail");
    await expect(rail).toBeVisible();
    await expect(rail.locator('[data-canvas-tool="select"]')).toHaveAttribute("aria-pressed", "true");

    // 激活态图标必须真实渲染在按钮内（防激活态覆盖层遮挡图标的回归）。
    const activeButton = rail.locator('[data-canvas-tool="select"]');
    const buttonBox = await activeButton.boundingBox();
    const iconBox = await activeButton.locator("svg").boundingBox();
    expect(buttonBox).not.toBeNull();
    expect(iconBox).not.toBeNull();
    expect(iconBox!.width).toBeGreaterThan(10);
    expect(iconBox!.x + iconBox!.width / 2).toBeGreaterThan(buttonBox!.x);
    expect(iconBox!.x + iconBox!.width / 2).toBeLessThan(buttonBox!.x + buttonBox!.width);
    expect(iconBox!.y + iconBox!.height / 2).toBeGreaterThan(buttonBox!.y);
    expect(iconBox!.y + iconBox!.height / 2).toBeLessThan(buttonBox!.y + buttonBox!.height);

    // 窄屏（1280）默认收起属性面板；经工具条开关展开。
    const panel = page.getByTestId("canvas-property-panel");
    await expect(panel).toHaveCount(0);
    await rail.locator('[data-canvas-tool="toggle-property-panel"]').click();
    await expect(panel).toBeVisible();
    await waitForStableBox(page, container);

    // 工具条创建矩形（后续以它做属性编辑）；圆形仅验证创建。
    await rail.locator('[data-canvas-tool="rectangle"]').click();
    await expect(page.locator('[data-node-id^="rectangle-"]')).toHaveCount(1);
    const rectangle = page.locator('[data-node-id^="rectangle-"]').first();
    const rectBox = await rectangle.boundingBox();
    expect(rectBox).not.toBeNull();
    await page.mouse.click(rectBox!.x + rectBox!.width / 2, rectBox!.y + rectBox!.height / 2);
    await expect(panel.locator('[data-testid="property-position-x"]')).toBeVisible();

    // 修改 X：节点按世界坐标移动（换算经视口 k）。
    const before = await rectangle.boundingBox();
    const k = (await viewportState(page)).k;
    const worldBefore = await pageToWorld(page, { x: before!.x, y: before!.y });
    const xInput = panel.locator('[data-testid="property-position-x"]');
    await xInput.fill(String(Math.round(worldBefore.x + 80)));
    await xInput.press("Enter");
    await expect
        .poll(
            async () => {
                const after = await rectangle.boundingBox();
                return after ? Math.abs(after.x - before!.x - 80 * k) : Number.POSITIVE_INFINITY;
            },
            { timeout: 5000 },
        )
        .toBeLessThan(2);

    // 修改宽度：节点变宽。
    const widthInput = panel.locator('[data-testid="property-size-x"]');
    await widthInput.fill("400");
    await widthInput.press("Enter");
    await expect
        .poll(
            async () => {
                const after = await rectangle.boundingBox();
                return after ? Math.abs(after.width - 400 * k) : Number.POSITIVE_INFINITY;
            },
            { timeout: 5000 },
        )
        .toBeLessThan(2);

    // 填充：UIColorPicker 预设直接改图元样式。
    await panel.getByTestId("property-fill-color-trigger").click();
    await page.getByRole("button", { name: "#22c55e" }).click();
    await expect(rectangle.locator('svg[data-shape-kind="rect"] rect[data-shape-part="outline"]')).toHaveAttribute("fill", "#22c55e");

    // V/H 快捷键切换工具（焦点不在输入类元素时全局生效）。
    await page.keyboard.press("h");
    await expect(rail.locator('[data-canvas-tool="pan"]')).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("v");
    await expect(rail.locator('[data-canvas-tool="select"]')).toHaveAttribute("aria-pressed", "true");

    // 工具条继续创建圆形；AI 节点创建 Config（默认会打开生成面板，按 Escape 收起）。
    await rail.locator('[data-canvas-tool="circle"]').click();
    await expect(page.locator('[data-node-id^="circle-"]')).toHaveCount(1);
    await rail.locator('[data-canvas-tool="config"]').click();
    await expect(page.locator('[data-node-id^="config-"]').first()).toBeVisible();
    await page.keyboard.press("Escape");

    // 面板头部关闭按钮可收起。
    await panel.getByTestId("canvas-property-panel-close").click();
    await expect(page.getByTestId("canvas-property-panel")).toHaveCount(0);
});

test("迷你地图按原型呈现标题栏、地图区可用并可隐藏", async ({ page }) => {
    const container = await openNewCanvas(page);
    await waitForStableBox(page, container);

    // 先建一个节点，让地图有内容与远端锚点。
    await page.getByTestId("canvas-tool-rail").locator('[data-canvas-tool="rectangle"]').click();
    await expect(page.locator('[data-node-id^="rectangle-"]')).toHaveCount(1);

    await page.getByTestId("canvas-toggle-minimap").click();
    const minimap = page.getByTestId("canvas-minimap");
    await expect(minimap).toBeVisible();
    await expect(minimap.getByText("迷你地图")).toBeVisible();
    await expect(minimap.getByTestId("canvas-minimap-hide")).toBeVisible();

    // 地图内容区必须可见且有高度（防内容区塌陷回归）。
    const mapArea = minimap.locator(".cursor-crosshair");
    const mapBox = await mapArea.boundingBox();
    expect(mapBox).not.toBeNull();
    expect(mapBox!.height, "迷你地图内容区高度").toBeGreaterThan(100);
    expect(mapBox!.width, "迷你地图内容区宽度").toBeGreaterThan(200);

    // 点击地图远角：视口应移动（点击/拖拽换视口的交互不回归）。
    const before = await viewportState(page);
    await page.mouse.click(mapBox!.x + 18, mapBox!.y + 18);
    const after = await viewportState(page);
    expect(Math.abs(after.x - before.x) + Math.abs(after.y - before.y), "点击迷你地图应移动视口").toBeGreaterThan(50);

    await minimap.getByTestId("canvas-minimap-hide").click();
    await expect(page.getByTestId("canvas-minimap")).toHaveCount(0);
});
