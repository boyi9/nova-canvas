import { describe, expect, it } from "vitest";

import {
    buildConnectionPathD,
    buildConnectionPreviewPathD,
    getAnchorNormal,
    getAnchorPoint,
    isCanvasAnchorSide,
    isCanvasConnectionRouting,
    pickConnectionAnchor,
    resolveConnectionAnchors,
    resolveConnectionCreationAnchors,
    resolveConnectionRouting,
} from "./connection-geometry";

const box = (x: number, y: number, width = 100, height = 50) => ({ position: { x, y }, width, height });

describe("anchor geometry", () => {
    it("places anchors at the midpoint of each side", () => {
        const node = box(10, 20, 100, 60);
        expect(getAnchorPoint(node, "left")).toEqual({ x: 10, y: 50 });
        expect(getAnchorPoint(node, "right")).toEqual({ x: 110, y: 50 });
        expect(getAnchorPoint(node, "top")).toEqual({ x: 60, y: 20 });
        expect(getAnchorPoint(node, "bottom")).toEqual({ x: 60, y: 80 });
    });

    it("returns outward unit normals", () => {
        expect(getAnchorNormal("left")).toEqual({ x: -1, y: 0 });
        expect(getAnchorNormal("right")).toEqual({ x: 1, y: 0 });
        expect(getAnchorNormal("top")).toEqual({ x: 0, y: -1 });
        expect(getAnchorNormal("bottom")).toEqual({ x: 0, y: 1 });
    });

    it("validates anchor and routing values", () => {
        expect(isCanvasAnchorSide("left")).toBe(true);
        expect(isCanvasAnchorSide("middle")).toBe(false);
        expect(isCanvasConnectionRouting("orthogonal")).toBe(true);
        expect(isCanvasConnectionRouting("curved")).toBe(false);
    });
});

describe("connection defaults", () => {
    it("falls back to the legacy right-to-left bezier", () => {
        expect(resolveConnectionAnchors({})).toEqual({ fromAnchor: "right", toAnchor: "left" });
        expect(resolveConnectionRouting({})).toBe("bezier");
    });

    it("keeps explicit values and ignores malformed ones", () => {
        expect(resolveConnectionAnchors({ fromAnchor: "top", toAnchor: "bottom" })).toEqual({ fromAnchor: "top", toAnchor: "bottom" });
        expect(resolveConnectionAnchors({ fromAnchor: "middle" as never, toAnchor: "left" })).toEqual({ fromAnchor: "right", toAnchor: "left" });
        expect(resolveConnectionRouting({ routing: "straight" })).toBe("straight");
        expect(resolveConnectionRouting({ routing: "wavy" as never })).toBe("bezier");
    });
});

describe("pickConnectionAnchor", () => {
    it("picks horizontal sides when the horizontal delta dominates", () => {
        const from = box(0, 0);
        const to = box(300, 10);
        expect(pickConnectionAnchor(from, to, "from")).toBe("right");
        expect(pickConnectionAnchor(from, to, "to")).toBe("left");
    });

    it("picks vertical sides when the vertical delta dominates", () => {
        const from = box(0, 0);
        const to = box(10, 300);
        expect(pickConnectionAnchor(from, to, "from")).toBe("bottom");
        expect(pickConnectionAnchor(from, to, "to")).toBe("top");
    });

    it("faces the opposite direction when the target is to the left/top", () => {
        const from = box(300, 300);
        const to = box(0, 0);
        expect(pickConnectionAnchor(from, to, "from")).toBe("left");
        expect(pickConnectionAnchor(from, to, "to")).toBe("right");
    });
});

describe("resolveConnectionCreationAnchors", () => {
    const from = { ...box(0, 0), id: "a" };
    const to = { ...box(300, 0), id: "b" };

    it("auto-faces both ends when no handle side is supplied", () => {
        expect(resolveConnectionCreationAnchors(from, to, "a")).toEqual({ fromAnchor: "right", toAnchor: "left" });
    });

    it("honors the dragged side on the dragged end", () => {
        expect(resolveConnectionCreationAnchors(from, to, "a", "top")).toEqual({ fromAnchor: "top", toAnchor: "left" });
        expect(resolveConnectionCreationAnchors(from, to, "b", "bottom")).toEqual({ fromAnchor: "right", toAnchor: "bottom" });
    });
});

describe("buildConnectionPathD", () => {
    const from = box(0, 0);
    const to = box(200, 100);

    it("renders a straight line between anchors", () => {
        expect(buildConnectionPathD(from, to, "right", "left", "straight")).toBe("M 100 25 L 200 125");
    });

    it("keeps the legacy curvature for right-to-left bezier edges", () => {
        expect(buildConnectionPathD(from, to, "right", "left", "bezier")).toBe("M 100 25 C 150 25, 150 125, 200 125");
    });

    it("uses anchor normals for non-legacy bezier edges", () => {
        expect(buildConnectionPathD(from, to, "bottom", "top", "bezier")).toBe("M 50 50 C 50 132.46, 250 17.54, 250 100");
    });

    it("routes orthogonal edges with outward stubs and two mid elbows", () => {
        const path = buildConnectionPathD(from, to, "right", "right", "orthogonal");
        expect(path).toBe("M 100 25 L 124 25 L 224 25 L 224 125 L 324 125 L 300 125");
    });

    it("routes mixed orthogonal edges with a single corner", () => {
        const path = buildConnectionPathD(from, to, "right", "top", "orthogonal");
        expect(path).toBe("M 100 25 L 124 25 L 250 25 L 250 76 L 250 100");
    });
});

describe("buildConnectionPreviewPathD", () => {
    it("draws a straight dashed preview before snapping", () => {
        expect(buildConnectionPreviewPathD({ x: 0, y: 0 }, { x: 10, y: 10 })).toBe("M 0 0 L 10 10");
    });

    it("draws a bezier preview once both anchors are known", () => {
        expect(buildConnectionPreviewPathD({ x: 0, y: 0 }, { x: 10, y: 10 }, "right", "left")).toContain(" C ");
    });

    it("matches the saved curve for right-to-left previews so the line does not jump on drop", () => {
        const from = box(0, 0);
        const to = box(240, 0);
        const preview = buildConnectionPreviewPathD(getAnchorPoint(from, "right"), getAnchorPoint(to, "left"), "right", "left");
        expect(preview).toBe(buildConnectionPathD(from, to, "right", "left", "bezier"));
    });
});
