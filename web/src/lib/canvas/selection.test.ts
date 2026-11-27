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

    it("treats node bounds as half-open intervals at the marquee edges", () => {
        const target = [node("a", 10, 10)];
        const hit = (x1: number, y1: number, x2: number, y2: number) => selectionAfterMarquee(target, normalizeWorldRect(x1, y1, x2, y2), false).has("a");

        // 水平方向：选框边缘恰好贴到节点边缘不算命中，进入 0.5 世界单位即命中。
        expect(hit(0, 0, 10, 90)).toBe(false);
        expect(hit(0, 0, 10.5, 90)).toBe(true);
        expect(hit(110, 0, 200, 90)).toBe(false);
        expect(hit(109.5, 0, 200, 90)).toBe(true);
        // 垂直方向同理。
        expect(hit(0, 0, 200, 10)).toBe(false);
        expect(hit(0, 0, 200, 10.5)).toBe(true);
        expect(hit(0, 90, 200, 200)).toBe(false);
        expect(hit(0, 89.5, 200, 200)).toBe(true);
        // 包含、内含与完全在外。
        expect(hit(0, 0, 200, 200)).toBe(true);
        expect(hit(50, 50, 60, 60)).toBe(true);
        expect(hit(111, 111, 200, 200)).toBe(false);
        // 零尺寸选框：落在节点内部算命中，落在边缘不算。
        expect(hit(50, 50, 50, 50)).toBe(true);
        expect(hit(10, 10, 10, 10)).toBe(false);
    });

    it("selects the same nodes for reverse drags as for forward drags", () => {
        const forward = selectionAfterMarquee(nodes, normalizeWorldRect(0, 0, 300, 150), false);
        const reverse = selectionAfterMarquee(nodes, normalizeWorldRect(300, 150, 0, 0), false);
        expect([...reverse].sort()).toEqual([...forward].sort());
    });
});

describe("selection accuracy", () => {
    // mulberry32 确定性伪随机，保证用例可复现。
    function mulberry32(seed: number) {
        return () => {
            seed |= 0;
            seed = (seed + 0x6d2b79f5) | 0;
            let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    /** 独立参考实现：逐轴半开区间相交，与被测代码不同写法。 */
    function referenceHits(rect: { x: number; y: number; width: number; height: number }, n: { position: { x: number; y: number }; width: number; height: number }) {
        return Math.max(rect.x, n.position.x) < Math.min(rect.x + rect.width, n.position.x + n.width) && Math.max(rect.y, n.position.y) < Math.min(rect.y + rect.height, n.position.y + n.height);
    }

    it("hits every node decision correctly across 500 randomized marquees (accuracy 100%)", () => {
        const random = mulberry32(20261121);
        const rand = (min: number, max: number) => min + random() * (max - min);

        let decisions = 0;
        let correct = 0;
        for (let i = 0; i < 500; i++) {
            const nodes = Array.from({ length: 8 }, (_, j) => node(`n${j}`, rand(-200, 200), rand(-200, 200), rand(1, 200), rand(1, 200)));
            const rect = normalizeWorldRect(rand(-300, 300), rand(-300, 300), rand(-300, 300), rand(-300, 300));

            const selected = selectionAfterMarquee(nodes, rect, false);
            const additive = selectionAfterMarquee(nodes, rect, true, ["seed"]);
            const expected = new Set(nodes.filter((n) => referenceHits(rect, n)).map((n) => n.id));

            for (const n of nodes) {
                decisions += 1;
                if (selected.has(n.id) === expected.has(n.id)) correct += 1;
                // 叠加模式 = 起手已选集合与命中集合的并集。
                decisions += 1;
                if (additive.has(n.id) === (expected.has(n.id) || n.id === "seed")) correct += 1;
            }
        }
        expect(decisions).toBe(8000);
        expect(correct / decisions).toBe(1);
    });
});
