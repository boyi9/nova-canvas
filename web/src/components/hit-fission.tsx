import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Split } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, UIButton, UITextarea } from "@/components/ui";
import { generateFission, type FissionResult, type FissionVariant } from "@/services/nova/api";

interface Props {
    open: boolean;
    onClose: () => void;
    onApplyToCanvas?: (variants: FissionVariant[]) => void;
}

export function HitFission({ open, onClose, onApplyToCanvas }: Props) {
    const { t } = useTranslation();
    const [reference, setReference] = useState("");
    const [count, setCount] = useState<string>("10");
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<FissionResult | null>(null);

    const run = async () => {
        if (!reference.trim() || loading) return;
        setLoading(true);
        setResult(null);
        try {
            const res = await generateFission({ reference: reference.trim(), count: Number(count) });
            setResult(res);
        } catch {
            setResult(null);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-w-[760px]" aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{t("fission.title")}</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-3">
                    <UITextarea value={reference} onChange={(e) => setReference(e.target.value)} rows={3} placeholder={t("fission.referencePlaceholder")} />
                    <div className="flex flex-wrap items-center gap-3">
                        <Select value={count} onValueChange={setCount}>
                            <SelectTrigger className="w-36" aria-label={t("fission.count")}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {[10, 20, 50, 100].map((n) => (
                                    <SelectItem key={n} value={String(n)}>
                                        {`${n} ${t("fission.countUnit")}`}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <UIButton loading={loading} leadingIcon={<Split className="size-4" />} onClick={() => void run()}>
                            {t("fission.generate")}
                        </UIButton>
                    </div>

                    {result && (
                        <div className="thin-scrollbar max-h-80 space-y-2 overflow-y-auto">
                            {result.variants.map((variant) => (
                                <div key={variant.index} className="rounded-xl border border-border p-2 text-xs">
                                    <div className="mb-1 flex flex-wrap gap-1">
                                        <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground">{variant.hook}</span>
                                        <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground">{variant.shot}</span>
                                        <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground">{variant.rhythm}</span>
                                    </div>
                                    <p className="text-muted-foreground">{variant.copy}</p>
                                </div>
                            ))}
                        </div>
                    )}

                    {result && onApplyToCanvas && (
                        <UIButton block onClick={() => onApplyToCanvas(result.variants)}>
                            {t("fission.applyToCanvas")}
                        </UIButton>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
