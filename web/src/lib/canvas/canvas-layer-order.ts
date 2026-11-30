/**
 * 图层顺序操作。
 *
 * 节点数组顺序与 `zIndex` 同时维护：操作后重建连续 zIndex，
 * 渲染层直接读取显式 zIndex，持久化与导出不依赖隐式 DOM 顺序。
 */

import type { CanvasNodeData } from "@/types/canvas";

export type CanvasLayerOrder = "front" | "forward" | "backward" | "back";

function moveSelected(nodes: CanvasNodeData[], selectedIds: ReadonlySet<string>, order: CanvasLayerOrder): CanvasNodeData[] {
    const selected = nodes.filter((node) => selectedIds.has(node.id));
    const unselected = nodes.filter((node) => !selectedIds.has(node.id));
    if (!selected.length) return [...nodes];

    if (order === "front") return [...unselected, ...selected];
    if (order === "back") return [...selected, ...unselected];

    const result = [...nodes];
    const isSelected = (index: number) => selectedIds.has(result[index].id);
    if (order === "forward") {
        for (let index = result.length - 2; index >= 0; index -= 1) {
            if (!isSelected(index) || isSelected(index + 1)) continue;
            [result[index], result[index + 1]] = [result[index + 1], result[index]];
        }
    } else {
        for (let index = 1; index < result.length; index += 1) {
            if (!isSelected(index) || isSelected(index - 1)) continue;
            [result[index], result[index - 1]] = [result[index - 1], result[index]];
        }
    }
    return result;
}

/** 重建连续 zIndex；空画布保持原样。 */
export function reorderCanvasNodes(nodes: CanvasNodeData[], selectedIds: ReadonlySet<string>, order: CanvasLayerOrder): CanvasNodeData[] {
    if (!nodes.length || !selectedIds.size) return [...nodes];
    return moveSelected(nodes, selectedIds, order).map((node, index) => ({ ...node, zIndex: index + 1 }));
}

/** 当前选择是否包含可调整图层顺序的节点。 */
export function canReorderCanvasNodes(nodes: CanvasNodeData[], selectedIds: ReadonlySet<string>) {
    return nodes.some((node) => selectedIds.has(node.id));
}
