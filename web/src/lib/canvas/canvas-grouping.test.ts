import { describe, expect, it } from "vitest";

import { groupCanvasNodes, ungroupCanvasNodes } from "./canvas-grouping";
import { CanvasNodeType, type CanvasNodeData } from "@/types/canvas";

const node = (id: string, x: number, y: number): CanvasNodeData => ({ id, type: CanvasNodeType.Rectangle, title: id, position: { x, y }, width: 100, height: 80 });
const group = (id: string, x: number, y: number): CanvasNodeData => ({ id, type: CanvasNodeType.Group, title: "Group", position: { x, y }, width: 400, height: 300 });

describe("groupCanvasNodes", () => {
    it("wraps selected nodes in a group fitted to their bounds", () => {
        const result = groupCanvasNodes([node("a", 10, 20), node("b", 80, 60)], new Set(["a", "b"]), "group-1", "Group");
        expect(result).not.toBeNull();
        const groupNode = result!.nodes.find((item) => item.id === "group-1");
        expect(groupNode?.type).toBe(CanvasNodeType.Group);
        expect(groupNode?.position).toEqual({ x: 10, y: 20 });
        expect(groupNode?.width).toBe(170);
        expect(groupNode?.height).toBe(120);
        expect(result!.nodes.filter((item) => item.metadata?.groupId === "group-1")).toHaveLength(2);
    });

    it("requires at least two non-group nodes", () => {
        expect(groupCanvasNodes([node("a", 0, 0)], new Set(["a"]), "group-1", "Group")).toBeNull();
        expect(groupCanvasNodes([group("g", 0, 0)], new Set(["g"]), "group-1", "Group")).toBeNull();
    });
});

describe("ungroupCanvasNodes", () => {
    const grouped = () => {
        const result = groupCanvasNodes([node("a", 10, 20), node("b", 80, 60)], new Set(["a", "b"]), "group-1", "Group");
        return result!.nodes;
    };

    it("removes a selected group and clears every child group id", () => {
        const result = ungroupCanvasNodes(grouped(), new Set(["group-1"]));
        expect(result?.nodes.some((node) => node.id === "group-1")).toBe(false);
        expect(result?.nodes.filter((node) => node.type === CanvasNodeType.Rectangle)).toHaveLength(2);
        expect(result?.nodes.every((node) => !node.metadata?.groupId)).toBe(true);
        expect(result?.selectedIds.has("a")).toBe(true);
        expect(result?.selectedIds.has("b")).toBe(true);
    });

    it("removes only the selected child from its group", () => {
        const result = ungroupCanvasNodes(grouped(), new Set(["a"]));
        const nextA = result?.nodes.find((node) => node.id === "a");
        const nextB = result?.nodes.find((node) => node.id === "b");
        expect(result?.nodes.some((node) => node.id === "group-1")).toBe(true);
        expect(nextA?.metadata?.groupId).toBeUndefined();
        expect(nextB?.metadata?.groupId).toBe("group-1");
        expect(result?.selectedIds.has("a")).toBe(true);
    });

    it("does nothing when no selected node belongs to a group", () => {
        expect(ungroupCanvasNodes([node("a", 0, 0)], new Set(["a"]))).toBeNull();
    });
});
