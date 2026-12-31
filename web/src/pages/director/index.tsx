import { Fragment, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, BadgeCheck, Bookmark, CheckCircle2, Coins, Cpu, Flame, Heart, Layers, MessageCircle, Pause, Play, Share2, ShieldCheck, SkipBack, SkipForward, Sparkles, Video, Wifi, XCircle } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, UIButton, UICallout, UITag } from "@/components/ui";
import {
    countRhythmPeaks,
    cycleIndex,
    DIRECTOR_BENCHMARK,
    DIRECTOR_COPY_RATIO,
    DIRECTOR_CURRENT_STEP_ID,
    DIRECTOR_DEMO_SHOTS,
    DIRECTOR_RHYTHM_BARS,
    DIRECTOR_TONE_COLORS,
    DIRECTOR_WORKFLOW_STEPS,
    evaluateDirectorCompliance,
    formatStoryboardDuration,
    formatVoiceoverDuration,
    getNextWorkflowStep,
    getWorkflowProgress,
    getWorkflowStepStatus,
    isRhythmPeak,
    summarizeStoryboard,
    type DirectorDemoShot,
} from "@/lib/director/workflow";
import { cn } from "@/lib/utils";

const CIRCLED_NUMBERS = ["①", "②", "③", "④", "⑤"] as const;

const PREVIEW_STATS = [
    { icon: Heart, value: DIRECTOR_BENCHMARK.likes },
    { icon: MessageCircle, value: DIRECTOR_BENCHMARK.comments },
    { icon: Bookmark, value: DIRECTOR_BENCHMARK.bookmarks },
    { icon: Share2, value: DIRECTOR_BENCHMARK.shares },
] as const;

type DirectorTab = "board" | "voiceover";
type ShotField = "segment" | "shortSegment" | "shotType" | "visual" | "line" | "sound" | "meta";

function padShotIndex(index: number): string {
    return String(index).padStart(2, "0");
}

/**
 * AI 导演台（对齐原型 v12.99.0 `director.html` / 旧名 `p3_director.html`）。
 *
 * 本期交付「导演台基础页面」：第 1 步「脚本创作」工作区（爆款分析侧栏 + 分镜脚本 / 口播文案双视图），
 * 并落地五步主流程（脚本创作 → 前期筹备 → 拍摄 → 剪辑配音 → 发布投流）的工作流数据与入口；
 * 后续步骤页面暂以工作流弹窗说明，不发起真实 AI 调用或网络请求。
 */
