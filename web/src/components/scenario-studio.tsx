import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Clapperboard, Mic } from "lucide-react";
import { Tabs } from "antd";

import { Dialog, DialogContent, DialogHeader, DialogTitle, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, UIButton, UITextarea } from "@/components/ui";
import { generateAdScript, generateDrama, type AdScriptResult, type DramaResult } from "@/services/nova/api";

interface Props {
    open: boolean;
    onClose: () => void;
}

export function ScenarioStudio({ open, onClose }: Props) {
    const { t } = useTranslation();

    const [adBrief, setAdBrief] = useState("");
    const [adStyle, setAdStyle] = useState("tvc");
    const [adDuration, setAdDuration] = useState<string>("15");
    const [adResult, setAdResult] = useState<AdScriptResult | null>(null);

    const [dramaSynopsis, setDramaSynopsis] = useState("");
    const [dramaEpisodes, setDramaEpisodes] = useState<string>("3");
    const [dramaResult, setDramaResult] = useState<DramaResult | null>(null);

    const [loading, setLoading] = useState(false);

    const runAd = async () => {
        if (!adBrief.trim() || loading) return;
        setLoading(true);
        setAdResult(null);
        try {
            setAdResult(await generateAdScript({ brief: adBrief.trim(), style: adStyle, duration: Number(adDuration) }));
        } finally {
            setLoading(false);
        }
    };

    const runDrama = async () => {
        if (!dramaSynopsis.trim() || loading) return;
        setLoading(true);
        setDramaResult(null);
        try {
            setDramaResult(await generateDrama({ synopsis: dramaSynopsis.trim(), episodes: Number(dramaEpisodes) }));
        } finally {
            setLoading(false);
        }
    };

    const items = [
        {
            key: "ad",
            label: t("scenario.tab.ad"),
            children: (
                <div className="flex flex-col gap-3">
                    <UITextarea value={adBrief} onChange={(e) => setAdBrief(e.target.value)} rows={3} placeholder={t("scenario.adBriefPlaceholder")} />
                    <div className="flex flex-wrap items-center gap-3">
                        <Select value={adStyle} onValueChange={setAdStyle}>
                            <SelectTrigger className="w-40" aria-label={t("scenario.styleLabel")}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {[
                                    { value: "tvc", label: t("scenario.style.tvc") },
                                    { value: "social", label: t("scenario.style.social") },
                                    { value: "festival", label: t("scenario.style.festival") },
                                ].map((opt) => (
                                    <SelectItem key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select value={adDuration} onValueChange={setAdDuration}>
                            <SelectTrigger className="w-28" aria-label={t("scenario.duration")}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {[15, 30, 60].map((s) => (
                                    <SelectItem key={s} value={String(s)}>
                                        {`${s}s`}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <UIButton loading={loading} leadingIcon={<Clapperboard className="size-4" />} onClick={() => void runAd()}>
                            {t("scenario.generate")}
                        </UIButton>
                    </div>
                    {adResult && (
                        <ol className="thin-scrollbar max-h-80 space-y-2 overflow-y-auto">
                            {adResult.scenes.map((scene) => (
                                <li key={scene.shot} className="rounded-xl border border-border p-2 text-xs">
                                    <div className="mb-1 font-medium">
                                        {t("scenario.shot")} {scene.shot} · {scene.duration}s
                                    </div>
                                    <div className="text-muted-foreground">{scene.visual}</div>
                                    <div className="text-muted-foreground/80">
                                        <Mic className="mr-1 inline size-3" /> {scene.voiceover}
                                    </div>
                                </li>
                            ))}
                        </ol>
                    )}
                </div>
            ),
        },
        {
            key: "drama",
            label: t("scenario.tab.drama"),
            children: (
                <div className="flex flex-col gap-3">
                    <UITextarea value={dramaSynopsis} onChange={(e) => setDramaSynopsis(e.target.value)} rows={3} placeholder={t("scenario.dramaSynopsisPlaceholder")} />
                    <div className="flex flex-wrap items-center gap-3">
                        <Select value={dramaEpisodes} onValueChange={setDramaEpisodes}>
                            <SelectTrigger className="w-32" aria-label={t("scenario.episodesLabel")}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {[2, 3, 5, 10].map((n) => (
                                    <SelectItem key={n} value={String(n)}>
                                        {`${n} ${t("scenario.episodeUnit")}`}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <UIButton loading={loading} leadingIcon={<Clapperboard className="size-4" />} onClick={() => void runDrama()}>
                            {t("scenario.generate")}
                        </UIButton>
                    </div>
                    {dramaResult && (
                        <div className="flex flex-col gap-2">
                            <div className="flex flex-wrap gap-1">
                                {dramaResult.characters.map((c) => (
                                    <span key={c} className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                                        {c}
                                    </span>
                                ))}
                            </div>
                            {dramaResult.episodes.map((ep) => (
                                <div key={ep.index} className="rounded-xl border border-border p-2 text-xs">
                                    <div className="mb-1 font-medium">
                                        {ep.title} — {ep.outline}
                                    </div>
                                    <ul className="list-disc pl-4 text-muted-foreground">
                                        {ep.scenes.map((s, i) => (
                                            <li key={i}>{s}</li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            ),
        },
    ];

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-w-[760px]" aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{t("scenario.title")}</DialogTitle>
                </DialogHeader>
                <Tabs items={items} />
            </DialogContent>
        </Dialog>
    );
}
