import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ShieldCheck } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, UITag } from "@/components/ui";
import { checkComplianceBatch, type ComplianceBatchItem } from "@/services/nova/api";

interface Props {
    open: boolean;
    onClose: () => void;
    collectTexts: () => string[];
}

export function CanvasComplianceModal({ open, onClose, collectTexts }: Props) {
    const { t } = useTranslation();
    const [items, setItems] = useState<ComplianceBatchItem[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!open) return;
        const texts = collectTexts()
            .map((text) => text.trim())
            .filter(Boolean);
        if (texts.length === 0) {
            setItems([]);
            return;
        }
        setLoading(true);
        checkComplianceBatch(texts)
            .then((res) => setItems(res.results))
            .finally(() => setLoading(false));
    }, [open, collectTexts]);

    const invalid = items.filter((item) => !item.is_valid).length;

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-w-[720px]" aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{t("canvasCompliance.title")}</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-2 text-sm">
                        <ShieldCheck className="size-4" />
                        <span>
                            {items.length} {t("canvasCompliance.checked")} · {invalid} {t("canvasCompliance.issues")}
                        </span>
                        {loading && <span className="text-muted-foreground">…</span>}
                    </div>
                    <div className="max-h-80 space-y-2 overflow-y-auto">
                        {items
                            .filter((item) => !item.is_valid)
                            .map((item, index) => (
                                <div key={index} className="rounded-xl border border-destructive/40 p-2 text-xs">
                                    <p className="mb-1 truncate text-muted-foreground">“{item.text}”</p>
                                    <div className="flex flex-wrap gap-1">
                                        {item.violations.map((v, i) => (
                                            <UITag key={i} tone="danger">
                                                {v.keyword} · {v.category}
                                            </UITag>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        {!loading && invalid === 0 && items.length > 0 && <p className="text-sm text-[var(--nova-ok)]">{t("canvasCompliance.clean")}</p>}
                        {!loading && items.length === 0 && <p className="text-sm text-muted-foreground">{t("canvasCompliance.empty")}</p>}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
