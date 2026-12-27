import { X } from "lucide-react";
import { Slider } from "antd";
import { useTranslation } from "react-i18next";

import { UIButton, UIColorPicker } from "@/components/ui";
import { canvasThemes } from "@/lib/canvas-theme";
import { useThemeStore } from "@/stores/use-theme-store";
import { CanvasNodeType, type CanvasNodeData, type CanvasNodeMetadata } from "@/types/canvas";
import { FILL_PRESETS, STROKE_PRESETS, resolveShapeStyle } from "./shape-geometry";

type ShapeStylePanelProps = {
    node: CanvasNodeData;
    onMetadataChange: (nodeId: string, patch: Partial<CanvasNodeMetadata>) => void;
    onClose: () => void;
};

// 预设色板统一从 shape-geometry 提供（UIColorPicker 弹层：点击即改、含自定义/无填充）。

function ColorField({ field, label, value, presets, onPick, onClear }: { field: "fill" | "stroke"; label: string; presets: string[]; value: string; onPick: (color: string) => void; onClear: () => void }) {
    const { t } = useTranslation();
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    return (
        <div className="min-w-0" data-color-field={field}>
            <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-medium" style={{ color: theme.node.muted }}>
                    {label}
                </span>
                <UIColorPicker value={value} onChange={(next) => (next === "none" ? onClear() : onPick(next))} presets={presets} allowNone noneValue="none" noneLabel={t("canvas.shape.none")} showValue={false} triggerTestId={`${field}-color-trigger`} />
            </div>
        </div>
    );
}

export function ShapeStylePanel({ node, onMetadataChange, onClose }: ShapeStylePanelProps) {
    const { t } = useTranslation();
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const isRectangle = node.type === CanvasNodeType.Rectangle;
    const style = resolveShapeStyle(node.metadata);

    return (
        <div
            data-testid="canvas-shape-style-panel"
            className="w-[360px] rounded-2xl border p-3 shadow-2xl backdrop-blur"
            style={{ background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.node.text }}
            onWheel={(event) => event.stopPropagation()}
            onMouseDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
        >
            <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{t("canvas.shape.title")}</span>
                <UIButton variant="ghost" type="button" className="grid size-7 place-items-center rounded-lg opacity-60 transition hover:bg-white/10 hover:opacity-100 p-0" onClick={onClose} aria-label={t("common.close")}>
                    <X className="size-4" />
                </UIButton>
            </div>

            <div className="flex flex-col gap-3">
                <ColorField field="fill" label={t("canvas.shape.fill")} value={style.fill} presets={FILL_PRESETS} onPick={(fill) => onMetadataChange(node.id, { fill })} onClear={() => onMetadataChange(node.id, { fill: "none" })} />
                <ColorField field="stroke" label={t("canvas.shape.stroke")} value={style.stroke} presets={STROKE_PRESETS} onPick={(stroke) => onMetadataChange(node.id, { stroke })} onClear={() => onMetadataChange(node.id, { stroke: "none" })} />

                <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-medium" style={{ color: theme.node.muted }}>
                        <span>{t("canvas.shape.strokeWidth")}</span>
                        <span>{style.strokeWidth}px</span>
                    </div>
                    <Slider min={0} max={16} step={0.5} value={style.strokeWidth} onChange={(strokeWidth) => onMetadataChange(node.id, { strokeWidth })} />
                </div>

                {isRectangle ? (
                    <div>
                        <div className="mb-1.5 flex items-center justify-between text-xs font-medium" style={{ color: theme.node.muted }}>
                            <span>{t("canvas.shape.cornerRadius")}</span>
                            <span>{style.cornerRadius}px</span>
                        </div>
                        <Slider min={0} max={120} step={1} value={style.cornerRadius} onChange={(cornerRadius) => onMetadataChange(node.id, { cornerRadius })} />
                    </div>
                ) : null}
            </div>

            <div className="mt-3 text-[11px] opacity-60">{t("canvas.shape.hint")}</div>
        </div>
    );
}
