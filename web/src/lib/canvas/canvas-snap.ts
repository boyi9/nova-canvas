/**
 * 拖拽时的网格与智能参考线吸附。
 *
 * 坐标全部使用世界单位；threshold 由调用方按当前缩放折算成世界单位，
 * 从而保证“屏幕像素级”的吸附手感不随缩放变化。
 */

export const CANVAS_GRID_SIZE = 48;
export const CANVAS_SNAP_SCREEN_THRESHOLD = 8;

export type CanvasSnapGuides = {
    vertical: number[];
    horizontal: number[];
};

export type CanvasSnapBox = {
    position: { x: number; y: number };
    width: number;
    height: number;
};

export type CanvasSnapAxis = "x" | "y";

type SnapCandidate = {
    value: number;
    priority: number;
};

type SnapAxisResult = {
    delta: number;
    guides: number[];
};

export type SnapNodeMovementInput = {
    moving: CanvasSnapBox[];
    staticNodes: CanvasSnapBox[];
    dx: number;
    dy: number;
    gridSize?: number;
    /** 屏幕像素阈值；函数内部使用世界单位。 */
    threshold?: number;
    enableGrid?: boolean;
    enableGuides?: boolean;
};

export type SnapNodeMovementResult = {
    dx: number;
    dy: number;
    guides: CanvasSnapGuides;
};

function boundsOf(boxes: CanvasSnapBox[]) {
    return boxes.reduce(
        (acc, box) => ({
            left: Math.min(acc.left, box.position.x),
            top: Math.min(acc.top, box.position.y),
            right: Math.max(acc.right, box.position.x + box.width),
            bottom: Math.max(acc.bottom, box.position.y + box.height),
        }),
        { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity },
    );
}

function nearestGrid(value: number, gridSize: number) {
    return Math.round(value / gridSize) * gridSize;
}

function dedupeSorted(values: number[]) {
    return [...new Set(values.map((value) => Number(value.toFixed(3))))].sort((a, b) => a - b);
}

function snapAxis(rawValues: number[], candidates: SnapCandidate[], rawDelta: number, threshold: number): SnapAxisResult {
    let best: { delta: number; value: number; priority: number } | null = null;
    for (const rawValue of rawValues) {
        for (const candidate of candidates) {
            const delta = candidate.value - rawValue;
            if (Math.abs(delta) > threshold) continue;
            if (!best || Math.abs(delta) < Math.abs(best.delta) || (Math.abs(delta) === Math.abs(best.delta) && candidate.priority < best.priority)) {
                best = { delta, value: candidate.value, priority: candidate.priority };
            }
        }
    }

    if (!best) return { delta: rawDelta, guides: [] };
    return { delta: rawDelta + best.delta, guides: [best.value] };
}

/**
 * 对整体移动做吸附：
 * - 智能参考线对齐到静止图元的边/中心；
 * - 网格吸附对齐到移动包围盒的边/中心最近的网格线；
 * - 两类候选同时参与，距离相同的时候参考线优先。
 */
export function snapNodeMovement({ moving, staticNodes, dx, dy, gridSize = CANVAS_GRID_SIZE, threshold = CANVAS_SNAP_SCREEN_THRESHOLD, enableGrid = true, enableGuides = true }: SnapNodeMovementInput): SnapNodeMovementResult {
    const empty: CanvasSnapGuides = { vertical: [], horizontal: [] };
    if (!moving.length || !Number.isFinite(dx) || !Number.isFinite(dy)) return { dx, dy, guides: empty };

    const safeGridSize = Number.isFinite(gridSize) && gridSize > 0 ? gridSize : CANVAS_GRID_SIZE;
    const safeThreshold = Number.isFinite(threshold) && threshold >= 0 ? threshold : CANVAS_SNAP_SCREEN_THRESHOLD;
    const rawBounds = boundsOf(moving);
    const rawX = [rawBounds.left + dx, rawBounds.right + dx, (rawBounds.left + rawBounds.right) / 2 + dx];
    const rawY = [rawBounds.top + dy, rawBounds.bottom + dy, (rawBounds.top + rawBounds.bottom) / 2 + dy];

    const verticalCandidates: SnapCandidate[] = [];
    const horizontalCandidates: SnapCandidate[] = [];
    if (enableGuides) {
        staticNodes.forEach((node) => {
            verticalCandidates.push({ value: node.position.x, priority: 0 }, { value: node.position.x + node.width / 2, priority: 0 }, { value: node.position.x + node.width, priority: 0 });
            horizontalCandidates.push({ value: node.position.y, priority: 0 }, { value: node.position.y + node.height / 2, priority: 0 }, { value: node.position.y + node.height, priority: 0 });
        });
    }
    if (enableGrid) {
        rawX.forEach((value) => verticalCandidates.push({ value: nearestGrid(value, safeGridSize), priority: 1 }));
        rawY.forEach((value) => horizontalCandidates.push({ value: nearestGrid(value, safeGridSize), priority: 1 }));
    }

    const vertical = snapAxis(rawX, verticalCandidates, dx, safeThreshold);
    const horizontal = snapAxis(rawY, horizontalCandidates, dy, safeThreshold);

    return {
        dx: vertical.delta,
        dy: horizontal.delta,
        guides: {
            vertical: enableGuides ? dedupeSorted(vertical.guides) : [],
            horizontal: enableGuides ? dedupeSorted(horizontal.guides) : [],
        },
    };
}
