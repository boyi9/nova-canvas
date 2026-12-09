import { Select } from "antd";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import { UIButton } from "@/components/ui";
import { CONNECTION_ANCHOR_SIDES, CONNECTION_ROUTINGS, resolveConnectionAnchors, resolveConnectionRouting } from "@/lib/canvas/connection-geometry";
import type { CanvasAnchorSide, CanvasConnection, CanvasConnectionRouting, Position } from "@/types/canvas";

type ConnectionToolbarPatch = Partial<Pick<CanvasConnection, "fromAnchor" | "toAnchor" | "routing">>;

/**
 * 选中连线后的浮动编辑条：两端锚点、路径样式、删除。
 *
 * 定位使用屏幕坐标（与节点悬浮工具条一致），因此不受画布缩放影响；
 * 它浮在画布之上，所有指针事件都在这里拦截，避免触发画布平移、框选或取消选择。
 */
export function ConnectionToolbar({ connection, position, onChange, onDelete }: { connection: CanvasConnection; position: Position; onChange: (patch: ConnectionToolbarPatch) => void; onDelete: () => void }) {
    const { t } = useTranslation();
    const { fromAnchor, toAnchor } = resolveConnectionAnchors(connection);
    const routing = resolveConnectionRouting(connection);
    const anchorOptions = CONNECTION_ANCHOR_SIDES.map((side) => ({ value: side, label: t(`canvas.connections.anchor.${side}`) }));
    const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();

    return (
        <div
            role="toolbar"
            aria-label={t("canvas.connections.style")}
            data-testid="canvas-connection-toolbar"
            data-connection-id={connection.id}
            className="absolute z-[75] flex h-11 -translate-x-1/2 -translate-y-full items-center gap-1.5 rounded-[16px] border border-black/10 bg-white px-2 text-[13px] text-[#242529] shadow-[0_8px_28px_rgba(15,23,42,.12)]"
            style={{ left: position.x, top: position.y }}
            onMouseDown={stop}
            onPointerDown={stop}
            onClick={stop}
            onDoubleClick={stop}
            onContextMenu={(event) => {
                event.preventDefault();
                event.stopPropagation();
            }}
            onWheel={stop}
        >
            <div className="flex items-center gap-1" data-testid="connection-from-anchor">
                <span className="text-[11px] text-black/45">{t("canvas.connections.from")}</span>
                <Select size="small" variant="borderless" value={fromAnchor} onChange={(value) => onChange({ fromAnchor: value as CanvasAnchorSide })} options={anchorOptions} style={{ width: 58 }} popupMatchSelectWidth={false} />
            </div>

            <div className="flex items-center gap-1" data-testid="connection-to-anchor">
                <span className="text-[11px] text-black/45">{t("canvas.connections.to")}</span>
                <Select size="small" variant="borderless" value={toAnchor} onChange={(value) => onChange({ toAnchor: value as CanvasAnchorSide })} options={anchorOptions} style={{ width: 58 }} popupMatchSelectWidth={false} />
            </div>

            <div className="mx-0.5 h-5 w-px bg-black/10" />

            <div className="flex items-center gap-0.5" role="group" aria-label={t("canvas.connections.style")}>
                {CONNECTION_ROUTINGS.map((option) => {
                    const active = routing === option;
                    return (
                        <UIButton
                            key={option}
                            size="xs"
                            variant={active ? "primary" : "ghost"}
                            aria-pressed={active}
                            data-routing-option={option}
                            className={active ? undefined : "text-[#242529]/70 hover:bg-black/5 hover:text-[#242529]"}
                            onClick={() => onChange({ routing: option as CanvasConnectionRouting })}
                        >
                            {t(`canvas.connections.routing.${option}`)}
                        </UIButton>
                    );
                })}
            </div>

            <div className="mx-0.5 h-5 w-px bg-black/10" />

            <UIButton size="icon" variant="ghost" aria-label={t("canvas.connections.delete")} title={t("canvas.connections.delete")} className="size-8 text-black/45 hover:bg-[var(--nova-danger-dim)] hover:text-[var(--nova-danger)]" onClick={onDelete}>
                <Trash2 className="size-4" />
            </UIButton>
        </div>
    );
}
