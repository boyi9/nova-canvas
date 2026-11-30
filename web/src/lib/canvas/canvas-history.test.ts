import { describe, expect, it } from "vitest";

import { CANVAS_HISTORY_COMMIT_DELAY, CANVAS_HISTORY_LIMIT, createCanvasHistoryStack, pushCanvasHistory, redoCanvasHistory, undoCanvasHistory } from "./canvas-history";

type Snapshot = { value: number };

const snapshot = (value: number): Snapshot => ({ value });

describe("pushCanvasHistory", () => {
    it("does not commit an unchanged current snapshot", () => {
        const last = snapshot(1);
        const stack = createCanvasHistoryStack<Snapshot>(last);
        const next = pushCanvasHistory(stack, last);
        expect(next).toEqual({ past: [], future: [], last });
    });

    it("moves last into past and clears future", () => {
        let stack = createCanvasHistoryStack<Snapshot>(snapshot(1));
        stack = pushCanvasHistory(stack, snapshot(2));
        stack = { ...stack, future: [snapshot(9)] };
        stack = pushCanvasHistory(stack, snapshot(3));

        expect(stack.past.map((item) => item.value)).toEqual([1, 2]);
        expect(stack.future).toEqual([]);
        expect(stack.last?.value).toBe(3);
    });

    it("bounds the past stack", () => {
        let stack = createCanvasHistoryStack<Snapshot>(snapshot(0));
        for (let value = 1; value <= CANVAS_HISTORY_LIMIT + 10; value += 1) {
            stack = pushCanvasHistory(stack, snapshot(value), stack.last, CANVAS_HISTORY_LIMIT);
        }
        expect(stack.past).toHaveLength(CANVAS_HISTORY_LIMIT);
        expect(stack.past[0]?.value).toBe(10);
        expect(stack.last?.value).toBe(CANVAS_HISTORY_LIMIT + 10);
    });

    it("handles 110 edits with 100 undo and 100 redo without leaking stale entries", () => {
        let stack = createCanvasHistoryStack<Snapshot>(snapshot(0));
        for (let value = 1; value <= CANVAS_HISTORY_LIMIT + 10; value += 1) {
            stack = pushCanvasHistory(stack, snapshot(value), stack.last, CANVAS_HISTORY_LIMIT);
        }
        expect(stack.past).toHaveLength(CANVAS_HISTORY_LIMIT);
        expect(stack.future).toHaveLength(0);

        for (let i = 0; i < CANVAS_HISTORY_LIMIT; i += 1) {
            const undone = undoCanvasHistory(stack);
            stack = undone.stack;
            expect(undone.entry).not.toBeNull();
        }
        expect(stack.past).toHaveLength(0);
        expect(stack.future).toHaveLength(CANVAS_HISTORY_LIMIT);
        expect(stack.last?.value).toBe(10);

        for (let i = 0; i < CANVAS_HISTORY_LIMIT; i += 1) {
            const redone = redoCanvasHistory(stack);
            stack = redone.stack;
            expect(redone.entry).not.toBeNull();
        }
        expect(stack.past).toHaveLength(CANVAS_HISTORY_LIMIT);
        expect(stack.future).toHaveLength(0);
        expect(stack.past[0]?.value).toBe(10);
        expect(stack.last?.value).toBe(CANVAS_HISTORY_LIMIT + 10);
        // 被上限淘汰的最旧编辑不能从任何分支复活。
        expect([...stack.past, stack.last].map((item) => item?.value)).not.toContain(9);
    });
});

describe("undo/redo", () => {
    it("moves entries between past and future", () => {
        let stack = createCanvasHistoryStack<Snapshot>(snapshot(1));
        stack = pushCanvasHistory(stack, snapshot(2));
        stack = pushCanvasHistory(stack, snapshot(3));

        const undone = undoCanvasHistory(stack);
        expect(undone.entry?.value).toBe(2);
        expect(undone.stack.past.map((item) => item.value)).toEqual([1]);
        expect(undone.stack.future.map((item) => item.value)).toEqual([3]);
        expect(undone.stack.last?.value).toBe(2);

        const redone = redoCanvasHistory(undone.stack);
        expect(redone.entry?.value).toBe(3);
        expect(redone.stack.past.map((item) => item.value)).toEqual([1, 2]);
        expect(redone.stack.future).toEqual([]);
        expect(redone.stack.last?.value).toBe(3);
    });

    it("is safe on empty stacks", () => {
        const stack = createCanvasHistoryStack<Snapshot>(null);
        expect(undoCanvasHistory(stack).entry).toBeNull();
        expect(redoCanvasHistory(stack).entry).toBeNull();
    });
});

describe("defaults", () => {
    it("keeps a bounded, responsive history", () => {
        expect(CANVAS_HISTORY_LIMIT).toBeGreaterThanOrEqual(100);
        expect(CANVAS_HISTORY_COMMIT_DELAY).toBeLessThanOrEqual(200);
    });
});
