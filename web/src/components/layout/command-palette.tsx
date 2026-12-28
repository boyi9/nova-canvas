import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CornerDownLeft, Search } from "lucide-react";

import { UIButton } from "@/components/ui";
import { navigationTools } from "@/constant/navigation-tools";
import { canvasProjectPath } from "@/router/routes";
import { useCanvasStore } from "@/stores/canvas/use-canvas-store";
import { cn } from "@/lib/utils";

interface CommandPaletteProps {
    open: boolean;
    onClose: () => void;
}

type PaletteItem = {
    key: string;
    group: "pages" | "canvasProjects";
    label: string;
    hint?: string;
    icon?: (props: { className?: string }) => React.ReactNode;
    run: () => void;
};

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const projects = useCanvasStore((state) => state.projects);
    const [query, setQuery] = useState("");
    const [activeIndex, setActiveIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);

    const allItems = useMemo<PaletteItem[]>(() => {
        const pages: PaletteItem[] = navigationTools.map((tool) => ({
            key: `page-${tool.slug}`,
            group: "pages",
            label: t(`navigation.${tool.slug}`),
            hint: tool.path,
            icon: tool.icon,
            run: () => navigate(tool.path),
        }));
        const canvasItems: PaletteItem[] = projects.map((project) => ({
            key: `canvas-${project.id}`,
            group: "canvasProjects",
            label: project.title,
            hint: t("commandPalette.canvasProject"),
            run: () => navigate(canvasProjectPath(project.id)),
        }));
        return [...pages, ...canvasItems];
    }, [navigate, projects, t]);

    const items = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return allItems;
        return allItems.filter((item) => item.label.toLowerCase().includes(q) || item.key.toLowerCase().includes(q) || (item.hint ?? "").toLowerCase().includes(q));
    }, [allItems, query]);

    const grouped = useMemo(() => (["pages", "canvasProjects"] as const).map((group) => ({ group, items: items.filter((item) => item.group === group) })).filter((entry) => entry.items.length > 0), [items]);

    const flat = useMemo(() => grouped.flatMap((entry) => entry.items), [grouped]);

    useEffect(() => {
        if (!open) return;
        setQuery("");
        setActiveIndex(0);
        requestAnimationFrame(() => inputRef.current?.focus());
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onClose();
                return;
            }
            if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((index) => (flat.length === 0 ? 0 : (index + 1) % flat.length));
            }
            if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((index) => (flat.length === 0 ? 0 : (index - 1 + flat.length) % flat.length));
            }
            if (event.key === "Enter") {
                const item = flat[activeIndex];
                if (item) {
                    event.preventDefault();
                    item.run();
                    onClose();
                }
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [open, flat, activeIndex, navigate, onClose]);

    if (!open) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]" role="dialog" aria-modal="true" aria-label={t("commandPalette.title")}>
            <UIButton type="button" variant="ghost" className="absolute inset-0 bg-background/60 backdrop-blur-sm h-full w-full p-0 rounded-none hover:bg-transparent" aria-hidden onClick={onClose} />
            <div className="relative w-full max-w-lg overflow-hidden rounded-xl border border-border bg-card shadow-2xl" data-testid="command-palette">
                <div className="flex items-center gap-2 border-b border-border px-4">
                    <Search className="size-4 shrink-0 text-muted-foreground" />
                    <input
                        ref={inputRef}
                        value={query}
                        onChange={(event) => {
                            setQuery(event.target.value);
                            setActiveIndex(0);
                        }}
                        placeholder={t("commandPalette.placeholder")}
                        className="h-12 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                        aria-label={t("commandPalette.search")}
                    />
                    <kbd className="pointer-events-none shrink-0 rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">Esc</kbd>
                </div>
                <div className="max-h-80 overflow-y-auto py-2">
                    {flat.length === 0 ? (
                        <p className="px-4 py-8 text-center text-sm text-muted-foreground" data-testid="command-palette-empty">
                            {t("commandPalette.noResults")}
                        </p>
                    ) : (
                        grouped.map(({ group, items: groupItems }) => (
                            <div key={group}>
                                <p className="px-4 pb-1 pt-2 text-xs font-medium text-muted-foreground">{t(`commandPalette.group.${group}`)}</p>
                                {groupItems.map((item) => {
                                    const Icon = item.icon;
                                    const index = flat.indexOf(item);
                                    const active = index === activeIndex;
                                    return (
                                        <UIButton
                                            key={item.key}
                                            type="button"
                                            variant="ghost"
                                            data-testid="command-palette-item"
                                            className={cn("flex w-full items-center gap-3 px-4 py-2 text-left text-sm", active ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted", "h-auto justify-start rounded-none")}
                                            onMouseEnter={() => setActiveIndex(index)}
                                            onClick={() => {
                                                item.run();
                                                onClose();
                                            }}
                                        >
                                            {Icon ? <Icon className="size-4 shrink-0" /> : null}
                                            <span className="flex-1 truncate">{item.label}</span>
                                            {item.hint ? <span className="text-xs text-muted-foreground">{item.hint}</span> : null}
                                            {active ? <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" /> : null}
                                        </UIButton>
                                    );
                                })}
                            </div>
                        ))
                    )}
                </div>
                <div className="flex items-center justify-between border-t border-border px-4 py-2 text-xs text-muted-foreground">
                    <span>{t("commandPalette.hint")}</span>
                    <span>⌘K</span>
                </div>
            </div>
        </div>
    );
}
