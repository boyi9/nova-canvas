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
import { Tooltip } from "antd";
import { useTranslation } from "react-i18next";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, UIButton } from "@/components/ui";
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
                        <UIButton
                            variant="ghost"
                            type="button"
                            onClick={toggleSidePanel}
                            aria-label={sidePanelOpen ? t("canvas.collapsePanel") : t("canvas.expandPanel")}
                            className="grid size-7 place-items-center rounded-full p-0 transition hover:bg-black/5 dark:hover:bg-white/10"
                            style={{ color: theme.node.text }}
                        >
                            {sidePanelOpen ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
                        </UIButton>
                    </Tooltip>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <UIButton variant="ghost" type="button" className="grid size-7 place-items-center rounded-full p-0 transition hover:bg-black/5 dark:hover:bg-white/10" style={{ color: theme.node.text }} aria-label={t("canvas.openMenu")}>
                                <Menu className="size-4" />
                            </UIButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                            <DropdownMenuItem onSelect={onHome}>
                                <Home className="size-4" />
                                {t("canvas.home")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => window.open(DOCS_URL, "_blank", "noopener,noreferrer")}>
                                <BookOpen className="size-4" />
                                {t("canvas.docs")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onProjects}>
                                <Images className="size-4" />
                                {t("canvas.projects")}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={onCreateProject}>
                                <Plus className="size-4" />
                                {t("canvas.create")}
                            </DropdownMenuItem>
                            <DropdownMenuItem variant="destructive" onSelect={onDeleteProject}>
                                <Trash2 className="size-4" />
                                {t("canvas.deleteCurrent")}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={onImportImage}>
                                <Upload className="size-4" />
                                {t("canvas.importAsset")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onExportProject}>
                                <Download className="size-4" />
                                {t("canvas.exportCurrent")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onExportJianYing}>
                                <Film className="size-4" />
                                {t("canvas.exportJianYing")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onExportSvg}>
                                <FileImage className="size-4" />
                                {t("canvas.exportSvg")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onExportPptx}>
                                <Presentation className="size-4" />
                                {t("canvas.exportPptx")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onCheckCompliance}>
                                <ShieldCheck className="size-4" />
                                {t("canvas.compliance")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onOpenCollab}>
                                <Users className="size-4" />
                                {t("collab.title")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onOpenRecipes}>
                                <BookMarked className="size-4" />
                                {t("canvas.recipe")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onRunWorkflow}>
                                <Play className="size-4" />
                                {t("canvas.runWorkflow")}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem disabled={!canUndo} onSelect={onUndo}>
                                <Undo2 className="size-4" />
                                <MenuLabel text={t("canvas.undo")} shortcut="⌘ Z" />
                            </DropdownMenuItem>
                            <DropdownMenuItem disabled={!canRedo} onSelect={onRedo}>
                                <Redo2 className="size-4" />
                                <MenuLabel text={t("canvas.redo")} shortcut="⌘ ⇧ Z / ⌘ Y" />
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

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
                            <UIButton
                                variant="ghost"
                                type="button"
                                className="max-w-[280px] truncate border-b border-dashed border-transparent px-0 text-left text-lg font-semibold tracking-normal transition hover:border-current"
                                onDoubleClick={onStartTitleEditing}
                                title={t("canvas.renameHint")}
                            >
                                {title}
                            </UIButton>
                        )}
                    </div>
                    <CompactAgentStatus status={compactAgentStatus} onClick={onToggleAgent} />
                </div>

                <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto">
                    <UserStatusActions variant="canvas" onOpenShortcuts={() => setShortcutsOpen(true)} onOpenPlugins={onOpenPlugins} />
                    <span className="h-6 w-px" style={{ background: theme.toolbar.border }} />
                    <Tooltip title={t("canvas.autoLink")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<Link2 className="size-4" />}
                            onClick={onAutoLink}
                            aria-label={t("canvas.autoLink")}
                        >
                            <BarLabel>{t("canvas.autoLink")}</BarLabel>
                        </UIButton>
                    </Tooltip>
                    <UIButton
                        variant="ghost"
                        className="h-10 rounded-xl px-3 font-medium"
                        style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                        leadingIcon={<BookMarked className="size-4" />}
                        onClick={onOpenRecipes}
                        aria-label={t("canvas.recipe")}
                    >
                        <BarLabel>{t("canvas.recipe")}</BarLabel>
                    </UIButton>
                    <Tooltip title={t("canvas.runWorkflow")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<Play className="size-4" />}
                            onClick={onRunWorkflow}
                            aria-label={t("canvas.runWorkflow")}
                        >
                            <BarLabel>{t("canvas.runWorkflow")}</BarLabel>
                        </UIButton>
                    </Tooltip>
                    <Tooltip title={t("canvas.detailLayout")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<Rows3 className="size-4" />}
                            onClick={onArrangeDetailPage}
                            aria-label={t("canvas.detailLayout")}
                        >
                            <BarLabel>{t("canvas.detailLayout")}</BarLabel>
                        </UIButton>
                    </Tooltip>
                    <Tooltip title={t("aiChat.title")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<Sparkles className="size-4" />}
                            onClick={onOpenProviderChat}
                            aria-label={t("aiChat.title")}
                        >
                            <BarLabel>{t("aiChat.title")}</BarLabel>
                        </UIButton>
                    </Tooltip>
                    <Tooltip title={t("batchImage.title")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<Images className="size-4" />}
                            onClick={onOpenBatchImage}
                            aria-label={t("batchImage.title")}
                        >
                            <BarLabel>{t("batchImage.title")}</BarLabel>
                        </UIButton>
                    </Tooltip>
                    <Tooltip title={t("scripts.title")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<Terminal className="size-4" />}
                            onClick={onOpenScripts}
                            aria-label={t("scripts.title")}
                        >
                            <BarLabel>{t("scripts.title")}</BarLabel>
                        </UIButton>
                    </Tooltip>
                    <Tooltip title={t("video.title")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<Film className="size-4" />}
                            onClick={onOpenVideo}
                            aria-label={t("video.title")}
                        >
                            <BarLabel>{t("video.title")}</BarLabel>
                        </UIButton>
                    </Tooltip>
                    <Tooltip title={t("fission.title")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<Split className="size-4" />}
                            onClick={onOpenFission}
                            aria-label={t("fission.title")}
                        >
                            <BarLabel>{t("fission.title")}</BarLabel>
                        </UIButton>
                    </Tooltip>
                    <Tooltip title={t("scenario.title")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<Clapperboard className="size-4" />}
                            onClick={onOpenScenario}
                            aria-label={t("scenario.title")}
                        >
                            <BarLabel>{t("scenario.title")}</BarLabel>
                        </UIButton>
                    </Tooltip>
                    <Tooltip title={t("promptLib.title")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<Library className="size-4" />}
                            onClick={onOpenPromptLibrary}
                            aria-label={t("promptLib.title")}
                        >
                            <BarLabel>{t("promptLib.title")}</BarLabel>
                        </UIButton>
                    </Tooltip>
                    <Tooltip title={t("canvasCompliance.title")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<ShieldCheck className="size-4" />}
                            onClick={onOpenCanvasCompliance}
                            aria-label={t("canvasCompliance.title")}
                        >
                            <BarLabel>{t("canvasCompliance.title")}</BarLabel>
                        </UIButton>
                    </Tooltip>
                    <Tooltip title={t("flow.title")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<ShoppingBag className="size-4" />}
                            onClick={onOpenEcommerceFlow}
                            aria-label={t("flow.title")}
                        >
                            <BarLabel>{t("flow.title")}</BarLabel>
                        </UIButton>
                    </Tooltip>
                    <UIButton
                        variant="ghost"
                        className="h-10 rounded-xl px-3 font-medium"
                        style={{ background: agentOpen ? theme.toolbar.activeBg : theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                        leadingIcon={<Bot className="size-4" />}
                        onClick={onToggleAgent}
                    >
                        <BarLabel>Agent</BarLabel>
                    </UIButton>
                    <Tooltip title={t("onboarding.title")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.panel, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<BookOpen className="size-4" />}
                            onClick={onOpenOnboarding}
                            aria-label={t("onboarding.title")}
                        >
                            <BarLabel>{t("onboarding.title")}</BarLabel>
                        </UIButton>
                    </Tooltip>
                    <Tooltip title={t("membership.title")}>
                        <UIButton
                            variant="ghost"
                            className="h-10 rounded-xl px-3 font-medium"
                            style={{ background: theme.toolbar.activeBg, color: theme.node.text, boxShadow: "0 10px 30px rgba(28,25,23,.10)" }}
                            leadingIcon={<Crown className="size-4" />}
                            onClick={onOpenMembership}
                            aria-label={t("membership.title")}
                        >
                            <BarLabel>{t("membership.title")}</BarLabel>
                        </UIButton>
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
        <UIButton
            variant="ghost"
            type="button"
            className="flex h-8 items-center gap-1.5 px-2 text-xs transition hover:opacity-75"
            style={{ color: status.connected ? "#16a34a" : status.enabled ? "#d97706" : theme.node.muted }}
            onClick={onClick}
            title={t("canvas.openAgent")}
        >
            <span className="size-2 rounded-full" style={{ background: dotColor }} />
            <span className="max-w-[140px] truncate">{label}</span>
        </UIButton>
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
