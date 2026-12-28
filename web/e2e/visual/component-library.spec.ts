import { expect, test } from "@playwright/test";

/**
 * 通用组件库视觉回归。
 *
 * 这是“机制”，不是“结论”：
 * - 首轮用 `pnpm test:visual -- --update-snapshots` 生成当前实现基线（防后续视觉回退）。
 * - 真·1:1：原型 v12.99.0 已归档 `docs/prototype/`（含其链接的 assets CSS，可直接 file:// 渲染），
 *   用同一 1280×900 视口渲染 `docs/prototype/components.html` 得到原型截图，替换
 *   __screenshots__ 下对应基线，再跑 `pnpm test:visual`（严格模式建议 maxDiffPixelRatio 设 0）。
 *   app 令牌已映射原型 v12.99.0（styles/prototype-tokens.css），残留 diff 主要来源是
 *   页面局部写死的色值（globals.css utilities 里的 stone 系），按迁移批次收敛。
 */
const SECTION_IDS = ["components-buttons", "components-forms", "components-dialog", "components-dropdown", "components-color-picker", "components-property-panel", "components-feedback"];

async function openComponents(page: import("@playwright/test").Page) {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.goto("/components");
    await expect(page.getByTestId(SECTION_IDS[0])).toBeVisible();
    // 关掉动画，保证像素比对稳定。
    await page.emulateMedia({ reducedMotion: "reduce" });
}

test("component library sections render without layout regression (app default theme)", async ({ page }) => {
    await openComponents(page);
    for (const id of SECTION_IDS) {
        await expect(page.getByTestId(id)).toHaveScreenshot(`${id}.png`, { animations: "disabled", maxDiffPixelRatio: 0.01 });
    }
});
