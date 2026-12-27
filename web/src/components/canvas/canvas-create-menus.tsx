import { useEffect, useRef } from "react";
import { ImageIcon, List, Music2, Settings2, Type, Video, X, Package, Clapperboard, Film, Bookmark, Layers } from "lucide-react";
import { useTranslation } from "react-i18next";

import { UIButton } from "@/components/ui";
import { canvasThemes } from "@/lib/canvas-theme";
import { useThemeStore } from "@/stores/use-theme-store";
import { listNodeDefinitions, useNodeRegistryVersion } from "@/lib/canvas/node-registry";
import { CanvasNodeType, type ConnectionHandle, type Position } from "@/types/canvas";

export type PendingConnectionCreate = {
    connection: ConnectionHandle;
    position: Position;
};

export function ConnectionCreateMenu({
    pending,
    onCreate,
    onClose,
}: {
    pending: PendingConnectionCreate;
    onCreate: (
        type:
            | CanvasNodeType.Image
            | CanvasNodeType.Text
            | CanvasNodeType.NovaText
            | CanvasNodeType.Config
            | CanvasNodeType.Video
            | CanvasNodeType.Audio
            | CanvasNodeType.Product
            | CanvasNodeType.Storyboard
            | CanvasNodeType.VideoTrack
            | CanvasNodeType.Recipe
            | CanvasNodeType.Multimodal,
    ) => void;
    onClose: () => void;
}) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const { t } = useTranslation();
    return (
        <div
            className="absolute z-[1200] w-[300px] rounded-[18px] border p-3 shadow-2xl backdrop-blur"
            data-connection-create-menu
            style={{ left: pending.position.x, top: pending.position.y, background: theme.node.panel, borderColor: theme.node.stroke, color: theme.node.text }}
            onMouseDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
        >
            <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-sm font-medium" style={{ color: theme.node.muted }}>
                    {t("canvas.createMenu.fromNode")}
                </span>
                <UIButton variant="ghost" type="button" className="grid size-7 place-items-center rounded-lg text-base opacity-55 transition hover:bg-white/10 hover:opacity-100 p-0" onClick={onClose} aria-label={t("canvas.createMenu.close")}>
                    ×
                </UIButton>
            </div>
            <div className="grid gap-1">
                <ConnectionCreateOption theme={theme} icon={<List className="size-5" />} title={t("canvas.createMenu.text")} description={t("canvas.createMenu.textDescription")} onClick={() => onCreate(CanvasNodeType.Text)} />
                <ConnectionCreateOption theme={theme} icon={<Type className="size-5" />} title={t("assets.kinds.novaText")} description={t("canvas.createMenu.novaTextDescription")} onClick={() => onCreate(CanvasNodeType.NovaText)} />
                <ConnectionCreateOption theme={theme} icon={<Package className="size-5" />} title={t("assets.kinds.product")} onClick={() => onCreate(CanvasNodeType.Product)} />
                <ConnectionCreateOption theme={theme} icon={<Clapperboard className="size-5" />} title={t("assets.kinds.storyboard")} onClick={() => onCreate(CanvasNodeType.Storyboard)} />
                <ConnectionCreateOption theme={theme} icon={<Film className="size-5" />} title={t("assets.kinds.videoTrack")} onClick={() => onCreate(CanvasNodeType.VideoTrack)} />
                <ConnectionCreateOption theme={theme} icon={<Bookmark className="size-5" />} title={t("assets.kinds.recipe")} onClick={() => onCreate(CanvasNodeType.Recipe)} />
                <ConnectionCreateOption theme={theme} icon={<Layers className="size-5" />} title={t("assets.kinds.multimodal")} onClick={() => onCreate(CanvasNodeType.Multimodal)} />
                <ConnectionCreateOption theme={theme} icon={<ImageIcon className="size-5" />} title={t("canvas.createMenu.image")} onClick={() => onCreate(CanvasNodeType.Image)} />
                <ConnectionCreateOption theme={theme} icon={<Video className="size-5" />} title={t("canvas.createMenu.video")} onClick={() => onCreate(CanvasNodeType.Video)} />
                <ConnectionCreateOption theme={theme} icon={<Music2 className="size-5" />} title={t("canvas.createMenu.audio")} onClick={() => onCreate(CanvasNodeType.Audio)} />
                <ConnectionCreateOption theme={theme} icon={<Settings2 className="size-5" />} title={t("canvas.createMenu.config")} description={t("canvas.createMenu.configDescription")} onClick={() => onCreate(CanvasNodeType.Config)} />
            </div>
        </div>
    );
}

export function ConnectionCreateOption({
    theme,
    icon,
    title,
    description,
    nodeType,
    onClick,
}: {
    theme: (typeof canvasThemes)[keyof typeof canvasThemes];
    icon: React.ReactNode;
    title: string;
    description?: string;
    nodeType?: string;
    onClick?: () => void;
}) {
    return (
        <UIButton
            variant="ghost"
            type="button"
            data-node-type={nodeType}
            className="flex h-16 w-full cursor-pointer items-center gap-3 rounded-2xl px-3 text-left transition"
            style={{ color: theme.node.text }}
            onClick={onClick}
            onMouseEnter={(event) => (event.currentTarget.style.background = theme.node.fill)}
            onMouseLeave={(event) => (event.currentTarget.style.background = "transparent")}
        >
            <span className="grid size-11 shrink-0 place-items-center rounded-xl" style={{ background: theme.node.fill, color: theme.node.muted }}>
                {icon}
            </span>
            <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-base font-semibold leading-5">{title}</span>
                {description ? (
                    <span className="mt-1 block truncate text-sm" style={{ color: theme.node.muted }}>
                        {description}
                    </span>
                ) : null}
            </span>
        </UIButton>
    );
}

export function NodeCreateMenu({ position, onCreate, onClose }: { position: Position; onCreate: (type: string) => void; onClose: () => void }) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const { t } = useTranslation();
    useNodeRegistryVersion();
    const menuRef = useRef<HTMLDivElement>(null);
    const definitions = listNodeDefinitions().filter((def) => def.showInCreateMenu !== false);
    // Close automatically when clicking outside the menu.
    useEffect(() => {
        const handlePointerDown = (event: PointerEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) onClose();
        };
        document.addEventListener("pointerdown", handlePointerDown, true);
        return () => document.removeEventListener("pointerdown", handlePointerDown, true);
    }, [onClose]);
    return (
        <div
            ref={menuRef}
            data-testid="canvas-node-create-menu"
            className="absolute z-[1200] max-h-[70vh] w-[300px] overflow-y-auto rounded-[18px] border p-3 shadow-2xl backdrop-blur thin-scrollbar"
            data-canvas-no-zoom
            style={{ left: position.x, top: position.y, background: theme.node.panel, borderColor: theme.node.stroke, color: theme.node.text }}
            onPointerDown={(event) => event.stopPropagation()}
        >
            <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-sm font-medium" style={{ color: theme.node.muted }}>
                    {t("canvas.createMenu.select")}
                </span>
                <UIButton variant="ghost" type="button" className="grid size-7 place-items-center rounded-lg opacity-55 transition hover:opacity-100 p-0" onClick={onClose} aria-label={t("canvas.createMenu.close")}>
                    <X className="size-4" />
                </UIButton>
            </div>
            <div className="grid gap-1">
                {definitions.map((def) => (
                    <ConnectionCreateOption key={def.type} theme={theme} icon={def.icon} title={def.title} description={def.description} nodeType={def.type} onClick={() => onCreate(def.type)} />
                ))}
            </div>
        </div>
    );
}
