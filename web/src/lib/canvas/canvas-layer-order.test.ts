import { describe, expect, it } from "vitest";

import { reorderCanvasNodes } from "./canvas-layer-order";
import { CanvasNodeType, type CanvasNodeData } from "@/types/canvas";

const node = (id: string): CanvasNodeData => ({ id, type: CanvasNodeType.Rectangle, title: id, position: { x: 0, y: 0 }, width: 10, height: 10 });
const nodes = () => [node("a"), node("b"), node("c")];

describe("reorderCanvasNodes", () => {
    it("brings a node forward and rebuilds zIndex", () => {
        const next = reorderCanvasNodes(nodes(), new Set(["a"]), "forward");
        expect(next.map((item) => item.id)).toEqual(["b", "a", "c"]);
        expect(next.map((item) => item.zIndex)).toEqual([1, 2, 3]);
    });

    it("sends a node backward and rebuilds zIndex", () => {
        const next = reorderCanvasNodes(nodes(), new Set(["c"]), "backward");
        expect(next.map((item) => item.id)).toEqual(["a", "c", "b"]);
        expect(next.map((item) => item.zIndex)).toEqual([1, 2, 3]);
    });

    it("brings selected nodes to the front in their current relative order", () => {
        const next = reorderCanvasNodes(nodes(), new Set(["a", "c"]), "front");
        expect(next.map((item) => item.id)).toEqual(["b", "a", "c"]);
        expect(next.map((item) => item.zIndex)).toEqual([1, 2, 3]);
    });

    it("sends selected nodes to the back in their current relative order", () => {
        const next = reorderCanvasNodes(nodes(), new Set(["c", "a"]), "back");
        expect(next.map((item) => item.id)).toEqual(["a", "c", "b"]);
        expect(next.map((item) => item.zIndex)).toEqual([1, 2, 3]);
    });

    it("does nothing without selected nodes", () => {
        const current = nodes();
        expect(reorderCanvasNodes(current, new Set(), "front")).toEqual(current);
    });
});
