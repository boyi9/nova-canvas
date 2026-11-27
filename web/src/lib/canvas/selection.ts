/**
 * 选择交互的纯计算：点击选择、框选命中、选框归一化。
 * 节点位置使用画布世界坐标，位置是节点左上角。
 */

export type WorldRect = {
    x: number;
    y: number;
    width: number;
    height: number;
};

type SelectableNode = {
    id: string;
    position: { x: number; y: number };
    width: number;
    height: number;
};

/** 把框选起止点转成左上角 + 正宽高，反向拖拽也能得到正确矩形。 */
export function normalizeWorldRect(startX: number, startY: number, currentX: number, currentY: number): WorldRect {
    return {
        x: Math.min(startX, currentX),
        y: Math.min(startY, currentY),
        width: Math.abs(currentX - startX),
        height: Math.abs(currentY - startY),
    };
}

/** 选框与节点包围盒相交即命中；仅边缘接触不算命中。 */
export function worldRectIntersectsNode(rect: WorldRect, node: Pick<SelectableNode, "position" | "width" | "height">): boolean {
    return rect.x < node.position.x + node.width && rect.x + rect.width > node.position.x && rect.y < node.position.y + node.height && rect.y + rect.height > node.position.y;
}

/**
 * 点击后的选择集合：
 * - 无修饰键：未选中的节点变为单选，已选中的节点保持当前多选（便于直接拖动整组）；
 * - Shift/Ctrl/Meta：切换该节点的选中状态，保留其他节点。
 */
export function selectionAfterClick(current: ReadonlySet<string>, nodeId: string, additive: boolean): Set<string> {
    const next = new Set(current);
    if (additive) {
        if (next.has(nodeId)) next.delete(nodeId);
        else next.add(nodeId);
    } else if (!next.has(nodeId)) {
        next.clear();
        next.add(nodeId);
    }
    return next;
}

/** 框选后的选择集合：非叠加模式从空集开始，叠加模式保留起手时的已选节点。 */
export function selectionAfterMarquee(nodes: readonly SelectableNode[], rect: WorldRect, additive: boolean, initialSelected: Iterable<string> = []): Set<string> {
    const next = new Set(additive ? initialSelected : []);
    nodes.forEach((node) => {
        if (worldRectIntersectsNode(rect, node)) next.add(node.id);
    });
    return next;
}
