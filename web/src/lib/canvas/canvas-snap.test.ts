import { describe, expect, it } from "vitest";

import { snapNodeMovement } from "./canvas-snap";

const box = (x: number, y: number, width = 100, height = 80) => ({ position: { x, y }, width, height });

describe("snapNodeMovement", () => {
    const staticNode = box(100, 100, 200, 100);

    it("snaps moving edges and centers to smart guides", () => {
        const result = snapNodeMovement({
            moving: [box(400, 300)],
            staticNodes: [staticNode],
            dx: -296,
            dy: -190,
            threshold: 8,
        });

        expect(result.dx).toBe(-300);
        expect(result.dy).toBe(-190);
        expect(result.guides.vertical).toEqual([100]);
        expect(result.guides.horizontal).toEqual([150]);
    });

    it("snaps to nearby grid lines", () => {
        const result = snapNodeMovement({
            moving: [box(45, 94)],
            staticNodes: [],
            dx: 1,
            dy: 1,
            gridSize: 48,
            threshold: 8,
        });

        expect(result.dx).toBe(1);
        expect(result.dy).toBe(2);
        expect(result.guides.vertical).toEqual([96]);
        expect(result.guides.horizontal).toEqual([96]);
    });

    it("prefers smart guides when grid and guide are equally near", () => {
        const result = snapNodeMovement({
            moving: [box(98, 98)],
            staticNodes: [box(100, 100)],
            dx: 0,
            dy: 0,
            gridSize: 50,
            threshold: 4,
        });

        expect(result.dx).toBe(2);
        expect(result.dy).toBe(2);
        expect(result.guides.vertical).toEqual([100]);
        expect(result.guides.horizontal).toEqual([100]);
    });

    it("does not snap when guides and grid are disabled", () => {
        const result = snapNodeMovement({
            moving: [box(98, 98)],
            staticNodes: [box(100, 100)],
            dx: 3,
            dy: 4,
            enableGrid: false,
            enableGuides: false,
        });

        expect(result).toEqual({ dx: 3, dy: 4, guides: { vertical: [], horizontal: [] } });
    });
});