export default function DirectorPage() {
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState<DirectorTab>("board");
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
    const [rewritten, setRewritten] = useState(false);
    const [playing, setPlaying] = useState(false);
    const [workflowOpen, setWorkflowOpen] = useState(false);

    const shots = DIRECTOR_DEMO_SHOTS;
    const summary = summarizeStoryboard(shots);
    const compliance = evaluateDirectorCompliance(shots);
    const totalDurationLabel = formatStoryboardDuration(summary.totalDuration);
    const totalDurationDecimal = formatStoryboardDuration(summary.totalDuration, 1);
    const rhythmPeaks = countRhythmPeaks();
    const progress = getWorkflowProgress(DIRECTOR_CURRENT_STEP_ID);
    const nextStep = getNextWorkflowStep(DIRECTOR_CURRENT_STEP_ID);
    const selectedShot = selectedIndex === null ? null : (shots[selectedIndex] ?? null);

    const shotText = (shot: DirectorDemoShot, field: ShotField) => t(`director.demo.shots.${shot.id}.${field}`);
    const toneColor = (shot: DirectorDemoShot) => DIRECTOR_TONE_COLORS[shot.tone];

    const toggleShot = (index: number) => setSelectedIndex((current) => (current === index ? null : index));

    const moveSelection = (delta: 1 | -1) => {
        setSelectedIndex((current) => {
            if (current === null) return delta > 0 ? 0 : shots.length - 1;
            return cycleIndex(current, delta, shots.length);
        });
    };

    const handleRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, index: number) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        toggleShot(index);
    };

    const openWorkflow = () => setWorkflowOpen(true);

    return (
        <main data-testid="director" className="flex h-full min-h-0 flex-col bg-background text-foreground">
            <div className="thin-scrollbar grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[320px_minmax(0,1fr)] lg:overflow-hidden">
                {/* 左侧：爆款分析 */}
                <aside data-testid="director-analysis" aria-label={t("director.analysis.title")} className="thin-scrollbar flex min-h-0 flex-col border-b border-border bg-card lg:overflow-y-auto lg:border-r lg:border-b-0">
                    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
                        <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                            <Flame className="size-4 text-[var(--nova-warn)]" aria-hidden />
                            {t("director.analysis.title")}
                        </span>
                        <UITag tone="accent" className="text-[10px]">
                            {t("director.analysis.benchmarkTag")}
                        </UITag>
                    </div>

                    <div className="flex flex-col gap-3 p-3">
                        {/* 9:16 对标视频预览 */}
                        <section data-testid="director-preview" aria-label={t("director.analysis.previewLabel")} className="rounded-[10px] border border-border bg-[var(--nova-bg-base)] p-2">
                            <div className="relative mx-auto w-full max-w-[240px] overflow-hidden rounded-[10px]" style={{ aspectRatio: "9 / 16", background: "linear-gradient(160deg, #FFE7B0 0%, #FFB88C 35%, #FF9AB0 60%, #B490FF 100%)" }}>
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
                                    <div className="flex h-[120px] w-20 items-center justify-center rounded-xl bg-gradient-to-b from-white to-[#E0F0FF] text-sm font-bold text-[#5B9BFF] shadow-[0_8px_24px_rgba(0,0,0,0.2)]">
                                        {t("director.analysis.productBadge")}
                                    </div>
                                    <div className="mt-3 text-[13px] font-bold">{t("director.analysis.productTagline")}</div>
                                </div>

                                <div className="absolute top-2.5 left-2.5 flex flex-col items-start gap-1.5">
                                    <span className="rounded border border-transparent bg-black/50 px-1.5 py-0.5 text-[9px] font-medium text-[#86E2AB]">{t("director.analysis.completionRate", { value: DIRECTOR_BENCHMARK.completionRate })}</span>
                                    {selectedShot ? (
                                        <span data-testid="director-preview-shot" className="rounded border border-transparent bg-black/55 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                                            {padShotIndex(selectedShot.index)} · {shotText(selectedShot, "shortSegment")}
                                        </span>
                                    ) : null}
                                </div>
                                <div className="absolute top-2.5 right-2.5">
                                    <span className="rounded border border-transparent bg-black/50 px-1.5 py-0.5 text-[9px] text-white">{t("director.analysis.publishedAgo")}</span>
                                </div>

                                <div className="absolute right-2.5 bottom-16 flex flex-col items-center gap-3 text-white">
                                    {PREVIEW_STATS.map(({ icon: Icon, value }) => (
                                        <div key={value} className="flex flex-col items-center gap-0.5">
                                            <Icon className="size-6" aria-hidden />
                                            <span className="text-[11px] font-semibold">{value}</span>
                                        </div>
                                    ))}
                                </div>

                                <div className="absolute inset-x-0 bottom-3 flex justify-center">
                                    <div className="flex items-center gap-1 rounded-full bg-black/45 p-1 backdrop-blur-sm">
                                        <UIButton
                                            data-testid="director-preview-prev"
                                            size="icon"
                                            variant="ghost"
                                            className="size-7 rounded-full text-white hover:bg-white/15"
                                            aria-label={t("director.analysis.prev")}
                                            title={t("director.analysis.prev")}
                                            onClick={() => moveSelection(-1)}
                                        >
                                            <SkipBack className="size-3.5" />
                                        </UIButton>
                                        <UIButton
                                            data-testid="director-preview-play"
                                            size="icon"
                                            variant="primary"
                                            className="size-8 rounded-full"
                                            aria-label={playing ? t("director.analysis.pause") : t("director.analysis.play")}
                                            aria-pressed={playing}
                                            title={playing ? t("director.analysis.pause") : t("director.analysis.play")}
                                            onClick={() => setPlaying((value) => !value)}
                                        >
                                            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
                                        </UIButton>
                                        <UIButton
                                            data-testid="director-preview-next"
                                            size="icon"
                                            variant="ghost"
                                            className="size-7 rounded-full text-white hover:bg-white/15"
                                            aria-label={t("director.analysis.next")}
                                            title={t("director.analysis.next")}
                                            onClick={() => moveSelection(1)}
                                        >
                                            <SkipForward className="size-3.5" />
                                        </UIButton>
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* 数据指标条 */}
                        <div className="grid grid-cols-3 gap-1.5">
                            <div className="rounded-lg border border-border bg-[var(--nova-bg-panel)] px-2.5 py-2">
                                <div className="text-[10px] text-muted-foreground">{t("director.analysis.likes")}</div>
                                <div className="text-base font-semibold tabular-nums text-foreground">{DIRECTOR_BENCHMARK.likes}</div>
                            </div>
                            <div className="rounded-lg border border-border bg-[var(--nova-bg-panel)] px-2.5 py-2">
                                <div className="text-[10px] text-muted-foreground">{t("director.analysis.comments")}</div>
                                <div className="text-base font-semibold tabular-nums text-foreground">{DIRECTOR_BENCHMARK.comments}</div>
                            </div>
                            <div className="rounded-lg border border-border bg-[var(--nova-bg-panel)] px-2.5 py-2">
                                <div className="text-[10px] text-muted-foreground">{t("director.analysis.completion")}</div>
                                <div className="text-base font-semibold tabular-nums text-[var(--nova-ok)]">{DIRECTOR_BENCHMARK.completionRate}</div>
                            </div>
                        </div>

                        {/* 结构拆解 */}
                        <section aria-label={t("director.analysis.breakdownTitle", { duration: totalDurationLabel })} className="flex flex-col gap-2">
                            <div className="flex items-center gap-1.5 px-0.5 text-xs font-semibold text-foreground">
                                <Layers className="size-3.5" aria-hidden />
                                {t("director.analysis.breakdownTitle", { duration: totalDurationLabel })}
                            </div>
                            <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-[var(--nova-bg-panel)] p-3">
                                <div>
                                    <div className="mb-1.5 text-[10px] text-muted-foreground">{t("director.analysis.skeleton")}</div>
                                    <div data-testid="director-skeleton" className="flex h-7 overflow-hidden rounded text-[9px] font-semibold">
                                        {shots.map((shot) => {
                                            const palette = toneColor(shot);
                                            const label = shotText(shot, "shortSegment");
                                            const duration = formatStoryboardDuration(shot.duration);
                                            return (
                                                <div
                                                    key={shot.id}
                                                    title={`${label} ${duration}`}
                                                    className="flex min-w-0 items-center justify-center overflow-hidden whitespace-nowrap px-0.5"
                                                    style={{ flexGrow: shot.duration, flexBasis: 0, backgroundColor: palette.background, color: palette.foreground }}
                                                >
                                                    {label} {duration}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div>
                                    <div className="mb-1.5 text-[10px] text-muted-foreground">{t("director.analysis.rhythm", { peaks: rhythmPeaks })}</div>
                                    <div data-testid="director-rhythm" aria-hidden className="relative h-9 overflow-hidden rounded bg-[var(--nova-bg-panel-3)]">
                                        <div className="absolute inset-0 flex items-end gap-0.5 p-1">
                                            {DIRECTOR_RHYTHM_BARS.map((height, index) => (
                                                <div
                                                    key={index}
                                                    data-testid="director-rhythm-bar"
                                                    className="flex-1 rounded-[2px]"
                                                    style={{
                                                        height: `${height}%`,
                                                        backgroundColor: isRhythmPeak(height) ? "var(--nova-accent)" : "var(--nova-accent-dim)",
                                                    }}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <div className="mb-1.5 text-[10px] text-muted-foreground">{t("director.analysis.copyRatio")}</div>
                                    <div data-testid="director-copy-ratio" className="flex h-6 overflow-hidden rounded text-[9px] leading-none font-semibold">
                                        {DIRECTOR_COPY_RATIO.map((segment) => {
                                            const palette = DIRECTOR_TONE_COLORS[segment.tone];
                                            const label = t(`director.demo.copyRatio.${segment.id}`);
                                            return (
                                                <div
                                                    key={segment.id}
                                                    title={`${label} ${segment.percent}%`}
                                                    className="flex min-w-0 flex-col items-center justify-center overflow-hidden px-0.5"
                                                    style={{ flexGrow: segment.percent, flexBasis: 0, backgroundColor: palette.background, color: palette.foreground }}
                                                >
                                                    <span className="truncate">{label}</span>
                                                    <span>{segment.percent}%</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div>
                                    <div className="mb-1.5 text-[10px] text-muted-foreground">{t("director.analysis.bgm")}</div>
                                    <div className="flex flex-wrap gap-1">
                                        <UITag tone="info">{t("director.analysis.bgmTags.summer")}</UITag>
                                        <UITag>{t("director.analysis.bgmTags.bpm", { bpm: DIRECTOR_BENCHMARK.bpm })}</UITag>
                                        <UITag>{t("director.analysis.bgmTags.mood")}</UITag>
                                        <UITag tone="ok" className="gap-1">
                                            <CheckCircle2 className="size-3" aria-hidden />
                                            {t("director.analysis.bgmTags.licensed")}
                                        </UITag>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </div>
                </aside>

                {/* 右侧：脚本创作工作台 */}
                <section data-testid="director-workbench" aria-label={t("director.heading")} className="flex min-h-0 min-w-0 flex-col">
                    <header className="flex flex-wrap items-center gap-3 border-b border-border bg-card px-4 py-3">
                        <div className="min-w-0 flex-1">
                            <h1 className="sr-only">{t("director.heading")}</h1>
                            <div data-testid="director-title" className="truncate text-[15px] font-semibold tracking-tight text-foreground">
                                {t("director.demo.title")}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                <span data-testid="director-step-label">{t("director.stepLabel", { current: progress.stepNumber, total: progress.total, label: t("director.workflow.steps.script") })}</span>
                                <span data-testid="director-chip-shots" className="inline-flex items-center rounded-full border border-border bg-[var(--nova-bg-panel-3)] px-2.5 py-0.5 text-[11px] whitespace-nowrap">
                                    {t("director.chips.shots", { count: summary.shotCount, total: shots.length })}
                                </span>
                                <span data-testid="director-chip-duration" className="inline-flex items-center rounded-full border border-border bg-[var(--nova-bg-panel-3)] px-2.5 py-0.5 text-[11px] whitespace-nowrap">
                                    {t("director.chips.duration", { duration: totalDurationLabel })}
                                </span>
                                <span data-testid="director-chip-compliance" className="inline-flex items-center rounded-full border border-border bg-[var(--nova-bg-panel-3)] px-2.5 py-0.5 text-[11px] whitespace-nowrap text-[var(--nova-ok)]">
                                    {t("director.chips.compliance", { passed: compliance.passed, total: compliance.total })}
                                </span>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <UIButton data-testid="director-rewrite" variant="soft" disabled={rewritten} leadingIcon={rewritten ? <CheckCircle2 className="size-3.5" /> : <Sparkles className="size-3.5" />} onClick={() => setRewritten(true)}>
                                {t(rewritten ? "director.actions.rewritten" : "director.actions.rewrite")}
                            </UIButton>
                            <UIButton data-testid="director-next" trailingIcon={<ArrowRight className="size-4" />} onClick={openWorkflow}>
                                {t("director.actions.next")}
                            </UIButton>
                        </div>
                    </header>

                    {/* 视图切换 */}
                    <div role="tablist" aria-label={t("director.tabs.label")} className="flex shrink-0 items-center gap-1 border-b border-border bg-card px-4 pt-2">
                        <UIButton
                            id="director-tab-board"
                            data-testid="director-tab-board"
                            role="tab"
                            aria-selected={activeTab === "board"}
                            aria-controls="director-pane-board"
                            tabIndex={activeTab === "board" ? 0 : -1}
                            variant="ghost"
                            onClick={() => setActiveTab("board")}
                            className={cn(
                                "mb-[-1px] h-auto rounded-t-md rounded-b-none border-b-2 px-3 py-2 text-sm font-semibold hover:bg-transparent",
                                activeTab === "board" ? "border-[var(--nova-accent)] text-[var(--nova-accent-hi)]" : "border-transparent text-muted-foreground hover:text-foreground",
                            )}
                        >
                            {t("director.tabs.board")}
                        </UIButton>
                        <UIButton
                            id="director-tab-voiceover"
                            data-testid="director-tab-voiceover"
                            role="tab"
                            aria-selected={activeTab === "voiceover"}
                            aria-controls="director-pane-voiceover"
                            tabIndex={activeTab === "voiceover" ? 0 : -1}
                            variant="ghost"
                            onClick={() => setActiveTab("voiceover")}
                            className={cn(
                                "mb-[-1px] h-auto rounded-t-md rounded-b-none border-b-2 px-3 py-2 text-sm font-semibold hover:bg-transparent",
                                activeTab === "voiceover" ? "border-[var(--nova-accent)] text-[var(--nova-accent-hi)]" : "border-transparent text-muted-foreground hover:text-foreground",
                            )}
                        >
                            {t("director.tabs.voiceover")}
                        </UIButton>
                    </div>

                    <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto p-4">
                        {/* 视图一：分镜脚本 */}
                        <section id="director-pane-board" data-testid="director-pane-board" role="tabpanel" aria-labelledby="director-tab-board" hidden={activeTab !== "board"} className={cn("flex flex-col gap-3", activeTab !== "board" && "hidden")}>
                            <div className="text-[13px] font-semibold text-foreground">
                                {t("director.board.title")}
                                <span className="ml-2 text-[11px] font-normal text-muted-foreground">{t("director.board.hint", { duration: totalDurationLabel })}</span>
                            </div>
                            <div className="overflow-hidden rounded-[10px] border border-border bg-[var(--nova-bg-panel)]">
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[860px] border-collapse text-xs">
                                        <caption className="sr-only">{t("director.board.caption", { count: summary.shotCount })}</caption>
                                        <thead>
                                            <tr className="bg-[var(--nova-bg-panel-2)] text-[11px] text-muted-foreground">
                                                <th scope="col" className="w-[130px] border-b border-border px-3 py-2.5 text-left font-semibold whitespace-nowrap">
                                                    {t("director.board.columns.shot")}
                                                </th>
                                                <th scope="col" className="w-[64px] border-b border-border px-3 py-2.5 text-left font-semibold whitespace-nowrap">
                                                    {t("director.board.columns.duration")}
                                                </th>
                                                <th scope="col" className="w-[130px] border-b border-border px-3 py-2.5 text-left font-semibold whitespace-nowrap">
                                                    {t("director.board.columns.shotType")}
                                                </th>
                                                <th scope="col" className="border-b border-border px-3 py-2.5 text-left font-semibold whitespace-nowrap">
                                                    {t("director.board.columns.visual")}
                                                </th>
                                                <th scope="col" className="border-b border-border px-3 py-2.5 text-left font-semibold whitespace-nowrap">
                                                    {t("director.board.columns.line")}
                                                </th>
                                                <th scope="col" className="w-[140px] border-b border-border px-3 py-2.5 text-left font-semibold whitespace-nowrap">
                                                    {t("director.board.columns.sound")}
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {shots.map((shot, index) => {
                                                const selected = selectedIndex === index;
                                                return (
                                                    <tr
                                                        key={shot.id}
                                                        data-testid="director-shot-row"
                                                        data-shot-id={shot.id}
                                                        data-selected={selected ? "true" : undefined}
                                                        aria-selected={selected}
                                                        tabIndex={0}
                                                        onClick={() => toggleShot(index)}
                                                        onKeyDown={(event) => handleRowKeyDown(event, index)}
                                                        className={cn(
                                                            "cursor-pointer border-b border-border transition-colors last:border-b-0 hover:bg-[var(--nova-bg-hover)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--nova-line-focus)] focus-visible:outline-none",
                                                            selected && "bg-[var(--nova-accent-dim)] shadow-[inset_3px_0_0_var(--nova-accent)]",
                                                        )}
                                                    >
                                                        <td className="px-3 py-2.5 align-top">
                                                            <span className="inline-flex items-center gap-1.5 font-bold whitespace-nowrap text-foreground">
                                                                <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full" style={{ backgroundColor: toneColor(shot).background }} />
                                                                {padShotIndex(shot.index)} · {shotText(shot, "segment")}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 py-2.5 align-top font-semibold whitespace-nowrap tabular-nums text-foreground">{formatStoryboardDuration(shot.duration, 1)}</td>
                                                        <td className="px-3 py-2.5 align-top whitespace-nowrap text-muted-foreground">{shotText(shot, "shotType")}</td>
                                                        <td className="min-w-[220px] px-3 py-2.5 align-top leading-5 text-muted-foreground">{shotText(shot, "visual")}</td>
                                                        <td className="min-w-[200px] px-3 py-2.5 align-top leading-5 text-foreground">{shotText(shot, "line")}</td>
                                                        <td className="min-w-[110px] px-3 py-2.5 align-top leading-5 text-muted-foreground">{shotText(shot, "sound")}</td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                                <span>
                                    {t("director.board.total")}{" "}
                                    <strong data-testid="director-total" className="font-semibold text-foreground">
                                        {t("director.board.totalValue", { count: summary.shotCount, duration: totalDurationDecimal })}
                                    </strong>
                                </span>
                                <span aria-hidden className="flex h-3.5 max-w-[420px] min-w-[240px] flex-1 overflow-hidden rounded">
                                    {shots.map((shot) => (
                                        <span key={shot.id} className="block h-full" style={{ flexGrow: shot.duration, flexBasis: 0, backgroundColor: toneColor(shot).background }} />
                                    ))}
                                </span>
                                <span>{t("director.board.skeletonHint")}</span>
                                {selectedShot ? (
                                    <span data-testid="director-selected" className="ml-auto text-foreground">
                                        {t("director.board.selected")} {padShotIndex(selectedShot.index)} · {shotText(selectedShot, "segment")}
                                    </span>
                                ) : null}
                            </div>
                        </section>

                        {/* 视图二：口播文案 */}
                        <section
                            id="director-pane-voiceover"
                            data-testid="director-pane-voiceover"
                            role="tabpanel"
                            aria-labelledby="director-tab-voiceover"
                            hidden={activeTab !== "voiceover"}
                            className={cn("flex flex-col gap-3", activeTab !== "voiceover" && "hidden")}
                        >
                            <div className="text-[13px] font-semibold text-foreground">
                                {t("director.voiceover.title")}
                                <span className="ml-2 text-[11px] font-normal text-muted-foreground">{t("director.voiceover.hint", { duration: totalDurationLabel })}</span>
                            </div>
                            <div className="flex flex-col gap-3 rounded-[10px] border border-border bg-[var(--nova-bg-panel)] p-4">
                                {shots.map((shot) => (
                                    <div key={shot.id} data-testid="director-voiceover-item" className="flex items-start gap-3">
                                        <span className="flex min-w-[96px] shrink-0 items-center gap-1.5 pt-1 text-xs font-bold whitespace-nowrap text-foreground">
                                            <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full" style={{ backgroundColor: toneColor(shot).background }} />
                                            {padShotIndex(shot.index)} {shotText(shot, "shortSegment")} · {formatVoiceoverDuration(shot.duration)}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="text-sm leading-7 text-foreground">{shotText(shot, "line")}</p>
                                            <div className="mt-0.5 text-[11px] text-muted-foreground">{t("director.voiceover.meta", { meta: shotText(shot, "meta") })}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    </div>

                    {/* 下一步工作流入口 */}
                    <div data-testid="director-next-banner" className="mx-4 mt-1 mb-4 flex shrink-0 flex-wrap items-center gap-3 rounded-[10px] border border-[var(--nova-line-strong)] bg-gradient-to-b from-card to-[var(--nova-bg-panel-2)] px-4 py-3">
                        <div className="min-w-[220px] flex-1">
                            <div className="text-[13px] text-foreground">{t("director.next.title")}</div>
                            <div className="mt-0.5 text-[11px] text-muted-foreground">{t("director.next.description", { count: summary.shotCount })}</div>
                        </div>
                        <ol data-testid="director-flow" aria-label={t("director.next.flowLabel")} className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                            {DIRECTOR_WORKFLOW_STEPS.map((step, index) => {
                                const status = getWorkflowStepStatus(step.id);
                                return (
                                    <Fragment key={step.id}>
                                        {index > 0 ? (
                                            <li aria-hidden className="text-muted-foreground">
                                                →
                                            </li>
                                        ) : null}
                                        <li
                                            data-testid="director-flow-step"
                                            data-step-id={step.id}
                                            data-step-status={status}
                                            className={cn("inline-flex items-center gap-1 whitespace-nowrap", status === "current" && "font-semibold text-[var(--nova-ok)]")}
                                        >
                                            <span aria-hidden>{CIRCLED_NUMBERS[index]}</span>
                                            {t(step.labelKey)}
                                        </li>
                                    </Fragment>
                                );
                            })}
                        </ol>
                        <UIButton data-testid="director-next-banner-button" size="sm" trailingIcon={<ArrowRight className="size-3.5" />} onClick={openWorkflow} className="ml-auto">
                            {t("director.next.button")}
                        </UIButton>
                    </div>
                </section>
            </div>

            {/* 底部状态栏 */}
            <footer
                data-testid="director-statusbar"
                aria-label={t("director.status.label")}
                className="hide-scrollbar flex shrink-0 items-center gap-3 overflow-x-auto border-t border-border bg-card px-3 py-1.5 text-[11px] whitespace-nowrap text-muted-foreground"
            >
                <span className="inline-flex shrink-0 items-center gap-1.5">
                    <span aria-hidden className="size-1.5 rounded-full bg-[var(--nova-ok)]" />
                    {t("director.status.healthy")}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1">
                    <Cpu className="size-3.5" aria-hidden />
                    {t("director.status.modelTier")}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1">
                    <Coins className="size-3.5" aria-hidden />
                    {t("director.status.estimatedCost", { cost: DIRECTOR_BENCHMARK.estimatedCostCny.toFixed(2), count: summary.shotCount })}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1">
                    <ShieldCheck className="size-3.5" aria-hidden />
                    {t("director.status.sla", { sla: DIRECTOR_BENCHMARK.sla })}
                </span>
                <span className="flex-1" />
                <span data-testid="director-status-shots" className="inline-flex shrink-0 items-center gap-1">
                    <Video className="size-3.5" aria-hidden />
                    {t("director.status.shots", { count: summary.shotCount, total: shots.length, duration: totalDurationLabel })}
                </span>
                <span data-testid="director-status-compliance" className="inline-flex shrink-0 items-center gap-1 text-[var(--nova-ok)]">
                    <ShieldCheck className="size-3.5" aria-hidden />
                    {t("director.status.compliance", { passed: compliance.passed, total: compliance.total })}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1">
                    <Wifi className="size-3.5" aria-hidden />
                    {t("director.status.connected")}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded border border-border px-1.5 py-0.5 text-[10px]">
                    <BadgeCheck className="size-3" aria-hidden />
                    {t("director.status.aiDisclosure")}
                </span>
            </footer>

            {/* 工作流基础弹窗：后续步骤入口占位 */}
            <Dialog open={workflowOpen} onOpenChange={setWorkflowOpen}>
                <DialogContent className="max-w-lg" aria-describedby={undefined} data-testid="director-workflow-dialog">
                    <DialogHeader>
                        <DialogTitle>{t("director.workflow.dialogTitle")}</DialogTitle>
                        <DialogDescription>
                            {t("director.workflow.dialogDescription", {
                                current: progress.stepNumber,
                                label: t("director.workflow.steps.script"),
                                total: progress.total,
                            })}
                        </DialogDescription>
                    </DialogHeader>

                    <ol aria-label={t("director.workflow.stepsListLabel")} className="flex flex-col gap-2">
                        {DIRECTOR_WORKFLOW_STEPS.map((step, index) => {
                            const status = getWorkflowStepStatus(step.id);
                            return (
                                <li
                                    key={step.id}
                                    data-testid="director-workflow-step"
                                    data-step-id={step.id}
                                    data-step-status={status}
                                    className={cn("flex items-start gap-3 rounded-lg border px-3 py-2", status === "current" ? "border-[var(--nova-accent)]/50 bg-[var(--nova-accent-dim)]/40" : "border-border")}
                                >
                                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[var(--nova-bg-panel-3)] text-[11px] font-semibold text-muted-foreground">{index + 1}</span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-medium text-foreground">{t(step.labelKey)}</span>
                                            <UITag tone={status === "current" ? "ok" : "default"}>{t(`director.workflow.status.${status}`)}</UITag>
                                        </div>
                                        <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{t(step.summaryKey, { count: summary.shotCount })}</p>
                                    </div>
                                </li>
                            );
                        })}
                    </ol>

                    <div className="rounded-lg border border-border bg-[var(--nova-bg-panel-3)] p-3">
                        <div className="text-xs font-semibold text-foreground">{t("director.workflow.checksTitle", { passed: compliance.passed, total: compliance.total })}</div>
                        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                            {compliance.checks.map((check) => (
                                <li key={check.id} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                    {check.passed ? <CheckCircle2 className="size-3.5 shrink-0 text-[var(--nova-ok)]" aria-hidden /> : <XCircle className="size-3.5 shrink-0 text-[var(--nova-danger)]" aria-hidden />}
                                    {t(`director.workflow.checks.${check.id}`)}
                                </li>
                            ))}
                        </ul>
                    </div>

                    <UICallout tone="info">{t("director.workflow.nextStepHint", { step: nextStep ? t(nextStep.labelKey) : "" })}</UICallout>

                    <DialogFooter>
                        <UIButton onClick={() => setWorkflowOpen(false)}>{t("director.actions.close")}</UIButton>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </main>
    );
}
