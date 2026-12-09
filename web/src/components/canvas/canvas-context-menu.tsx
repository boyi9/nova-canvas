import { useEffect } from "react";
import type { ReactNode } from "react";
import { ArrowDownToLine, ArrowUpToLine, ChevronDown, ChevronUp, Film, Plus, Trash2, Wand2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import { UIButton } from "@/components/ui";
import { canvasThemes } from "@/lib/canvas-theme";
import { useThemeStore } from "@/stores/use-theme-store";
import type { ContextMenuState } from "@/types/canvas";

export function CanvasNodeContextMenu({
    menu,
    onClose,
    onDuplicate,
    onDelete,
    onBringToFront,
    onBringForward,
    onSendBackward,
    onSendToBack,
    onEditVideo,
}: {
    menu: ContextMenuState;
    onClose: () => void;
    onDuplicate: () => void;
    onDelete: () => void;
    onBringToFront?: () => void;
    onBringForward?: () => void;
    onSendBackward?: () => void;
    onSendToBack?: () => void;
    onEditVideo?: () => void;
}) {
    const { t } = useTranslation();
    const theme = canvasThemes[useThemeStore((state) => state.theme)];

    useEffect(() => {
        const close = (event: PointerEvent) => {
            const target = event.target;
            if (target instanceof Element && target.closest(".ant-popover")) return;
            onClose();
        };
        window.addEventListener("pointerdown", close);
        return () => window.removeEventListener("pointerdown", close);
    }, [onClose]);

    const isVideoNode = menu.type === "node" && menu.nodeType === "video";

    return (
        <div
            className="fixed z-[80] min-w-44 overflow-hidden rounded-xl border py-1 shadow-2xl"
            style={{ left: menu.x, top: menu.y, background: theme.toolbar.panel, borderColor: theme.toolbar.border, color: theme.node.text }}
            onPointerDown={(event) => event.stopPropagation()}
        >
            {menu.type === "node" ? (
                <>
                    <MenuButton icon={<Plus className="size-4" />} label={t("canvas.controls.duplicate")} onClick={onDuplicate} />
                    {isVideoNode && onEditVideo && <MenuButton icon={<Wand2 className="size-4" />} label={t("canvas.controls.editVideo")} onClick={onEditVideo} />}
                    {onBringToFront || onBringForward || onSendBackward || onSendToBack ? (
                        <>
                            <MenuDivider />
                            {onBringToFront && <MenuButton icon={<ArrowUpToLine className="size-4" />} label={t("canvas.layers.front")} onClick={onBringToFront} />}
                            {onBringForward && <MenuButton icon={<ChevronUp className="size-4" />} label={t("canvas.layers.forward")} onClick={onBringForward} />}
                            {onSendBackward && <MenuButton icon={<ChevronDown className="size-4" />} label={t("canvas.layers.backward")} onClick={onSendBackward} />}
                            {onSendToBack && <MenuButton icon={<ArrowDownToLine className="size-4" />} label={t("canvas.layers.back")} onClick={onSendToBack} />}
                        </>
                    ) : null}
                </>
            ) : null}
            <MenuButton icon={<Trash2 className="size-4" />} label={t("canvas.controls.delete")} onClick={onDelete} danger />
        </div>
    );
}

function MenuDivider() {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    return <div className="mx-2 my-1 border-t" style={{ borderColor: theme.toolbar.border }} />;
}

function MenuButton({ icon, label, onClick, danger = false }: { icon: ReactNode; label: string; onClick?: () => void; danger?: boolean }) {
    const theme = canvasThemes[useThemeStore((state) => state.theme)];

    return (
        <UIButton variant="ghost" type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors hover:opacity-80 h-auto justify-start" style={{ color: danger ? "#f87171" : theme.node.text }} onClick={onClick}>
            {icon}
            <span>{label}</span>
        </UIButton>
    );
}
