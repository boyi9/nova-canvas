/**
 * 画布文档状态树。
 *
 * 撤销/重做与本地持久化都以这份快照为单位；viewport 属于文档状态，
 * 会单独防抖持久化，也按产品文档约定进入撤销/重做历史。
 */

import type { CanvasBackgroundMode } from "@/lib/canvas-theme";
import type { CanvasAssistantSession, CanvasConnection, CanvasNodeData, ViewportSize, ViewportTransform } from "@/types/canvas";
import { isCanvasAnchorSide, isCanvasConnectionRouting } from "./connection-geometry";
import { sanitizeViewport } from "./viewport";

export type CanvasDocumentSnapshot = {
    nodes: CanvasNodeData[];
    connections: CanvasConnection[];
    chatSessions: CanvasAssistantSession[];
    activeChatId: string | null;
    backgroundMode: CanvasBackgroundMode;
    showImageInfo: boolean;
    viewport: ViewportTransform;
};

/** 撤销/重做不记录 viewport：视口会随容器宽度程序化变化，单独防抖持久化。 */
export type CanvasHistorySnapshot = Omit<CanvasDocumentSnapshot, "viewport">;

export type CanvasDocumentLike = Partial<Omit<CanvasDocumentSnapshot, "activeChatId" | "viewport">> & {
    activeChatId?: string | null;
    viewport?: Partial<ViewportTransform> | null;
};

const BACKGROUND_MODES: CanvasBackgroundMode[] = ["dots", "lines", "blank"];

function asArray<T>(value: unknown): T[] {
    return Array.isArray(value) ? (value as T[]) : [];
}

function asStringOrNull(value: unknown): string | null {
    return typeof value === "string" && value.trim() ? value : null;
}

export function isCanvasBackgroundMode(value: unknown): value is CanvasBackgroundMode {
    return BACKGROUND_MODES.includes(value as CanvasBackgroundMode);
}

/** 校验保存视口时的容器尺寸；旧项目没有该字段时返回 null，走原有恢复路径。 */
export function sanitizeViewportSize(value: Partial<ViewportSize> | null | undefined): ViewportSize | null {
    if (typeof value?.width !== "number" || typeof value?.height !== "number" || !Number.isFinite(value.width) || !Number.isFinite(value.height)) return null;
    if (value.width <= 0 || value.height <= 0) return null;
    return { width: value.width, height: value.height };
}

/** 从项目数据/导入数据构造可安全使用的文档快照。 */
export function createCanvasDocumentSnapshot(document: CanvasDocumentLike = {}): CanvasDocumentSnapshot {
    return {
        nodes: asArray<CanvasNodeData>(document.nodes),
        connections: asArray<CanvasConnection>(document.connections),
        chatSessions: asArray<CanvasAssistantSession>(document.chatSessions),
        activeChatId: asStringOrNull(document.activeChatId),
        backgroundMode: isCanvasBackgroundMode(document.backgroundMode) ? document.backgroundMode : "lines",
        showImageInfo: document.showImageInfo === true,
        viewport: sanitizeViewport(document.viewport),
    };
}

/** viewport 是新建对象，但值相同即视为同一状态；文档快照比较不包含 viewport。 */
export function canvasViewportEquals(a: ViewportTransform | null, b: ViewportTransform | null): boolean {
    if (a === b) return true;
    if (!a || !b) return false;
    return a.x === b.x && a.y === b.y && a.k === b.k;
}

/** 撤销/重做只比较文档内容，不比较视口。 */
export function canvasHistorySnapshotEquals(a: CanvasHistorySnapshot | null, b: CanvasHistorySnapshot | null): boolean {
    if (a === b) return true;
    if (!a || !b) return false;
    return a.nodes === b.nodes && a.connections === b.connections && a.chatSessions === b.chatSessions && a.activeChatId === b.activeChatId && a.backgroundMode === b.backgroundMode && a.showImageInfo === b.showImageInfo;
}

/** 历史和持久化只比较同一结构的不同实例；数组用引用比较，避免高频输入下深比较。 */
export function canvasDocumentSnapshotEquals(a: CanvasDocumentSnapshot | null, b: CanvasDocumentSnapshot | null): boolean {
    if (a === b) return true;
    if (!a || !b) return false;
    return canvasHistorySnapshotEquals(a, b) && canvasViewportEquals(a.viewport, b.viewport);
}

/** 构造撤销/重做使用的文档快照（不含 viewport）。 */
export function createCanvasHistorySnapshot(document: CanvasDocumentLike = {}): CanvasHistorySnapshot {
    const { viewport: _viewport, ...history } = createCanvasDocumentSnapshot(document);
    return history;
}

/** 只保留结构合法的连线，并丢弃非法锚点/样式值；仅在加载/导入时调用，避免影响历史快照引用。 */
export function sanitizeConnections(value: unknown): CanvasConnection[] {
    return asArray<CanvasConnection>(value).flatMap((connection) => {
        if (!connection || typeof connection !== "object") return [];
        if (typeof connection.id !== "string" || !connection.id) return [];
        if (typeof connection.fromNodeId !== "string" || !connection.fromNodeId) return [];
        if (typeof connection.toNodeId !== "string" || !connection.toNodeId) return [];
        const next: CanvasConnection = { id: connection.id, fromNodeId: connection.fromNodeId, toNodeId: connection.toNodeId };
        if (isCanvasAnchorSide(connection.fromAnchor)) next.fromAnchor = connection.fromAnchor;
        if (isCanvasAnchorSide(connection.toAnchor)) next.toAnchor = connection.toAnchor;
        if (isCanvasConnectionRouting(connection.routing)) next.routing = connection.routing;
        return [next];
    });
}

/** 校验并修复持久化/导入的项目数据，不让坏数据直接进入状态树。 */
export function sanitizeCanvasProject<T extends { nodes?: unknown; connections?: unknown; chatSessions?: unknown; activeChatId?: unknown; backgroundMode?: unknown; showImageInfo?: unknown; viewport?: unknown; viewportSize?: unknown }>(project: T) {
    const document = createCanvasDocumentSnapshot(project as CanvasDocumentLike);
    return {
        ...project,
        ...document,
        connections: sanitizeConnections(document.connections),
    };
}

export function sanitizeCanvasProjects<T extends { nodes?: unknown; connections?: unknown; chatSessions?: unknown; activeChatId?: unknown; backgroundMode?: unknown; showImageInfo?: unknown; viewport?: unknown }>(projects: unknown): T[] {
    return asArray<T>(projects).map((project) => sanitizeCanvasProject(project) as T);
}
