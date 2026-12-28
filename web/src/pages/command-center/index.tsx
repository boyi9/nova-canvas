import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Boxes, Check, Clock, ExternalLink, History, LayoutGrid, Pencil, Plus, Search, Trash2, Workflow, X } from "lucide-react";

import { UIButton, UICallout, UIInput, UISkeleton } from "@/components/ui";
import { CanvasDeleteProjectsDialog } from "@/components/canvas/canvas-delete-projects-dialog";
import { computeCommandCenterStats, filterProjectsByTitle, pickRecentProjects, sortProjectsByUpdated } from "@/lib/command-center/stats";
import { initCanvasBackendSync } from "@/services/canvas-backend-sync";
import { useCanvasStore } from "@/stores/canvas/use-canvas-store";
import { useCanvasUiStore } from "@/stores/canvas/use-canvas-ui-store";

function StatCard({ testId, label, value, icon }: { testId: string; label: string; value: number; icon: ReactNode }) {
    return (
        <div data-testid={testId} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-muted-foreground">{label}</span>
                <span className="grid size-8 place-items-center rounded-lg bg-[var(--nova-bg-panel-3)] text-muted-foreground">{icon}</span>
            </div>
            <div data-testid={`${testId}-value`} className="mt-3 text-2xl font-semibold tabular-nums text-foreground">
                {value}
            </div>
        </div>
    );
}

