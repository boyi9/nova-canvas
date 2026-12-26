// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import "@/i18n";
import i18n from "@/i18n";
import SmartEditorPage from "@/pages/editor";
import { DEFAULT_TEXT_STATE } from "@/lib/editor/editor-state";

describe("smart editor page", () => {
    it("renders the text editor with the default preview content", () => {
        render(<SmartEditorPage />);

        expect(screen.getByRole("heading", { level: 1, name: i18n.t("smartEditor.title") })).toBeInTheDocument();
        expect(screen.getByTestId("editor-text-output")).toHaveTextContent("Nova Canvas 智能编辑器");
    });

    it("edits text content, styles and alignment and resets them", () => {
        render(<SmartEditorPage />);

        const content = screen.getByTestId("editor-text-content");
        fireEvent.change(content, { target: { value: "新品上市 · 限时优惠" } });
        const output = screen.getByTestId("editor-text-output");
        expect(output).toHaveTextContent("新品上市 · 限时优惠");

        // 默认加粗 → 点击后关闭；斜体开启；居中。
        fireEvent.click(screen.getByTestId("editor-text-bold"));
        fireEvent.click(screen.getByTestId("editor-text-italic"));
        fireEvent.click(screen.getByTestId("editor-align-center"));
        expect(output).toHaveStyle({ fontWeight: "400", fontStyle: "italic", textAlign: "center" });

        fireEvent.click(screen.getByTestId("editor-text-reset"));
        expect(screen.getByTestId("editor-text-output")).toHaveTextContent("Nova Canvas 智能编辑器");
        expect(screen.getByTestId("editor-text-output")).toHaveStyle({ fontWeight: String(DEFAULT_TEXT_STATE.bold ? 600 : 400) });
    });

    it("handles image mode: sample image, rotate/flip transforms and reset", async () => {
        render(<SmartEditorPage />);

        fireEvent.click(screen.getByTestId("editor-mode-image"));
        expect(screen.getByTestId("editor-stage")).toHaveTextContent(i18n.t("smartEditor.image.empty"));

        fireEvent.click(screen.getByTestId("editor-image-sample"));
        const preview = await screen.findByTestId("editor-image-preview");
        expect(preview).toBeInTheDocument();
        expect(preview.style.transform).toContain("rotate(0deg)");

        fireEvent.click(screen.getByTestId("editor-image-rotate-right"));
        expect(preview.style.transform).toContain("rotate(90deg)");
        expect(preview.style.transform).toContain("scale(");

        fireEvent.click(screen.getByTestId("editor-image-flip-h"));
        expect(preview.style.transform).toContain("scale(-1");
        expect(screen.getByTestId("editor-image-flip-h")).toHaveAttribute("aria-pressed", "true");

        fireEvent.click(screen.getByTestId("editor-image-reset"));
        expect(preview.style.transform).toBe("rotate(0deg) scale(1, 1)");
    });

    it("opens the reserved AI edit entry dialog and closes it", async () => {
        render(<SmartEditorPage />);

        fireEvent.click(screen.getByTestId("editor-ai-open"));
        const dialog = await screen.findByRole("dialog");
        expect(dialog).toHaveTextContent(i18n.t("smartEditor.ai.dialogTitle"));
        expect(dialog).toHaveTextContent(i18n.t("smartEditor.ai.comingSoon"));
        expect(dialog).toHaveTextContent(i18n.t("smartEditor.ai.capabilityApply"));

        fireEvent.click(screen.getByRole("button", { name: i18n.t("smartEditor.ai.close") }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });
});
