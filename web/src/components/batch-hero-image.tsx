import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Images, Loader2 } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, UIButton, UIInput } from "@/components/ui";
import { batchGenerateImages, type BatchImageResult } from "@/services/nova/api";

export interface ProductOption {
    id: string;
    title: string;
    prompt: string;
}

interface Props {
    open: boolean;
    onClose: () => void;
    productNodes: ProductOption[];
}

const STYLES = [
    { value: "white", labelKey: "batchImage.style.white" },
    { value: "scene", labelKey: "batchImage.style.scene" },
    { value: "minimal", labelKey: "batchImage.style.minimal" },
    { value: "promo", labelKey: "batchImage.style.promo" },
];

export function BatchHeroImage({ open, onClose, productNodes }: Props) {
    const { t } = useTranslation();
    const [source, setSource] = useState<string>("custom");
    const [customPrompt, setCustomPrompt] = useState("");
    const [style, setStyle] = useState<string>("white");
    const [count, setCount] = useState<string>("4");
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState<BatchImageResult[]>([]);

    const productOptions = useMemo(() => productNodes.map((node) => ({ value: node.id, label: node.title || node.id })), [productNodes]);

    const basePrompt = source === "custom" ? customPrompt : productNodes.find((node) => node.id === source)?.prompt || "";

    const run = async () => {
        const prompt = basePrompt.trim();
        if (!prompt || loading) return;
        setLoading(true);
        setResults([]);
        try {
            const res = await batchGenerateImages({ prompt, count: Number(count), style });
            setResults(res.images || []);
        } catch {
            setResults([]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-w-[720px]" aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{t("batchImage.title")}</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <Select value={source} onValueChange={setSource}>
                            <SelectTrigger className="w-48" aria-label={t("batchImage.customPrompt")}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="custom">{t("batchImage.customPrompt")}</SelectItem>
                                {productOptions.map((opt) => (
                                    <SelectItem key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {source === "custom" && <UIInput className="flex-1" value={customPrompt} onChange={(e) => setCustomPrompt(e.target.value)} placeholder={t("batchImage.promptPlaceholder")} />}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <Select value={style} onValueChange={setStyle}>
                            <SelectTrigger className="w-40" aria-label={t("batchImage.styleLabel")}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {STYLES.map((s) => (
                                    <SelectItem key={s.value} value={s.value}>
                                        {t(s.labelKey)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select value={count} onValueChange={setCount}>
                            <SelectTrigger className="w-28" aria-label={t("batchImage.countLabel")}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {[1, 2, 4, 6, 8, 10].map((n) => (
                                    <SelectItem key={n} value={String(n)}>
                                        {`${n} ${t("batchImage.countUnit")}`}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <UIButton loading={loading} leadingIcon={<Images className="size-4" />} onClick={() => void run()}>
                            {t("batchImage.generate")}
                        </UIButton>
                    </div>

                    {loading && (
                        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
                            <Loader2 className="size-4 animate-spin" /> {t("batchImage.generating")}
                        </div>
                    )}

                    {!loading && results.length > 0 && (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                            {results.map((img) => (
                                <figure key={img.id} className="overflow-hidden rounded-xl border border-border">
                                    <img src={img.url} alt={img.prompt} className="aspect-square w-full object-cover" />
                                    <figcaption className="truncate px-2 py-1 text-xs text-muted-foreground" title={img.prompt}>
                                        {img.prompt}
                                    </figcaption>
                                </figure>
                            ))}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
