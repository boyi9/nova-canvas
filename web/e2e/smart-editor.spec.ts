import { expect, test } from "@playwright/test";

const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1280, height: 900 });
});

test("smart editor edits text and exposes the reserved AI entry", async ({ page }) => {
    await page.goto("/editor");
    await expect(page.getByTestId("smart-editor")).toBeVisible();
    await expect(page.getByTestId("editor-text-output")).toContainText("Nova Canvas 智能编辑器");

    await page.getByTestId("editor-text-content").fill("新品上市 · 限时优惠");
    const output = page.getByTestId("editor-text-output");
    await expect(output).toHaveText("新品上市 · 限时优惠");

    await page.getByTestId("editor-align-center").click();
    await expect(output).toHaveCSS("text-align", "center");
    await page.getByTestId("editor-text-bold").click();
    await expect(output).toHaveCSS("font-weight", "400");
    await page.getByTestId("editor-text-italic").click();
    await expect(output).toHaveCSS("font-style", "italic");

    // AI 编辑入口为预留：打开说明弹窗，不执行真实生成。
    await page.getByTestId("editor-ai-open").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("AI 编辑（预留入口）");
    await expect(dialog).toContainText("即将上线");
    await page.getByRole("button", { name: "知道了" }).click();
    await expect(dialog).toHaveCount(0);
});

test("smart editor image mode uploads and transforms an image", async ({ page }) => {
    await page.goto("/editor");
    await page.getByTestId("editor-mode-image").click();
    await expect(page.getByTestId("editor-stage")).toContainText("还没有图片");

    await page.getByTestId("editor-image-file").setInputFiles({ name: "dot.png", mimeType: "image/png", buffer: TINY_PNG });
    const preview = page.getByTestId("editor-image-preview");
    await expect(preview).toBeVisible();
    await expect(preview).toHaveAttribute("src", /^data:image\/png/);

    await page.getByTestId("editor-image-rotate-right").click();
    await expect(preview).toHaveAttribute("style", /rotate\(90deg\)/);
    await page.getByTestId("editor-image-flip-h").click();
    await expect(preview).toHaveAttribute("style", /scale\(-1/);
    await page.getByTestId("editor-image-flip-v").click();
    await page.getByTestId("editor-image-reset").click();
    await expect(preview).toHaveAttribute("style", /rotate\(0deg\) scale\(1, 1\)/);

    await page.getByTestId("editor-image-sample").click();
    await expect(preview).toHaveAttribute("src", /^data:image\/svg\+xml/);
});
