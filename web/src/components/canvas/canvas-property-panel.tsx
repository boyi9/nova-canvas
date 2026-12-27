import { useState } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

import { PropertyPanel, PropertyPanelBody, PropertyPanelHeader, PropertyRow, PropertySection, UIButton, UIColorPicker, UIInput, UISlider } from "@/components/ui";
import { canvasThemes } from "@/lib/canvas-theme";
import { getNodeDefinition } from "@/lib/canvas/node-registry";
import { useThemeStore } from "@/stores/use-theme-store";
import { CanvasNodeType, type CanvasNodeData, type CanvasNodeMetadata, type Position } from "@/types/canvas";
import { FILL_PRESETS, STROKE_PRESETS, resolveShapeStyle } from "@/components/canvas/nodes/shape-geometry";

/**
 * 画布右侧属性检查器（对齐原型 p2_canvas.html 的 right-panel/inspector）：
 * 单选节点 → 设计（位置/尺寸）+ 外观（图元样式）+ 排版（文字字号）；
 * 多选/空选 → 画布概览。宽 300px，与原型 canvas-area 三栏一致。
 */

export type NodeGeometryPatch = {
    position?: Position;
    width?: number;
    height?: number;
};

const MIN_NODE_SIZE = 40;

type NumberFieldProps = {
    label: string;
    value: number;
    min?: number;
    onCommit: (value: number) => void;
    testId: string;
};

function NumberField({ label, value, min, onCommit, testId }: NumberFieldProps) {
    const [draft, setDraft] = useState(String(value));

    const commit = () => {
        const next = Number.parseFloat(draft);
        if (!Number.isFinite(next)) {
            setDraft(String(value));
            return;
        }
        const clamped = min != null && next < min ? min : next;
        if (clamped === value) {
            setDraft(String(value));
            return;
        }
        setDraft(String(clamped));
        onCommit(clamped);
    };

    return (
        <UIInput
            data-testid={testId}
            aria-label={label}
            value={draft}
            inputMode="decimal"
            className="h-7 px-2 text-right text-xs tabular-nums"
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
                if (event.key === "Enter") {
                    event.preventDefault();
                    commit();
                }
            }}
        />
    );
}

