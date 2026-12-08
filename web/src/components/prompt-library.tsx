import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Library, Search, Zap } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, UIInput, UITag } from "@/components/ui";
import { loadPromptLibrary, savePromptLibrary, searchPrompts, seedSamplePrompts, type PromptItem } from "@/lib/prompt-library/cache";

interface Props {
    open: boolean;
    onClose: () => void;
}

export function PromptLibrary({ open, onClose }: Props) {
    const { t } = useTranslation();
    const [items, setItems] = useState<PromptItem[]>([]);
    const [query, setQuery] = useState("");
    const [ready, setReady] = useState(false);

    useEffect(() => {
        if (!open) return;
        loadPromptLibrary().then((loaded) => {
            if (loaded.length === 0) {
                const seeded = seedSamplePrompts();
                void savePromptLibrary(seeded);
                setItems(seeded);
            } else {
                setItems(loaded);
            }
            setReady(true);
        });
    }, [open]);

    const results = searchPrompts(items, query);

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-w-[720px]" aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{t("promptLib.title")}</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>
                            {ready ? t("promptLib.cached") : t("promptLib.loading")} · {items.length} {t("promptLib.count")}
                        </span>
                        <span>
                            <Zap className="mr-1 inline size-3" /> IndexedDB · ≤200ms
                        </span>
                    </div>
                    <UIInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("promptLib.searchPlaceholder")} leadingIcon={<Search />} />
                    <div className="thin-scrollbar max-h-80 space-y-2 overflow-y-auto">
                        {results.map((item) => (
                            <div key={item.id} className="rounded-xl border border-border p-3">
                                <div className="mb-1 flex items-center gap-2">
                                    <span className="font-medium">{item.title}</span>
                                    {item.category && <UITag>{item.category}</UITag>}
                                </div>
                                <p className="text-xs text-muted-foreground">{item.content}</p>
                                <div className="mt-1 flex flex-wrap gap-1">
                                    {(item.tags || []).map((tag) => (
                                        <span key={tag} className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                            {tag}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        ))}
                        {results.length === 0 && <p className="text-sm text-muted-foreground">{t("promptLib.empty")}</p>}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
