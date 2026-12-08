import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useMediaQuery } from "@/lib/responsive";
import {
    BookMarked,
    BookOpen,
    Bot,
    Clapperboard,
    Crown,
    Download,
    FileImage,
    Film,
    Home,
    Images,
    Library,
    Link2,
    Menu,
    PanelLeftClose,
    PanelLeftOpen,
    Play,
    Plus,
    Presentation,
    Redo2,
    Rows3,
    ShieldCheck,
    ShoppingBag,
    Sparkles,
    Split,
    Terminal,
    Trash2,
    Undo2,
    Upload,
    Users,
} from "lucide-react";
import { Button, Dropdown, Tooltip } from "antd";
import { useTranslation } from "react-i18next";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui";
import { UserStatusActions } from "@/components/layout/user-status-actions";
import { canvasThemes } from "@/lib/canvas-theme";
import { useCanvasSidePanelStore } from "@/stores/use-canvas-side-panel-store";
import { useThemeStore } from "@/stores/use-theme-store";
import { DOCS_URL } from "@/constant/env";

export function CanvasTopBar({
    title,
    titleDraft,
    isTitleEditing,
    onTitleDraftChange,
    onStartTitleEditing,
    onFinishTitleEditing,
    onCancelTitleEditing,
    canUndo,
    canRedo,
    onHome,
    onProjects,
    onCreateProject,
    onDeleteProject,
    onExportProject,
    onExportSvg,
    onExportPptx,
    onImportImage,
    onOpenPlugins,
    onExportJianYing,
    onCheckCompliance,
    onOpenRecipes,
    onRunWorkflow,
    onOpenCollab,
    onArrangeDetailPage,
    onOpenProviderChat,
    onOpenBatchImage,
    onOpenVideo,
    onOpenFission,
    onOpenScenario,
    onOpenPromptLibrary,
    onOpenCanvasCompliance,
    onOpenOnboarding,
    onOpenMembership,
    onOpenEcommerceFlow,
    onOpenScripts,
    onUndo,
    onRedo,
    agentOpen,
    compactAgentStatus,
    onToggleAgent,
    onAutoLink,
}: {
    title: string;
    titleDraft: string;
    isTitleEditing: boolean;
    onTitleDraftChange: (value: string) => void;
    onStartTitleEditing: () => void;
    onFinishTitleEditing: () => void;
    onCancelTitleEditing: () => void;
    canUndo: boolean;
    canRedo: boolean;
    onHome: () => void;
    onProjects: () => void;
    onCreateProject: () => void;
    onDeleteProject: () => void;
    onExportProject: () => void;
    onExportSvg: () => void;
    onExportPptx: () => void;
    onImportImage: () => void;
    onOpenPlugins: () => void;
    onExportJianYing: () => void;
    onCheckCompliance: () => void;
    onOpenRecipes: () => void;
    onRunWorkflow: () => void;
    onOpenCollab: () => void;
    onArrangeDetailPage: () => void;
    onOpenProviderChat: () => void;
    onOpenBatchImage: () => void;
    onOpenVideo: () => void;
    onOpenFission: () => void;
    onOpenScenario: () => void;
    onOpenPromptLibrary: () => void;
    onOpenCanvasCompliance: () => void;
    onOpenOnboarding: () => void;
    onOpenMembership: () => void;
    onOpenEcommerceFlow: () => void;
    onOpenScripts: () => void;
    onUndo: () => void;
    onRedo: () => void;
    agentOpen: boolean;
    compactAgentStatus: { connected: boolean; enabled: boolean; activity: string };
    onToggleAgent: () => void;
    onAutoLink: () => void;
}) {
    const colorTheme = useThemeStore((state) => state.theme);
    const { t } = useTranslation();
    const theme = canvasThemes[colorTheme];
    const titleRef = useRef<HTMLDivElement>(null);
    const [shortcutsOpen, setShortcutsOpen] = useState(false);
    const sidePanelOpen = useCanvasSidePanelStore((state) => state.panelOpen);
    const toggleSidePanel = useCanvasSidePanelStore((state) => state.togglePanel);

    useEffect(() => {
        if (!isTitleEditing) return;
        const close = (event: PointerEvent) => {
            if (!titleRef.current?.contains(event.target as Node)) onFinishTitleEditing();
        };
        document.addEventListener("pointerdown", close, true);
        return () => document.removeEventListener("pointerdown", close, true);
    }, [isTitleEditing, onFinishTitleEditing]);

    const isCompact = useMediaQuery("(max-width: 1023px)");

    return (
        <CompactContext.Provider value={isCompact}>
            <div className="pointer-events-none absolute left-0 right-0 top-0 z-50 flex h-16 items-center justify-between pl-1 pr-4">
                <div className="pointer-events-auto flex min-w-0 items-center gap-2">
                    <Tooltip title={sidePanelOpen ? t("canvas.collapsePanel") : t("canvas.expandPanel")}>
                        <button
                            type="button"
                            onClick={toggleSidePanel}
                            aria-label={sidePanelOpen ? t("canvas.collapsePanel") : t("canvas.expandPanel")}
                            className="grid size-7 place-items-center rounded-full transition hover:bg-black/5 dark:hover:bg-white/10"
                            style={{ color: theme.node.text }}
                        >
                            {sidePanelOpen ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
                        </button>
                    </Tooltip>
                    <Dropdown
                        trigger={["click"]}
                        menu={{
                            items: [
                                { key: "home", icon: <Home className="size-4" />, label: t("canvas.home"), onClick: onHome },
                                { key: "docs", icon: <BookOpen className="size-4" />, label: t("canvas.docs"), onClick: () => window.open(DOCS_URL, "_blank", "noopener,noreferrer") },
                                { key: "projects", icon: <Images className="size-4" />, label: t("canvas.projects"), onClick: onProjects },
                                { type: "divider" },
                                { key: "new", icon: <Plus className="size-4" />, label: t("canvas.create"), onClick: onCreateProject },
                                { key: "delete", danger: true, icon: <Trash2 className="size-4" />, label: t("canvas.deleteCurrent"), onClick: onDeleteProject },
                                { type: "divider" },
                                { key: "import", icon: <Upload className="size-4" />, label: t("canvas.importAsset"), onClick: onImportImage },
                                { key: "export", icon: <Download className="size-4" />, label: t("canvas.exportCurrent"), onClick: onExportProject },
                                { key: "exportJianYing", icon: <Film className="size-4" />, label: t("canvas.exportJianYing"), onClick: onExportJianYing },
                                { key: "exportSvg", icon: <FileImage className="size-4" />, label: t("canvas.exportSvg"), onClick: onExportSvg },
                                { key: "exportPptx", icon: <Presentation className="size-4" />, label: t("canvas.exportPptx"), onClick: onExportPptx },
                                { key: "compliance", icon: <ShieldCheck className="size-4" />, label: t("canvas.compliance"), onClick: onCheckCompliance },
                                { key: "collab", icon: <Users className="size-4" />, label: t("collab.title"), onClick: onOpenCollab },
                                { key: "recipes", icon: <BookMarked className="size-4" />, label: t("canvas.recipe"), onClick: onOpenRecipes },
                                { key: "runWorkflow", icon: <Play className="size-4" />, label: t("canvas.runWorkflow"), onClick: onRunWorkflow },
                                { type: "divider" },
                                { key: "undo", disabled: !canUndo, icon: <Undo2 className="size-4" />, label: <MenuLabel text={t("canvas.undo")} shortcut="⌘ Z" />, onClick: onUndo },
                                { key: "redo", disabled: !canRedo, icon: <Redo2 className="size-4" />, label: <MenuLabel text={t("canvas.redo")} shortcut="⌘ ⇧ Z / ⌘ Y" />, onClick: onRedo },
                            ],
                        }}
                    >
                        <button type="button" className="grid size-7 place-items-center rounded-full transition hover:bg-black/5 dark:hover:bg-white/10" style={{ color: theme.node.text }} aria-label={t("canvas.openMenu")}>
                            <Menu className="size-4" />
                        </button>
                    </Dropdown>

                    <div ref={titleRef} className="flex min-w-0 items-center gap-2">
                        {isTitleEditing ? (
                            <input
                                autoFocus
                                value={titleDraft}
                                onChange={(event) => onTitleDraftChange(event.target.value)}
                                onBlur={onFinishTitleEditing}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter") onFinishTitleEditing();
                                    if (event.key === "Escape") onCancelTitleEditing();
                                }}
                                className="max-w-[280px] bg-transparent p-0 text-left text-lg font-semibold tracking-normal outline-none"
                                style={{ color: theme.node.text }}
                            />
                        ) : (
                            <button
                                type="button"
                                className="max-w-[280px] truncate border-b border-dashed border-transparent text-left text-lg font-semibold tracking-normal transition hover:border-current"
                                onDoubleClick={onStartTitleEditing}
                                title={t("canvas.renameHint")}
                            >
                                {title}
                            </button>
                        )}
                    </div>
                    <CompactAgentStatus status={compactAgentStatus} onClick={onToggleAgent} />
                </div>

                <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto">
                    <UserStatusActions variant="canvas" onOpenShortcuts={() => setShortcutsOpen(true)} onOpenPlugins={onOpenPlugins} />
                    <span className="h-6 w-px" style={{ background: theme.toolbar.border }} />
                    <Tooltip title={t("canvas.autoLink")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<Link2 className="size-4" />}
                            onClick={onAutoLink}
                            aria-label={t("canvas.autoLink")}
                        >
                            <BarLabel>{t("canvas.autoLink")}</BarLabel>
                        </Button>
                    </Tooltip>
                    <Button
                        type="text"
                        className="!h-10 !rounded-xl !px-3 !font-medium"
                        style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                        icon={<BookMarked className="size-4" />}
                        onClick={onOpenRecipes}
                        aria-label={t("canvas.recipe")}
                    >
                        <BarLabel>{t("canvas.recipe")}</BarLabel>
                    </Button>
                    <Tooltip title={t("canvas.runWorkflow")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<Play className="size-4" />}
                            onClick={onRunWorkflow}
                            aria-label={t("canvas.runWorkflow")}
                        >
                            <BarLabel>{t("canvas.runWorkflow")}</BarLabel>
                        </Button>
                    </Tooltip>
                    <Tooltip title={t("canvas.detailLayout")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<Rows3 className="size-4" />}
                            onClick={onArrangeDetailPage}
                            aria-label={t("canvas.detailLayout")}
                        >
                            <BarLabel>{t("canvas.detailLayout")}</BarLabel>
                        </Button>
                    </Tooltip>
                    <Tooltip title={t("aiChat.title")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<Sparkles className="size-4" />}
                            onClick={onOpenProviderChat}
                            aria-label={t("aiChat.title")}
                        >
                            <BarLabel>{t("aiChat.title")}</BarLabel>
                        </Button>
                    </Tooltip>
                    <Tooltip title={t("batchImage.title")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<Images className="size-4" />}
                            onClick={onOpenBatchImage}
                            aria-label={t("batchImage.title")}
                        >
                            <BarLabel>{t("batchImage.title")}</BarLabel>
                        </Button>
                    </Tooltip>
                    <Tooltip title={t("scripts.title")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<Terminal className="size-4" />}
                            onClick={onOpenScripts}
                            aria-label={t("scripts.title")}
                        >
                            <BarLabel>{t("scripts.title")}</BarLabel>
                        </Button>
                    </Tooltip>
                    <Tooltip title={t("video.title")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<Film className="size-4" />}
                            onClick={onOpenVideo}
                            aria-label={t("video.title")}
                        >
                            <BarLabel>{t("video.title")}</BarLabel>
                        </Button>
                    </Tooltip>
                    <Tooltip title={t("fission.title")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<Split className="size-4" />}
                            onClick={onOpenFission}
                            aria-label={t("fission.title")}
                        >
                            <BarLabel>{t("fission.title")}</BarLabel>
                        </Button>
                    </Tooltip>
                    <Tooltip title={t("scenario.title")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<Clapperboard className="size-4" />}
                            onClick={onOpenScenario}
                            aria-label={t("scenario.title")}
                        >
                            <BarLabel>{t("scenario.title")}</BarLabel>
                        </Button>
                    </Tooltip>
                    <Tooltip title={t("promptLib.title")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<Library className="size-4" />}
                            onClick={onOpenPromptLibrary}
                            aria-label={t("promptLib.title")}
                        >
                            <BarLabel>{t("promptLib.title")}</BarLabel>
                        </Button>
                    </Tooltip>
                    <Tooltip title={t("canvasCompliance.title")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<ShieldCheck className="size-4" />}
                            onClick={onOpenCanvasCompliance}
                            aria-label={t("canvasCompliance.title")}
                        >
                            <BarLabel>{t("canvasCompliance.title")}</BarLabel>
                        </Button>
                    </Tooltip>
                    <Tooltip title={t("flow.title")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<ShoppingBag className="size-4" />}
                            onClick={onOpenEcommerceFlow}
                            aria-label={t("flow.title")}
                        >
                            <BarLabel>{t("flow.title")}</BarLabel>
                        </Button>
                    </Tooltip>
                    <Button
                        type="text"
                        className="!h-10 !rounded-xl !px-3 !font-medium"
                        style={{ background: agentOpen ? theme.toolbar.activeBg : theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                        icon={<Bot className="size-4" />}
                        onClick={onToggleAgent}
                    >
                        <BarLabel>Agent</BarLabel>
                    </Button>
                    <Tooltip title={t("onboarding.title")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<BookOpen className="size-4" />}
                            onClick={onOpenOnboarding}
                            aria-label={t("onboarding.title")}
                        >
                            <BarLabel>{t("onboarding.title")}</BarLabel>
                        </Button>
                    </Tooltip>
                    <Tooltip title={t("membership.title")}>
                        <Button
                            type="text"
                            className="!h-10 !rounded-xl !px-3 !font-medium"
                            style={{ background: theme.toolbar.activeBg, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            icon={<Crown className="size-4" />}
                            onClick={onOpenMembership}
                            aria-label={t("membership.title")}
                        >
                            <BarLabel>{t("membership.title")}</BarLabel>
                        </Button>
                    </Tooltip>
                </div>
            </div>
            <Dialog open={shortcutsOpen} onOpenChange={(next) => !next && setShortcutsOpen(false)}>
                <DialogContent aria-describedby={undefined}>
                    <DialogHeader>
                        <DialogTitle>{t("canvas.shortcuts")}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-2 border-t pt-4 text-sm" style={{ borderColor: theme.node.stroke }}>
                        <Shortcut keys={["Ctrl / Space", t("canvas.shortcut.drag")]} value={t("canvas.shortcut.toggleTool")} />
                        <Shortcut keys={[t("canvas.shortcut.wheel")]} value={t("canvas.shortcut.zoom")} />
                        <Shortcut keys={[t("canvas.shortcut.zoomSlider")]} value={t("canvas.shortcut.preciseZoom")} />
                        <Shortcut keys={[t("canvas.shortcut.drag")]} value={t("canvas.shortcut.boxSelect")} />
                        <Shortcut keys={["Shift / Cmd", t("canvas.shortcut.click")]} value={t("canvas.shortcut.addSelection")} />
                        <Shortcut keys={["Ctrl / Cmd", "A"]} value={t("canvas.shortcut.selectAll")} />
                        <Shortcut keys={["Ctrl / Cmd", "C / V"]} value={t("canvas.shortcut.copyPaste")} />
                        <Shortcut keys={["Ctrl / Cmd", "Z"]} value={t("canvas.undo")} />
                        <Shortcut keys={["Ctrl / Cmd", "Shift", "Z"]} value={t("canvas.redo")} />
                        <Shortcut keys={["Ctrl / Cmd", "Y"]} value={t("canvas.redo")} />
                        <Shortcut keys={["Delete / Backspace"]} value={t("canvas.shortcut.delete")} />
                        <Shortcut keys={["Esc"]} value={t("canvas.shortcut.escape")} />
                        <Shortcut keys={[t("canvas.shortcut.dropMedia")]} value={t("canvas.shortcut.upload")} />
                    </div>
                </DialogContent>
            </Dialog>
        </CompactContext.Provider>
    );
}

const CompactContext = createContext(false);

function BarLabel({ children }: { children: ReactNode }) {
    const compact = useContext(CompactContext);
    if (compact) return null;
    return <span>{children}</span>;
}

function MenuLabel({ text, shortcut }: { text: string; shortcut: string }) {
    return (
        <span className="flex min-w-36 items-center justify-between gap-8">
            <span>{text}</span>
            <span className="text-xs opacity-45">{shortcut}</span>
        </span>
    );
}

function CompactAgentStatus({ status, onClick }: { status: { connected: boolean; enabled: boolean; activity: string }; onClick: () => void }) {
    const colorTheme = useThemeStore((state) => state.theme);
    const theme = canvasThemes[colorTheme];
    const { t } = useTranslation();
    const label = status.connected ? t("canvas.agentConnected") : status.enabled ? t("canvas.agentConnecting", { activity: status.activity || t("canvas.connecting") }) : t("canvas.agentDisconnected");
    const dotColor = status.connected ? "#22c55e" : status.enabled ? "#f59e0b" : theme.node.muted;
    return (
        <button type="button" className="flex h-8 items-center gap-1.5 text-xs transition hover:opacity-75" style={{ color: status.connected ? "#16a34a" : status.enabled ? "#d97706" : theme.node.muted }} onClick={onClick} title={t("canvas.openAgent")}>
            <span className="size-2 rounded-full" style={{ background: dotColor }} />
            <span className="max-w-[140px] truncate">{label}</span>
        </button>
    );
}

function Shortcut({ keys, value }: { keys: string[]; value: string }) {
    return (
        <div className="grid grid-cols-[minmax(0,1fr)_120px] items-center gap-6 rounded-lg px-1 py-1.5">
            <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                {keys.map((key, index) => (
                    <span key={`${key}-${index}`} className="flex items-center gap-1.5">
                        {index ? <span className="text-xs opacity-35">+</span> : null}
                        <kbd
                            className="min-w-9 rounded-md border px-2.5 py-1.5 text-center text-xs font-medium leading-none shadow-[inset_0_-1px_0_rgba(0,0,0,.08),0_1px_2px_rgba(0,0,0,.06)]"
                            style={{ borderColor: "rgba(120,113,108,.28)", background: "linear-gradient(#fff, rgba(245,245,244,.92))", color: "rgb(68,64,60)" }}
                        >
                            {key}
                        </kbd>
                    </span>
                ))}
            </span>
            <span className="text-right text-sm opacity-55">{value}</span>
        </div>
    );
}