export function CanvasPropertyPanel({
    node,
    selectionCount,
    nodeCount,
    connectionCount,
    onGeometryChange,
    onMetadataChange,
    onClose,
}: {
    node: CanvasNodeData | null;
    selectionCount: number;
    nodeCount: number;
    connectionCount: number;
    onGeometryChange: (nodeId: string, patch: NodeGeometryPatch) => void;
    onMetadataChange: (nodeId: string, patch: Partial<CanvasNodeMetadata>) => void;
    onClose?: () => void;
}) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const { t } = useTranslation();

    const isShape = node?.type === CanvasNodeType.Rectangle || node?.type === CanvasNodeType.Circle;
    const isTextLike = node?.type === CanvasNodeType.Text || node?.type === CanvasNodeType.NovaText;
    const shapeStyle = isShape && node ? resolveShapeStyle(node.metadata) : null;

    const geometryRow = (label: string, xField: "x" | "width", yField: "y" | "height", testIdPrefix: string) => (
        <PropertyRow label={label}>
            <div className="flex items-center gap-1.5">
                <NumberField
                    key={`${node!.id}:${xField}:${xField === "x" ? node!.position.x : node!.width}`}
                    label={`${label} ${t("canvas.propertyPanel.horizontal")}`}
                    value={xField === "x" ? node!.position.x : node!.width}
                    min={xField === "width" ? MIN_NODE_SIZE : undefined}
                    onCommit={(next) => onGeometryChange(node!.id, xField === "x" ? { position: { x: next, y: node!.position.y } } : { width: next })}
                    testId={`${testIdPrefix}-x`}
                />
                <NumberField
                    key={`${node!.id}:${yField}:${yField === "y" ? node!.position.y : node!.height}`}
                    label={`${label} ${t("canvas.propertyPanel.vertical")}`}
                    value={yField === "y" ? node!.position.y : node!.height}
                    min={yField === "height" ? MIN_NODE_SIZE : undefined}
                    onCommit={(next) => onGeometryChange(node!.id, yField === "y" ? { position: { x: node!.position.x, y: next } } : { height: next })}
                    testId={`${testIdPrefix}-y`}
                />
            </div>
        </PropertyRow>
    );

    return (
        <PropertyPanel data-testid="canvas-property-panel" className="flex w-[300px] shrink-0 flex-col rounded-none border-y-0 border-r-0 shadow-none" style={{ background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.node.text }}>
            <PropertyPanelHeader
                title={node ? node.title || t("canvas.propertyPanel.fallbackTitle") : t("canvas.propertyPanel.canvas")}
                description={node ? (getNodeDefinition(node.type)?.title ?? node.type) : t("canvas.propertyPanel.overview")}
                actions={
                    onClose ? (
                        <UIButton type="button" variant="ghost" size="icon" className="size-7 rounded-lg p-0" style={{ color: theme.toolbar.item }} aria-label={t("canvas.propertyPanel.close")} data-testid="canvas-property-panel-close" onClick={onClose}>
                            <X className="size-4" />
                        </UIButton>
                    ) : undefined
                }
            />
            <PropertyPanelBody className="max-h-none flex-1 overflow-y-auto">
                {node && selectionCount === 1 ? (
                    <>
                        <PropertySection title={t("canvas.propertyPanel.design")}>
                            {geometryRow(t("canvas.propertyPanel.position"), "x", "y", "property-position")}
                            {geometryRow(t("canvas.propertyPanel.size"), "width", "height", "property-size")}
                        </PropertySection>

                        {isShape && shapeStyle ? (
                            <PropertySection title={t("canvas.propertyPanel.appearance")}>
                                <PropertyRow label={t("canvas.shape.fill")}>
                                    <UIColorPicker
                                        value={shapeStyle.fill}
                                        onChange={(next) => onMetadataChange(node.id, { fill: next })}
                                        presets={FILL_PRESETS}
                                        allowNone
                                        noneValue="none"
                                        noneLabel={t("canvas.shape.none")}
                                        showValue={false}
                                        triggerTestId="property-fill-color-trigger"
                                    />
                                </PropertyRow>
                                <PropertyRow label={t("canvas.shape.stroke")}>
                                    <UIColorPicker
                                        value={shapeStyle.stroke}
                                        onChange={(next) => onMetadataChange(node.id, { stroke: next })}
                                        presets={STROKE_PRESETS}
                                        allowNone
                                        noneValue="none"
                                        noneLabel={t("canvas.shape.none")}
                                        showValue={false}
                                        triggerTestId="property-stroke-color-trigger"
                                    />
                                </PropertyRow>
                                <PropertyRow label={t("canvas.shape.strokeWidth")} hint={`${shapeStyle.strokeWidth}px`}>
                                    <div className="w-28">
                                        <UISlider value={[shapeStyle.strokeWidth]} min={0} max={16} step={0.5} onValueChange={([next]) => onMetadataChange(node.id, { strokeWidth: next ?? 0 })} />
                                    </div>
                                </PropertyRow>
                                {node.type === CanvasNodeType.Rectangle ? (
                                    <PropertyRow label={t("canvas.shape.cornerRadius")} hint={`${shapeStyle.cornerRadius}px`}>
                                        <div className="w-28">
                                            <UISlider value={[shapeStyle.cornerRadius]} min={0} max={120} step={1} onValueChange={([next]) => onMetadataChange(node.id, { cornerRadius: next ?? 0 })} />
                                        </div>
                                    </PropertyRow>
                                ) : null}
                            </PropertySection>
                        ) : null}

                        {isTextLike ? (
                            <PropertySection title={t("canvas.propertyPanel.typography")}>
                                <PropertyRow label={t("canvas.propertyPanel.fontSize")} hint={`${node.metadata?.fontSize ?? 16}px`}>
                                    <div className="w-28">
                                        <UISlider value={[node.metadata?.fontSize ?? 16]} min={12} max={96} step={1} onValueChange={([next]) => onMetadataChange(node.id, { fontSize: next ?? 16 })} />
                                    </div>
                                </PropertyRow>
                            </PropertySection>
                        ) : null}
                    </>
                ) : selectionCount > 1 ? (
                    <PropertySection title={t("canvas.propertyPanel.selection")}>
                        <p className="text-xs" style={{ color: theme.node.muted }}>
                            {t("canvas.propertyPanel.multiSelected", { count: selectionCount })}
                        </p>
                    </PropertySection>
                ) : (
                    <PropertySection title={t("canvas.propertyPanel.overview")}>
                        <PropertyRow label={t("canvas.propertyPanel.nodeCount")}>
                            <span className="text-xs tabular-nums">{t("canvas.propertyPanel.countValue", { count: nodeCount })}</span>
                        </PropertyRow>
                        <PropertyRow label={t("canvas.propertyPanel.connectionCount")}>
                            <span className="text-xs tabular-nums">{t("canvas.propertyPanel.countValue", { count: connectionCount })}</span>
                        </PropertyRow>
                        <p className="text-xs" style={{ color: theme.node.muted }}>
                            {t("canvas.propertyPanel.emptyHint")}
                        </p>
                    </PropertySection>
                )}
            </PropertyPanelBody>
        </PropertyPanel>
    );
}
