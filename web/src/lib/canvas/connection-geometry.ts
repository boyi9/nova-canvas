/**
 * 连线几何：锚点定义 + 路径生成。
 *
 * 锚点固定在节点四条边的中点，渲染时按节点实时位置计算；连线只持久化
 * 「哪条边」而不是绝对坐标，节点移动/缩放后无需迁移数据。
 */

import type { CanvasAnchorSide, CanvasConnection, CanvasConnectionRouting, CanvasNodeData } from "@/types/canvas";

export type ConnectionPoint = {
    x: number;
    y: number;
};

export const CONNECTION_ANCHOR_SIDES: CanvasAnchorSide[] = ["left", "right", "top", "bottom"];
export const CONNECTION_ROUTINGS: CanvasConnectionRouting[] = ["bezier", "straight", "orthogonal"];

/** 未指定锚点时保持旧项目行为：右侧出、左侧入。 */
export const DEFAULT_FROM_ANCHOR: CanvasAnchorSide = "right";
export const DEFAULT_TO_ANCHOR: CanvasAnchorSide = "left";
export const DEFAULT_CONNECTION_ROUTING: CanvasConnectionRouting = "bezier";

/** 直角折线离开/进入节点时的固定短边长度（世界坐标）。 */
const ORTHOGONAL_STUB = 24;
const MIN_BEZIER_OFFSET = 48;

export function isCanvasAnchorSide(value: unknown): value is CanvasAnchorSide {
    return typeof value === "string" && (CONNECTION_ANCHOR_SIDES as string[]).includes(value);
}

export function isCanvasConnectionRouting(value: unknown): value is CanvasConnectionRouting {
    return typeof value === "string" && (CONNECTION_ROUTINGS as string[]).includes(value);
}

type NodeBox = Pick<CanvasNodeData, "position" | "width" | "height">;
type IdentifiedNodeBox = NodeBox & { id: string };

export function getAnchorPoint(node: NodeBox, side: CanvasAnchorSide): ConnectionPoint {
    const { x, y } = node.position;
    switch (side) {
        case "left":
            return { x, y: y + node.height / 2 };
        case "top":
            return { x: x + node.width / 2, y };
        case "bottom":
            return { x: x + node.width / 2, y: y + node.height };
        case "right":
        default:
            return { x: x + node.width, y: y + node.height / 2 };
    }
}

/** 锚点朝外的单位法向量，用于贝塞尔控制点与直角短边方向。 */
export function getAnchorNormal(side: CanvasAnchorSide): ConnectionPoint {
    switch (side) {
        case "left":
            return { x: -1, y: 0 };
        case "top":
            return { x: 0, y: -1 };
        case "bottom":
            return { x: 0, y: 1 };
        case "right":
        default:
            return { x: 1, y: 0 };
    }
}

/** 读取连线锚点，非法/缺失值回落到旧项目默认（右→左）。 */
export function resolveConnectionAnchors(connection: Pick<CanvasConnection, "fromAnchor" | "toAnchor">): { fromAnchor: CanvasAnchorSide; toAnchor: CanvasAnchorSide } {
    return {
        fromAnchor: isCanvasAnchorSide(connection.fromAnchor) ? connection.fromAnchor : DEFAULT_FROM_ANCHOR,
        toAnchor: isCanvasAnchorSide(connection.toAnchor) ? connection.toAnchor : DEFAULT_TO_ANCHOR,
    };
}

export function resolveConnectionRouting(connection: Pick<CanvasConnection, "routing">): CanvasConnectionRouting {
    return isCanvasConnectionRouting(connection.routing) ? connection.routing : DEFAULT_CONNECTION_ROUTING;
}

/**
 * 按两节点相对位置自动挑选锚点：主方向（水平/垂直）决定边。
 * role=from 是「离开源节点」的边，role=to 是「进入目标节点」的边。
 */
export function pickConnectionAnchor(fromNode: NodeBox, toNode: NodeBox, role: "from" | "to"): CanvasAnchorSide {
    const fromCenter = { x: fromNode.position.x + fromNode.width / 2, y: fromNode.position.y + fromNode.height / 2 };
    const toCenter = { x: toNode.position.x + toNode.width / 2, y: toNode.position.y + toNode.height / 2 };
    const dx = toCenter.x - fromCenter.x;
    const dy = toCenter.y - fromCenter.y;
    const horizontal = Math.abs(dx) >= Math.abs(dy);

    if (role === "from") {
        if (horizontal) return dx >= 0 ? "right" : "left";
        return dy >= 0 ? "bottom" : "top";
    }
    if (horizontal) return dx >= 0 ? "left" : "right";
    return dy >= 0 ? "top" : "bottom";
}

/**
 * 新连线写入时解析两端锚点：
 * - 默认两端都朝向对方（pickConnectionAnchor）；
 * - 用户从某个锚点起拖时，该节点保留用户选中的边，另一端自动朝向它。
 */
