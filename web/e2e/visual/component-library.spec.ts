import { expect, test } from "@playwright/test";

/**
 * 通用组件库视觉回归。
 *
 * 这是“机制”，不是“结论”：
 * - 首轮用 `pnpm test:visual -- --update-snapshots` 生成当前实现基线（防后续视觉回退）。
 * - 真·1:1：把高保真原型 `components.html` 用同一视口渲染后，替换 __screenshots__ 下对应基线，
 *   再跑 `pnpm test:visual`（严格模式建议把 maxDiffPixelRatio 设为 0）。
 * 仓库内当前没有 components.html 原型资源，因此 1:1 只能待原型补齐后校验。
 */
const SECTION_IDS = ["components-buttons", "components-forms", "components-dialog", "components-dropdown", "components-color-picker", "components-property-panel"];

async function openComponents(page: import("@playwright/test").Page) {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.goto("/components");
    await expect(page.getByTestId(SECTION_IDS[0])).toBeVisible();
    // 关掉动画，保证像素比对稳定。
    await page.emulateMedia({ reducedMotion: "reduce" });
}

test("component library sections render without layout regression (light)", async ({ page }) => {
    await openComponents(page);
    for (const id of SECTION_IDS) {
        await expect(page.getByTestId(id)).toHaveScreenshot(`${id}.png`, { animations: "disabled", maxDiffPixelRatio: 0.01 });
    }
});
