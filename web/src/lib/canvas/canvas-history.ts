/**
 * 画布历史栈纯计算。
 *
 * 历史项是完整文档快照；past/future 各自有界，避免长会话内存溢出。
 */

export const CANVAS_HISTORY_LIMIT = 100;
export const CANVAS_HISTORY_COMMIT_DELAY = 180;

export type CanvasHistoryStack<T> = {
    past: T[];
    future: T[];
    last: T | null;
};

export type CanvasHistoryOperation<T> = {
    stack: CanvasHistoryStack<T>;
    entry: T | null;
};

export function createCanvasHistoryStack<T>(last: T | null = null): CanvasHistoryStack<T> {
    return { past: [], future: [], last };
}

/** 当前快照与 last 相同则不提交；新快照提交后清空 future。 */
export function pushCanvasHistory<T>(stack: CanvasHistoryStack<T>, current: T, last: T | null = stack.last, limit = CANVAS_HISTORY_LIMIT): CanvasHistoryStack<T> {
    if (!last || current === last) return { past: [...stack.past], future: [...stack.future], last: current };
    const safeLimit = Math.max(limit, 1);
    const past = [...stack.past, last].slice(-safeLimit);
    return { past, future: [], last: current };
}

export function undoCanvasHistory<T>(stack: CanvasHistoryStack<T>): CanvasHistoryOperation<T> {
    const entry = stack.past[stack.past.length - 1];
    if (!entry) return { stack: { past: [...stack.past], future: [...stack.future], last: stack.last }, entry: null };
    const future = stack.last ? [...stack.future, stack.last] : [...stack.future];
    return {
        stack: { past: stack.past.slice(0, -1), future, last: entry },
        entry,
    };
}

export function redoCanvasHistory<T>(stack: CanvasHistoryStack<T>): CanvasHistoryOperation<T> {
    const entry = stack.future[stack.future.length - 1];
    if (!entry) return { stack: { past: [...stack.past], future: [...stack.future], last: stack.last }, entry: null };
    const past = stack.last ? [...stack.past, stack.last] : [...stack.past];
    return {
        stack: { past, future: stack.future.slice(0, -1), last: entry },
        entry,
    };
}
