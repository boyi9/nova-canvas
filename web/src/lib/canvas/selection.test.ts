import { describe, expect, it } from "vitest";

import { normalizeWorldRect, selectionAfterClick, selectionAfterMarquee, worldRectIntersectsNode } from "./selection";

const node = (id: string, x: number, y: number, width = 100, height = 80) => ({ id, position: { x, y }, width, height });

describe("normalizeWorldRect", () => {
    it("normalizes a top-left to bottom-right drag", () => {
        expect(normalizeWorldRect(10, 20, 60, 100)).toEqual({ x: 10, y: 20, width: 50, height: 80 });
    });

    it("normalizes a bottom-right to top-left drag", () => {
        expect(normalizeWorldRect(60, 100, 10, 20)).toEqual({ x: 10, y: 20, width: 50, height: 80 });
    });

    it("supports zero-size and single-axis drags", () => {
        expect(normalizeWorldRect(5, 5, 5, 5)).toEqual({ x: 5, y: 5, width: 0, height: 0 });
        expect(normalizeWorldRect(5, 5, 25, 5)).toEqual({ x: 5, y: 5, width: 20, height: 0 });
    });
});

describe("worldRectIntersectsNode", () => {
    const target = node("a", 10, 10);

    it("hits when the marquee overlaps the node interior", () => {
        expect(worldRectIntersectsNode({ x: 0, y: 0, width: 20, height: 20 }, target)).toBe(true);
        expect(worldRectIntersectsNode({ x: 100, y: 80, width: 50, height: 50 }, target)).toBe(true);
    });

    it("does not hit when only the edges touch", () => {
        expect(worldRectIntersectsNode({ x: 0, y: 0, width: 10, height: 10 }, target)).toBe(false);
        expect(worldRectIntersectsNode({ x: 110, y: 90, width: 20, height: 20 }, target)).toBe(false);
    });

    it("does not hit when the marquee is fully outside", () => {
        expect(worldRectIntersectsNode({ x: 0, y: 0, width: 5, height: 5 }, target)).toBe(false);
        expect(worldRectIntersectsNode({ x: 200, y: 200, width: 10, height: 10 }, target)).toBe(false);
    });
});

describe("selectionAfterClick", () => {
    it("replaces the selection for a plain click on an unselected node", () => {
        expect([...selectionAfterClick(new Set(["a", "b"]), "c", false)]).toEqual(["c"]);
    });

    it("keeps the current multi-selection when a selected node is clicked without modifiers", () => {
        expect([...selectionAfterClick(new Set(["a", "b"]), "a", false)]).toEqual(["a", "b"]);
    });

    it("toggles a node when additive", () => {
        expect([...selectionAfterClick(new Set(["a"]), "b", true)]).toEqual(["a", "b"]);
        expect([...selectionAfterClick(new Set(["a", "b"]), "a", true)]).toEqual(["b"]);
        expect([...selectionAfterClick(new Set(), "a", true)]).toEqual(["a"]);
    });
});

describe("selectionAfterMarquee", () => {
    const nodes = [node("a", 0, 0), node("b", 200, 0), node("c", 0, 200)];

    it("selects only intersecting nodes in non-additive mode", () => {
        const selected = selectionAfterMarquee(nodes, { x: -10, y: -10, width: 320, height: 100 }, false, ["c"]);
        expect([...selected]).toEqual(["a", "b"]);
    });

    it("keeps the initial selection in additive mode", () => {
        const selected = selectionAfterMarquee(nodes, { x: 0, y: 0, width: 50, height: 50 }, true, ["c"]);
        expect([...selected].sort()).toEqual(["a", "c"]);
    });

    it("returns an empty set when nothing intersects", () => {
        expect([...selectionAfterMarquee(nodes, { x: 500, y: 500, width: 10, height: 10 }, false)]).toEqual([]);
    });
});
