import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Film } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, UIButton, UIInput, UITextarea } from "@/components/ui";
import { generateVideoComposition, type VideoCompositionResult } from "@/services/nova/api";

interface Props {
    open: boolean;
    onClose: () => void;
}

export function VideoGenerator({ open, onClose }: Props) {
    const { t } = useTranslation();
    const [shotsText, setShotsText] = useState("特写杯身\n人物畅饮\n品牌 logo 定格");
    const [duration, setDuration] = useState<string>("15");
    const [voiceover, setVoiceover] = useState("");
    const [music, setMusic] = useState("");
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<VideoCompositionResult | null>(null);

    const run = async () => {
        const shots = shotsText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);
        if (shots.length === 0 || loading) return;
        setLoading(true);
        setResult(null);
        try {
            const res = await generateVideoComposition({ shots, duration: Number(duration), voiceover, music });
            setResult(res);
        } catch {
            setResult(null);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-w-[720px]" aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{t("video.title")}</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm text-muted-foreground">{t("video.shots")}</span>
                    </div>
                    <UITextarea value={shotsText} onChange={(e) => setShotsText(e.target.value)} rows={4} placeholder={t("video.shotsPlaceholder")} />
                    <div className="flex flex-wrap items-center gap-3">
                        <Select value={duration} onValueChange={setDuration}>
                            <SelectTrigger className="w-32" aria-label={t("video.duration")}>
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
                        <UIInput className="w-44" value={voiceover} onChange={(e) => setVoiceover(e.target.value)} placeholder={t("video.voiceover")} />
                        <UIInput className="w-44" value={music} onChange={(e) => setMusic(e.target.value)} placeholder={t("video.music")} />
                        <UIButton loading={loading} leadingIcon={<Film className="size-4" />} onClick={() => void run()}>
                            {t("video.generate")}
                        </UIButton>
                    </div>

                    {result && (
                        <div className="flex flex-col gap-2">
                            <p className="text-xs text-muted-foreground">
                                {t("video.shotLabel", { count: result.shots.length, duration: result.duration })}
                                {result.voiceover ? ` · ${t("video.voiceover")}: ${result.voiceover}` : ""}
                            </p>
                            <div className="grid grid-cols-3 gap-3">
                                {result.shots.map((shot) => (
                                    <figure key={shot.index} className="overflow-hidden rounded-xl border border-border">
                                        <img src={shot.image_url} alt={shot.prompt} className="aspect-video w-full object-cover" />
                                        <figcaption className="truncate px-2 py-1 text-xs text-muted-foreground" title={shot.prompt}>
                                            {shot.index}. {shot.prompt} · {shot.duration}s
                                        </figcaption>
                                    </figure>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