/** 指挥中心：画布列表、最近项目与数据统计卡片，支持画布新建 / 打开 / 重命名 / 删除。 */
export default function CommandCenterPage() {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();

    const hydrated = useCanvasStore((state) => state.hydrated);
    const projects = useCanvasStore((state) => state.projects);
    const createProject = useCanvasStore((state) => state.createProject);
    const renameProject = useCanvasStore((state) => state.renameProject);
    const setDeleteIds = useCanvasUiStore((state) => state.setDeleteProjectIds);

    const [query, setQuery] = useState("");
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingTitle, setEditingTitle] = useState("");

    useEffect(() => {
        void initCanvasBackendSync();
    }, []);

    const sortedProjects = useMemo(() => sortProjectsByUpdated(projects), [projects]);
    const stats = useMemo(() => computeCommandCenterStats(projects), [projects]);
    const recentProjects = useMemo(() => pickRecentProjects(projects), [projects]);
    const filteredProjects = useMemo(() => filterProjectsByTitle(sortedProjects, query), [sortedProjects, query]);

    const formatDate = (iso: string) => {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return "-";
        return date.toLocaleString(i18n.resolvedLanguage, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    };

    const openProject = (id: string) => navigate(`/canvas/${id}`);

    const createAndOpen = () => {
        const id = createProject(t("canvas.defaultTitle", { count: projects.length + 1 }));
        navigate(`/canvas/${id}`);
    };

    const startRename = (id: string, title: string) => {
        setEditingId(id);
        setEditingTitle(title);
    };

    const cancelRename = () => {
        setEditingId(null);
        setEditingTitle("");
    };

    const saveRename = (id: string) => {
        const title = editingTitle.trim();
        if (!title) return;
        renameProject(id, title);
        cancelRename();
    };

    return (
        <main data-testid="command-center" className="thin-scrollbar h-full overflow-y-auto bg-background text-foreground">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
                <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
                    <div className="min-w-0">
                        <p className="text-xs font-medium text-muted-foreground">{t("commandCenter.eyebrow")}</p>
                        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">{t("commandCenter.title")}</h1>
                        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{t("commandCenter.description")}</p>
                    </div>
                    <UIButton data-testid="command-center-create" disabled={!hydrated} leadingIcon={<Plus className="size-4" />} onClick={createAndOpen}>
                        {t("commandCenter.create")}
                    </UIButton>
                </header>

                {!hydrated ? (
                    <div data-testid="command-center-loading" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {Array.from({ length: 4 }, (_, index) => (
                            <UISkeleton key={index} shape="rect" className="h-28" />
                        ))}
                    </div>
                ) : (
                    <>
                        <section data-testid="command-center-stats" aria-label={t("commandCenter.stats.canvases")} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <StatCard testId="stat-canvas-count" label={t("commandCenter.stats.canvases")} value={stats.canvasCount} icon={<LayoutGrid className="size-4" />} />
                            <StatCard testId="stat-node-count" label={t("commandCenter.stats.nodes")} value={stats.nodeCount} icon={<Boxes className="size-4" />} />
                            <StatCard testId="stat-connection-count" label={t("commandCenter.stats.connections")} value={stats.connectionCount} icon={<Workflow className="size-4" />} />
                            <StatCard testId="stat-recent-count" label={t("commandCenter.stats.recent")} value={stats.recentUpdatedCount} icon={<Clock className="size-4" />} />
                        </section>

                        <section data-testid="recent-projects" className="flex flex-col gap-3">
                            <div>
                                <h2 className="text-lg font-semibold text-foreground">{t("commandCenter.recent.title")}</h2>
                                <p className="mt-1 text-xs text-muted-foreground">{t("commandCenter.recent.description")}</p>
                            </div>
                            {recentProjects.length ? (
                                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                                    {recentProjects.map((project) => (
                                        <article key={project.id} data-testid="recent-project" className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-sm transition hover:border-[var(--nova-line-strong)]">
                                            <div className="min-w-0">
                                                <div className="flex items-start justify-between gap-2">
                                                    <h3 className="truncate font-medium text-foreground" title={project.title}>
                                                        {project.title}
                                                    </h3>
                                                    <History className="size-4 shrink-0 text-muted-foreground" />
                                                </div>
                                                <p className="mt-1 text-xs text-muted-foreground">{t("commandCenter.recent.updated", { date: formatDate(project.updatedAt) })}</p>
                                            </div>
                                            <div className="mt-4 flex items-center justify-between gap-2">
                                                <span className="truncate text-xs text-muted-foreground">{t("commandCenter.list.stats", { nodes: project.nodes.length, connections: project.connections.length })}</span>
                                                <UIButton size="xs" variant="soft" leadingIcon={<ExternalLink className="size-3.5" />} aria-label={t("commandCenter.list.openAria", { name: project.title })} onClick={() => openProject(project.id)}>
                                                    {t("commandCenter.recent.open")}
                                                </UIButton>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            ) : (
                                <p data-testid="recent-empty" className="text-sm text-muted-foreground">
                                    {t("commandCenter.recent.empty")}
                                </p>
                            )}
                        </section>

                        <section data-testid="canvas-list" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
                            <div className="flex flex-wrap items-end justify-between gap-3">
                                <div>
                                    <h2 className="text-lg font-semibold text-foreground">{t("commandCenter.list.title")}</h2>
                                    <p className="mt-1 text-xs text-muted-foreground">{t("commandCenter.list.description", { count: projects.length })}</p>
                                </div>
                                <UIInput
                                    data-testid="canvas-search"
                                    aria-label={t("commandCenter.list.searchLabel")}
                                    placeholder={t("commandCenter.list.searchPlaceholder")}
                                    leadingIcon={<Search className="size-4" />}
                                    value={query}
                                    onChange={(event) => setQuery(event.target.value)}
                                    className="h-8 w-56"
                                />
                            </div>

                            {projects.length === 0 ? (
                                <UICallout tone="info" className="mt-1">
                                    {t("commandCenter.list.empty")}
                                </UICallout>
                            ) : filteredProjects.length === 0 ? (
                                <UICallout tone="info" className="mt-1" data-testid="canvas-list-empty">
                                    {t("commandCenter.list.noMatch", { query: query.trim() })}
                                </UICallout>
                            ) : (
                                <ul className="mt-1 flex flex-col gap-2">
                                    {filteredProjects.map((project) => {
                                        const editing = editingId === project.id;
                                        return (
                                            <li key={project.id} data-testid="canvas-row" data-canvas-id={project.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-3 py-2.5 sm:px-4">
                                                <div className="min-w-0 flex-1">
                                                    {editing ? (
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <UIInput
                                                                data-testid="canvas-rename-input"
                                                                aria-label={t("commandCenter.list.renameLabel")}
                                                                value={editingTitle}
                                                                maxLength={80}
                                                                onChange={(event) => setEditingTitle(event.target.value)}
                                                                onKeyDown={(event) => {
                                                                    if (event.key === "Enter") {
                                                                        event.preventDefault();
                                                                        saveRename(project.id);
                                                                    } else if (event.key === "Escape") {
                                                                        event.preventDefault();
                                                                        cancelRename();
                                                                    }
                                                                }}
                                                                className="h-8 w-64 max-w-full"
                                                            />
                                                            <UIButton data-testid="canvas-rename-save" size="xs" disabled={!editingTitle.trim()} leadingIcon={<Check className="size-3.5" />} onClick={() => saveRename(project.id)}>
                                                                {t("commandCenter.list.save")}
                                                            </UIButton>
                                                            <UIButton data-testid="canvas-rename-cancel" size="xs" variant="soft" leadingIcon={<X className="size-3.5" />} onClick={cancelRename}>
                                                                {t("commandCenter.list.cancel")}
                                                            </UIButton>
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <UIButton
                                                                data-testid="canvas-open-title"
                                                                size="sm"
                                                                variant="ghost"
                                                                className="h-auto max-w-full justify-start px-0 text-left font-medium whitespace-normal"
                                                                aria-label={t("commandCenter.list.openAria", { name: project.title })}
                                                                onClick={() => openProject(project.id)}
                                                            >
                                                                {project.title}
                                                            </UIButton>
                                                            <p className="mt-1 text-xs text-muted-foreground">
                                                                {t("commandCenter.list.stats", { nodes: project.nodes.length, connections: project.connections.length })} · {t("commandCenter.list.updated", { date: formatDate(project.updatedAt) })}
                                                            </p>
                                                        </>
                                                    )}
                                                </div>
                                                {!editing ? (
                                                    <div className="flex shrink-0 items-center gap-1">
                                                        <UIButton data-testid="canvas-open" size="sm" variant="soft" leadingIcon={<ExternalLink className="size-3.5" />} onClick={() => openProject(project.id)}>
                                                            {t("commandCenter.list.open")}
                                                        </UIButton>
                                                        <UIButton
                                                            size="xs"
                                                            variant="ghost"
                                                            className="rounded-full px-1"
                                                            leadingIcon={<Pencil className="size-4" />}
                                                            aria-label={t("commandCenter.list.renameAria", { name: project.title })}
                                                            onClick={() => startRename(project.id, project.title)}
                                                        />
                                                        <UIButton
                                                            size="xs"
                                                            variant="ghost"
                                                            className="rounded-full px-1 text-destructive"
                                                            leadingIcon={<Trash2 className="size-4" />}
                                                            aria-label={t("commandCenter.list.deleteAria", { name: project.title })}
                                                            onClick={() => setDeleteIds([project.id])}
                                                        />
                                                    </div>
                                                ) : null}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                    </>
                )}
            </div>

            <CanvasDeleteProjectsDialog />
        </main>
    );
}
