import type { MouseEvent as ReactMouseEvent } from "react";

import { canvasThemes } from "@/lib/canvas-theme";
import { buildConnectionPathD, buildConnectionPreviewPathD, getAnchorPoint, pickConnectionAnchor, resolveConnectionAnchors, resolveConnectionRouting } from "@/lib/canvas/connection-geometry";
import { useThemeStore } from "@/stores/use-theme-store";
import type { CanvasConnection, CanvasNodeData, ConnectionHandle, Position } from "@/types/canvas";

export function ConnectionPath({
    connection,
    from,
    to,
    active,
    onSelect,
    onContextMenu,
}: {
    connection: CanvasConnection;
    from: CanvasNodeData;
    to: CanvasNodeData;
    active: boolean;
    onSelect: () => void;
    onContextMenu?: (event: ReactMouseEvent<SVGPathElement>) => void;
}) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const { fromAnchor, toAnchor } = resolveConnectionAnchors(connection);
    const routing = resolveConnectionRouting(connection);
    const pathD = buildConnectionPathD(from, to, fromAnchor, toAnchor, routing);

    return (
        <g>
            <path
                data-connection-id={connection.id}
                data-routing={routing}
                data-from-anchor={fromAnchor}
                data-to-anchor={toAnchor}
                d={pathD}
                stroke="transparent"
                strokeWidth="16"
                fill="none"
                style={{ cursor: "pointer", pointerEvents: "stroke" }}
                onClick={(event) => {
                    event.stopPropagation();
                    onSelect();
                }}
                onContextMenu={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onContextMenu?.(event);
                }}
            />
            <path
                d={pathD}
                stroke={active ? theme.node.activeStroke : theme.node.muted}
                strokeWidth={active ? 3 : 2}
                strokeOpacity={active ? 1 : 0.82}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                style={{ filter: active ? `drop-shadow(0 0 8px ${theme.node.activeStroke}66)` : undefined, pointerEvents: "none" }}
            />
        </g>
    );
}

export function ActiveConnectionPath({ node, handle, mouseWorld, target }: { node?: CanvasNodeData; handle: ConnectionHandle; mouseWorld: Position; target?: CanvasNodeData }) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    if (!node) return null;

    const dragAnchor = handle.anchor ?? (handle.handleType === "source" ? "right" : "left");

    if (!target) {
        const pathD = buildConnectionPreviewPathD(getAnchorPoint(node, dragAnchor), mouseWorld);
        return <path d={pathD} stroke={theme.node.activeStroke} strokeWidth="2" fill="none" strokeDasharray="5,5" strokeLinecap="round" />;
    }

    // 从 source 起拖：源节点用用户选中的锚点，目标节点自动朝向源；反过来同理。
    if (handle.handleType === "source") {
        const targetAnchor = pickConnectionAnchor(node, target, "to");
        const pathD = buildConnectionPreviewPathD(getAnchorPoint(node, dragAnchor), getAnchorPoint(target, targetAnchor), dragAnchor, targetAnchor);
        return <path d={pathD} stroke={theme.node.activeStroke} strokeWidth="2" fill="none" strokeDasharray="5,5" strokeLinecap="round" />;
    }

    const sourceAnchor = pickConnectionAnchor(target, node, "from");
    const pathD = buildConnectionPreviewPathD(getAnchorPoint(target, sourceAnchor), getAnchorPoint(node, dragAnchor), sourceAnchor, dragAnchor);
    return <path d={pathD} stroke={theme.node.activeStroke} strokeWidth="2" fill="none" strokeDasharray="5,5" strokeLinecap="round" />;
}
