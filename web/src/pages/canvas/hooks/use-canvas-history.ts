import { useCallback, useEffect, useRef, useState } from "react";

import { CANVAS_HISTORY_COMMIT_DELAY, CANVAS_HISTORY_LIMIT, type CanvasHistoryStack, createCanvasHistoryStack, pushCanvasHistory, redoCanvasHistory, undoCanvasHistory } from "@/lib/canvas/canvas-history";

type UseCanvasHistoryOptions<T> = {
    /** 当前文档快照；对象每次渲染都会重建，由 equals 判断是否真的变化。 */
    current: T | null;
    /** 项目尚未加载完成时不记录历史。 */
    active: boolean;
    /** 拖拽等连续交互期间暂停，结束时由状态变化自然提交。 */
    paused?: boolean;
    onApply: (entry: T) => void;
    equals: (a: T | null, b: T | null) => boolean;
    limit?: number;
    delay?: number;
};

type CanvasHistoryState = {
    canUndo: boolean;
    canRedo: boolean;
};

/** 把撤销/重做栈、防抖提交和应用期间抑制记录收敛到一个 React Hook。 */
export function useCanvasHistory<T>({ current, active, paused = false, onApply, equals, limit = CANVAS_HISTORY_LIMIT, delay = CANVAS_HISTORY_COMMIT_DELAY }: UseCanvasHistoryOptions<T>) {
    const currentRef = useRef<T | null>(current);
    const onApplyRef = useRef(onApply);
    const applyingRef = useRef(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const stackRef = useRef<CanvasHistoryStack<T>>(createCanvasHistoryStack<T>(null));
    const [historyState, setHistoryState] = useState<CanvasHistoryState>({ canUndo: false, canRedo: false });

    currentRef.current = current;
    onApplyRef.current = onApply;

    const syncState = useCallback(() => {
        setHistoryState({ canUndo: stackRef.current.past.length > 0, canRedo: stackRef.current.future.length > 0 });
    }, []);

    const resetHistory = useCallback((entry: T | null) => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        stackRef.current = createCanvasHistoryStack<T>(entry);
        applyingRef.current = false;
        setHistoryState({ canUndo: false, canRedo: false });
    }, []);

    useEffect(() => {
        if (!active || paused || applyingRef.current || !currentRef.current) return;

        const last = stackRef.current.last;
        if (equals(last, currentRef.current)) return;

        timerRef.current = setTimeout(
            () => {
                timerRef.current = null;
                const next = currentRef.current;
                if (!next) return;
                stackRef.current = pushCanvasHistory(stackRef.current, next, stackRef.current.last, limit);
                setHistoryState({ canUndo: stackRef.current.past.length > 0, canRedo: false });
            },
            Math.max(delay, 0),
        );

        return () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
                timerRef.current = null;
            }
        };
    }, [active, current, delay, equals, limit, paused]);

    const applyHistory = useCallback(
        (entry: T) => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
                timerRef.current = null;
            }
            applyingRef.current = true;
            onApplyRef.current(entry);
            setTimeout(() => {
                applyingRef.current = false;
                syncState();
            }, 0);
        },
        [syncState],
    );

    const undo = useCallback(() => {
        if (applyingRef.current) return;
        const result = undoCanvasHistory(stackRef.current);
        stackRef.current = result.stack;
        syncState();
        if (result.entry) applyHistory(result.entry);
    }, [applyHistory, syncState]);

    const redo = useCallback(() => {
        if (applyingRef.current) return;
        const result = redoCanvasHistory(stackRef.current);
        stackRef.current = result.stack;
        syncState();
        if (result.entry) applyHistory(result.entry);
    }, [applyHistory, syncState]);

    // 撤销/重做后等待 onApply 触发的文档状态提交完成，再解除抑制。
    useEffect(
        () => () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        },
        [],
    );

    return {
        historyState,
        historyRef: stackRef,
        resetHistory,
        undo,
        redo,
    };
}
