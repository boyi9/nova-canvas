import type { ReactNode } from "react";
import { Circle, Hand, MousePointer2, SlidersHorizontal, Sparkles, Square, Type } from "lucide-react";
import { useTranslation } from "react-i18next";

import { UIButton } from "@/components/ui";
import { canvasThemes } from "@/lib/canvas-theme";
import { useThemeStore } from "@/stores/use-theme-store";
import { CanvasNodeType, type CanvasNodeTypeId } from "@/types/canvas";

/**
 * 画布左上垂直工具条（对齐原型 p2_canvas.html 的 tool-bar-v）：
 * 选择/抓手切换 + 快速创建图元 + AI 节点。
 * 浮在画布之上、拦截指针事件，避免触发画布平移、框选或取消选择。
 */

type ToolDefinition = {
    id: "select" | "pan";
    kbd: string;
    icon: ReactNode;
};

const TOOLS: ToolDefinition[] = [
    { id: "select", kbd: "V", icon: <MousePointer2 className="size-4" /> },
    { id: "pan", kbd: "H", icon: <Hand className="size-4" /> },
];

type CreateDefinition = {
    type: CanvasNodeTypeId;
    icon: ReactNode;
};

const CREATE_TOOLS: CreateDefinition[] = [
    { type: CanvasNodeType.Rectangle, icon: <Square className="size-4" /> },
    { type: CanvasNodeType.Circle, icon: <Circle className="size-4" /> },
    { type: CanvasNodeType.Text, icon: <Type className="size-4" /> },
];

export function CanvasToolRail({
    tool,
    onToolChange,
    onCreateNode,
    propertyPanelOpen,
    onTogglePropertyPanel,
}: {
    tool: "select" | "pan";
    onToolChange: (tool: "select" | "pan") => void;
    onCreateNode: (type: CanvasNodeTypeId) => void;
    propertyPanelOpen: boolean;
    onTogglePropertyPanel: () => void;
}) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const { t } = useTranslation();
    const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();

    const railButton = (key: string, label: string, icon: React.ReactNode, options: { active?: boolean; kbd?: string; testId: string; onClick?: () => void; ariaPressed?: boolean }) => (
        <div key={key} className="relative">
            <UIButton
                type="button"
                variant="ghost"
                size="icon"
                aria-label={label}
                title={label}
                aria-pressed={options.ariaPressed}
                data-canvas-tool={options.testId}
                className="size-9 rounded-lg p-0"
                style={{ color: options.active ? theme.toolbar.activeText : theme.toolbar.item }}
                onClick={options.onClick}
            >
                {icon}
            </UIButton>
            {options.active ? <span className="pointer-events-none absolute inset-0 rounded-lg" style={{ background: theme.toolbar.activeBg }} /> : null}
            {options.kbd ? (
                <span className="pointer-events-none absolute -right-1 -top-1 rounded-[3px] px-1 text-[9px] font-bold leading-[14px]" style={{ background: theme.toolbar.panel, border: `1px solid ${theme.toolbar.border}`, color: theme.toolbar.item }}>
                    {options.kbd}
                </span>
            ) : null}
        </div>
    );

    return (
        <div
            data-testid="canvas-tool-rail"
            data-canvas-no-zoom
            className="absolute left-4 top-[72px] z-[75] flex w-11 flex-col items-center gap-0.5 rounded-xl border p-1 shadow-lg backdrop-blur"
            style={{ background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.toolbar.item }}
            onPointerDown={stop}
            onMouseDown={stop}
            onWheel={stop}
            onContextMenu={(event) => event.preventDefault()}
        >
            {TOOLS.map((definition) =>
                railButton(definition.id, t(`canvas.toolRail.${definition.id}`), definition.icon, {
                    active: tool === definition.id,
                    kbd: definition.kbd,
                    testId: definition.id,
                    ariaPressed: tool === definition.id,
                    onClick: () => onToolChange(definition.id),
                }),
            )}
            <div className="my-1 h-px w-6 shrink-0" style={{ background: theme.toolbar.border }} />
            {CREATE_TOOLS.map((definition) => railButton(definition.type, t(`canvas.toolRail.${definition.type}`), definition.icon, { testId: definition.type, onClick: () => onCreateNode(definition.type) }))}
            {railButton("ai-node", t("canvas.toolRail.aiNode"), <Sparkles className="size-4" />, {
                testId: CanvasNodeType.Config,
                onClick: () => onCreateNode(CanvasNodeType.Config),
            })}
            <div className="my-1 h-px w-6 shrink-0" style={{ background: theme.toolbar.border }} />
            {railButton("property-panel", t("canvas.toolRail.propertyPanel"), <SlidersHorizontal className="size-4" />, {
                active: propertyPanelOpen,
                testId: "toggle-property-panel",
                ariaPressed: propertyPanelOpen,
                onClick: onTogglePropertyPanel,
            })}
        </div>
    );
}
