/**
 * 多选节点的创建组和解除组。
 *
 * 当前分组是一层扁平分组：子节点通过 `metadata.groupId` 指向 Group 节点，
 * 不引入嵌套组，以匹配现有拖拽、删除和导入导出模型。
 */

import { CanvasNodeType, type CanvasNodeData } from "@/types/canvas";
import { nodeBounds } from "./canvas-node-geometry";

export type GroupSelectionResult = {
    nodes: CanvasNodeData[];
    groupId: string;
    groupedIds: string[];
};

/** 将非 Group 选中节点包进一个恰好包围选择范围的组节点。 */
export function groupCanvasNodes(nodes: CanvasNodeData[], selectedIds: ReadonlySet<string>, groupId: string, title: string): GroupSelectionResult | null {
    const selected = nodes.filter((node) => selectedIds.has(node.id) && node.type !== CanvasNodeType.Group);
    if (selected.length < 2) return null;

    const bounds = nodeBounds(selected);
    const groupNode: CanvasNodeData = {
        id: groupId,
        type: CanvasNodeType.Group,
        title,
        position: { x: bounds.left, y: bounds.top },
        width: Math.max(bounds.right - bounds.left, 1),
        height: Math.max(bounds.bottom - bounds.top, 1),
    };
    const groupedIds = new Set(selected.map((node) => node.id));
    const nextNodes = nodes.map((node) => (groupedIds.has(node.id) ? { ...node, metadata: { ...node.metadata, groupId } } : node));
    return { nodes: [groupNode, ...nextNodes], groupId, groupedIds: [...groupedIds] };
}

/** 解除选中组，或把选中子节点移出原组；返回仍应保持选中的节点。 */
export function ungroupCanvasNodes(nodes: CanvasNodeData[], selectedIds: ReadonlySet<string>) {
    const selectedGroups = new Set(nodes.filter((node) => selectedIds.has(node.id) && node.type === CanvasNodeType.Group).map((node) => node.id));
    const selectedGroupedIds = new Set(nodes.filter((node) => selectedIds.has(node.id) && node.metadata?.groupId).map((node) => node.id));
    if (!selectedGroups.size && !selectedGroupedIds.size) return null;

    const remainingIds = new Set(selectedIds);
    const nextNodes: CanvasNodeData[] = [];
    nodes.forEach((node) => {
        // 只移除组节点；组内子节点保留并清空 groupId。
        if (selectedGroups.has(node.id)) return;

        const groupId = node.metadata?.groupId;
        if (groupId && (selectedGroups.has(groupId) || selectedGroupedIds.has(node.id))) {
            const { groupId: _removedGroupId, ...metadata } = node.metadata || {};
            nextNodes.push({ ...node, metadata });
            remainingIds.add(node.id);
            return;
        }
        nextNodes.push(node);
    });

    // 只取消组时保留所有子节点；删除组节点时其子节点自然保留。
    const keptIds = new Set([...remainingIds].filter((id) => nextNodes.some((node) => node.id === id)));
    return { nodes: nextNodes, selectedIds: keptIds };
}
