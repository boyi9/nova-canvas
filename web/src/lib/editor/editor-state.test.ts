import { describe, expect, it } from "vitest";

import { buildImageFilter, buildImageStyle, buildImageTransform, buildTextStyle, clampNumber, DEFAULT_IMAGE_STATE, DEFAULT_TEXT_STATE, isImageStateDefault, isTextStateDefault, rotateImage } from "@/lib/editor/editor-state";

describe("editor-state helpers", () => {
    it("clamps numbers into range and rejects non-finite input", () => {
        expect(clampNumber(5, 0, 10)).toBe(5);
        expect(clampNumber(-1, 0, 10)).toBe(0);
        expect(clampNumber(99, 0, 10)).toBe(10);
        expect(clampNumber(Number.NaN, 2, 8)).toBe(2);
    });

    it("rotates images in 90 degree steps and normalizes to 0/90/180/270", () => {
        expect(rotateImage(0, 90)).toBe(90);
        expect(rotateImage(90, 90)).toBe(180);
        expect(rotateImage(270, 90)).toBe(0);
        expect(rotateImage(0, -90)).toBe(270);
        expect(rotateImage(270, -90)).toBe(180);
    });

    it("builds image transform and filter strings from state", () => {
        expect(buildImageTransform({ rotation: 0, flipH: false, flipV: false, zoom: 100 })).toBe("rotate(0deg) scale(1, 1)");
        expect(buildImageTransform({ rotation: 90, flipH: true, flipV: false, zoom: 150 })).toBe("rotate(90deg) scale(-1.5, 1.5)");
        expect(buildImageFilter({ brightness: 120, contrast: 80, saturation: 150 })).toBe("brightness(120%) contrast(80%) saturate(150%)");
        expect(buildImageStyle(DEFAULT_IMAGE_STATE)).toEqual({
            transform: "rotate(0deg) scale(1, 1)",
            filter: "brightness(100%) contrast(100%) saturate(100%)",
        });
    });

    it("clamps style values when building transform/filter", () => {
        expect(buildImageTransform({ rotation: 0, flipH: false, flipV: false, zoom: 999 })).toContain("scale(2, 2)");
        expect(buildImageFilter({ brightness: 0, contrast: 999, saturation: 999 })).toBe("brightness(50%) contrast(150%) saturate(200%)");
    });

    it("builds text style with clamped font size and line height", () => {
        const style = buildTextStyle(DEFAULT_TEXT_STATE);
        expect(style.color).toBe(DEFAULT_TEXT_STATE.color);
        expect(style.fontSize).toBe(`${DEFAULT_TEXT_STATE.fontSize}px`);
        expect(style.fontWeight).toBe(600);
        expect(style.fontStyle).toBe("normal");
        expect(style.textAlign).toBe("left");
        expect(style.lineHeight).toBe(DEFAULT_TEXT_STATE.lineHeight);

        const italicLight = buildTextStyle({ ...DEFAULT_TEXT_STATE, fontSize: 999, lineHeight: 0.1, bold: false, italic: true, align: "right" });
        expect(italicLight.fontSize).toBe("72px");
        expect(italicLight.lineHeight).toBe(1.2);
        expect(italicLight.fontWeight).toBe(400);
        expect(italicLight.fontStyle).toBe("italic");
        expect(italicLight.textAlign).toBe("right");
    });

    it("detects default states for reset button disablement", () => {
        expect(isTextStateDefault(DEFAULT_TEXT_STATE)).toBe(true);
        expect(isTextStateDefault({ ...DEFAULT_TEXT_STATE, bold: false })).toBe(false);
        expect(isImageStateDefault(DEFAULT_IMAGE_STATE)).toBe(true);
        expect(isImageStateDefault({ ...DEFAULT_IMAGE_STATE, rotation: 90 })).toBe(false);
    });
});