export function resolveConnectionCreationAnchors(fromNode: IdentifiedNodeBox, toNode: IdentifiedNodeBox, draggedNodeId: string, draggedAnchor?: CanvasAnchorSide): { fromAnchor: CanvasAnchorSide; toAnchor: CanvasAnchorSide } {
    let fromAnchor = pickConnectionAnchor(fromNode, toNode, "from");
    let toAnchor = pickConnectionAnchor(fromNode, toNode, "to");
    if (draggedAnchor) {
        if (draggedNodeId === fromNode.id) fromAnchor = draggedAnchor;
        else if (draggedNodeId === toNode.id) toAnchor = draggedAnchor;
    }
    return { fromAnchor, toAnchor };
}

function format(value: number): string {
    return String(Math.round(value * 100) / 100);
}

function pointTo(point: ConnectionPoint): string {
    return `${format(point.x)} ${format(point.y)}`;
}

function buildLinePath(points: ConnectionPoint[]): string {
    const [start, ...rest] = points;
    return `M ${pointTo(start)}${rest.map((point) => ` L ${pointTo(point)}`).join("")}`;
}

function buildBezierPath(start: ConnectionPoint, startNormal: ConnectionPoint, end: ConnectionPoint, endNormal: ConnectionPoint): string {
    const distance = Math.hypot(end.x - start.x, end.y - start.y);
    const offset = Math.max(distance * 0.4, MIN_BEZIER_OFFSET);
    const c1 = { x: start.x + startNormal.x * offset, y: start.y + startNormal.y * offset };
    const c2 = { x: end.x + endNormal.x * offset, y: end.y + endNormal.y * offset };
    return `M ${pointTo(start)} C ${pointTo(c1)}, ${pointTo(c2)}, ${pointTo(end)}`;
}

/** 旧项目默认「右→左」曲率公式；预览与落库共用，避免拖拽松手时形状跳变。 */
function buildLegacyBezierPath(start: ConnectionPoint, end: ConnectionPoint): string {
    const curvature = Math.max(Math.abs(end.x - start.x) * 0.5, 50);
    return `M ${pointTo(start)} C ${format(start.x + curvature)} ${format(start.y)}, ${format(end.x - curvature)} ${format(end.y)}, ${pointTo(end)}`;
}

/** 直角折线：先沿锚点法向离开节点，再在两条短边的中间位置拐弯。 */
function buildOrthogonalPath(start: ConnectionPoint, startNormal: ConnectionPoint, end: ConnectionPoint, endNormal: ConnectionPoint): string {
    const startStub = { x: start.x + startNormal.x * ORTHOGONAL_STUB, y: start.y + startNormal.y * ORTHOGONAL_STUB };
    const endStub = { x: end.x + endNormal.x * ORTHOGONAL_STUB, y: end.y + endNormal.y * ORTHOGONAL_STUB };
    const points: ConnectionPoint[] = [start, startStub];
    const startHorizontal = startNormal.y === 0;
    const endHorizontal = endNormal.y === 0;

    if (startHorizontal && endHorizontal) {
        const midX = (startStub.x + endStub.x) / 2;
        points.push({ x: midX, y: startStub.y }, { x: midX, y: endStub.y });
    } else if (!startHorizontal && !endHorizontal) {
        const midY = (startStub.y + endStub.y) / 2;
        points.push({ x: startStub.x, y: midY }, { x: endStub.x, y: midY });
    } else if (startHorizontal) {
        points.push({ x: endStub.x, y: startStub.y });
    } else {
        points.push({ x: startStub.x, y: endStub.y });
    }

    points.push(endStub, end);
    return buildLinePath(points);
}

export function buildConnectionPathD(fromNode: NodeBox, toNode: NodeBox, fromAnchor: CanvasAnchorSide, toAnchor: CanvasAnchorSide, routing: CanvasConnectionRouting): string {
    const start = getAnchorPoint(fromNode, fromAnchor);
    const end = getAnchorPoint(toNode, toAnchor);

    if (routing === "straight") return buildLinePath([start, end]);

    if (routing === "orthogonal") return buildOrthogonalPath(start, getAnchorNormal(fromAnchor), end, getAnchorNormal(toAnchor));

    const startNormal = getAnchorNormal(fromAnchor);
    const endNormal = getAnchorNormal(toAnchor);
    // 旧项目默认「右→左」保持原曲率公式，避免存量连线视觉回退。
    if (fromAnchor === "right" && toAnchor === "left") return buildLegacyBezierPath(start, end);
    return buildBezierPath(start, startNormal, end, endNormal);
}

/** 拖拽中的预览线：未吸附目标时画直线，吸附后按锚点画虚线贝塞尔（右→左与落库同形）。 */
export function buildConnectionPreviewPathD(start: ConnectionPoint, end: ConnectionPoint, startAnchor?: CanvasAnchorSide, endAnchor?: CanvasAnchorSide): string {
    if (!startAnchor || !endAnchor) return buildLinePath([start, end]);
    if (startAnchor === "right" && endAnchor === "left") return buildLegacyBezierPath(start, end);
    return buildBezierPath(start, getAnchorNormal(startAnchor), end, getAnchorNormal(endAnchor));
}
