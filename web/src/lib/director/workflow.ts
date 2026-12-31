/**
 * AI 导演台（编导台）工作流基础数据与纯函数。
 *
 * 对齐原型 v12.99.0 `director.html`（v12.94.0 的 `p3_director.html`）：
 * - 五步主流程（脚本创作 → 前期筹备 → 拍摄 → 剪辑配音 → 发布投流）；
 * - 当前页承载第 1 步「脚本创作」：爆款拆解侧栏 + 分镜脚本 / 口播文案双视图；
 * - 分镜、节奏、文案占比、BGM 与合规体检均由此处的数据与纯函数驱动，便于单测与后续接入真实项目。
 */

export type DirectorShotTone = "red" | "orange" | "yellow" | "blue" | "purple" | "green";

export type DirectorTonePalette = {
    background: string;
    foreground: string;
};

/** 与原型结构拆解 / 分镜表同色同比例的段落配色。 */
export const DIRECTOR_TONE_COLORS: Record<DirectorShotTone, DirectorTonePalette> = {
    red: { background: "#FF6B6B", foreground: "#FFFFFF" },
    orange: { background: "#FF9F43", foreground: "#FFFFFF" },
    yellow: { background: "#FECA57", foreground: "#3A2E00" },
    blue: { background: "#5B9BFF", foreground: "#FFFFFF" },
    purple: { background: "#A66CFF", foreground: "#FFFFFF" },
    green: { background: "#4ADE80", foreground: "#0A2416" },
};

export type DirectorDemoShot = {
    id: string;
    index: number;
    tone: DirectorShotTone;
    /** 秒 */
    duration: number;
    /** 是否为前 3 秒开场钩子 */
    isHook: boolean;
};

/** 演示项目「爆款复刻 · 防晒霜抖音 27s」的六镜结构（与左栏骨架逐段对应）。 */
export const DIRECTOR_DEMO_SHOTS: readonly DirectorDemoShot[] = [
    { id: "pain-point", index: 1, tone: "red", duration: 3, isHook: true },
    { id: "product-reveal", index: 2, tone: "orange", duration: 4.5, isHook: false },
    { id: "proof", index: 3, tone: "yellow", duration: 4.5, isHook: false },
    { id: "comparison", index: 4, tone: "blue", duration: 6, isHook: false },
    { id: "promotion", index: 5, tone: "purple", duration: 6, isHook: false },
    { id: "closing-hook", index: 6, tone: "green", duration: 3, isHook: false },
];

export type DirectorCopyRatioSegment = {
    id: "hook" | "sellingPoint" | "proof" | "cta";
    tone: DirectorShotTone;
    percent: number;
};

/** 文案段占比（总和 100%）。 */
export const DIRECTOR_COPY_RATIO: readonly DirectorCopyRatioSegment[] = [
    { id: "hook", tone: "red", percent: 11 },
    { id: "sellingPoint", tone: "blue", percent: 33 },
    { id: "proof", tone: "green", percent: 30 },
    { id: "cta", tone: "yellow", percent: 26 },
];

/** 节奏曲线：12 根柱子的相对高度（0-100）。 */
export const DIRECTOR_RHYTHM_BARS: readonly number[] = [25, 50, 95, 40, 70, 55, 90, 45, 60, 100, 50, 30];
export const DIRECTOR_RHYTHM_PEAK_THRESHOLD = 65;

/** 对标爆款与成本演示数据。 */
export const DIRECTOR_BENCHMARK = {
    completionRate: "48.2%",
    likes: "12.8w",
    comments: "8742",
    bookmarks: "5.2w",
    shares: "3.1w",
    bpm: 120,
    estimatedCostCny: 1.24,
    sla: "99.5",
} as const;

export type DirectorWorkflowStepId = "script" | "preparation" | "shooting" | "editing" | "publishing";

export type DirectorWorkflowStep = {
    id: DirectorWorkflowStepId;
    labelKey: string;
    summaryKey: string;
};

/** 五步主流程（原型底部步骤条 + 下一步提示）。 */
export const DIRECTOR_WORKFLOW_STEPS: readonly DirectorWorkflowStep[] = [
    { id: "script", labelKey: "director.workflow.steps.script", summaryKey: "director.workflow.summaries.script" },
    { id: "preparation", labelKey: "director.workflow.steps.preparation", summaryKey: "director.workflow.summaries.preparation" },
    { id: "shooting", labelKey: "director.workflow.steps.shooting", summaryKey: "director.workflow.summaries.shooting" },
    { id: "editing", labelKey: "director.workflow.steps.editing", summaryKey: "director.workflow.summaries.editing" },
    { id: "publishing", labelKey: "director.workflow.steps.publishing", summaryKey: "director.workflow.summaries.publishing" },
];

/** 导演台基础页面当前所处步骤：第 1 步「脚本创作」。 */
export const DIRECTOR_CURRENT_STEP_ID: DirectorWorkflowStepId = "script";

export type DirectorWorkflowProgress = {
    index: number;
    stepNumber: number;
    total: number;
    percent: number;
};

export type DirectorWorkflowStepStatus = "completed" | "current" | "upcoming";

export function getWorkflowProgress(stepId: DirectorWorkflowStepId, steps: readonly DirectorWorkflowStep[] = DIRECTOR_WORKFLOW_STEPS): DirectorWorkflowProgress {
    const found = steps.findIndex((step) => step.id === stepId);
    const index = found < 0 ? 0 : found;
    const total = steps.length;
    return {
        index,
        stepNumber: index + 1,
        total,
        percent: total > 0 ? Math.round(((index + 1) / total) * 100) : 0,
    };
}

export function getNextWorkflowStep(stepId: DirectorWorkflowStepId, steps: readonly DirectorWorkflowStep[] = DIRECTOR_WORKFLOW_STEPS): DirectorWorkflowStep | null {
    const index = steps.findIndex((step) => step.id === stepId);
    if (index < 0 || index >= steps.length - 1) return null;
    return steps[index + 1];
}

export function getWorkflowStepStatus(stepId: DirectorWorkflowStepId, currentStepId: DirectorWorkflowStepId = DIRECTOR_CURRENT_STEP_ID, steps: readonly DirectorWorkflowStep[] = DIRECTOR_WORKFLOW_STEPS): DirectorWorkflowStepStatus {
    const current = steps.findIndex((step) => step.id === currentStepId);
    const target = steps.findIndex((step) => step.id === stepId);
    if (current < 0 || target < 0) return "upcoming";
    if (target < current) return "completed";
    if (target === current) return "current";
    return "upcoming";
}

export type DirectorStoryboardSummary = {
    shotCount: number;
    totalDuration: number;
};

export function summarizeStoryboard(shots: readonly DirectorDemoShot[]): DirectorStoryboardSummary {
    return {
        shotCount: shots.length,
        totalDuration: shots.reduce((sum, shot) => sum + shot.duration, 0),
    };
}

/** 汇总时长格式化：整数秒默认不带小数（27s）；带 1 位小数时输出 27.0s；非整数始终至少保留 1 位小数。 */
export function formatStoryboardDuration(seconds: number, fractionDigits = 0): string {
    const digits = Number.isInteger(seconds) ? fractionDigits : Math.max(1, fractionDigits);
    return `${seconds.toFixed(digits)}s`;
}

/** 口播段落时长：整数秒不带小数（3s），非整数保留 1 位（4.5s）。 */
export function formatVoiceoverDuration(seconds: number): string {
    return `${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)}s`;
}

export type DirectorComplianceCheckId = "hook" | "duration" | "shotCount" | "structure";

export type DirectorComplianceCheck = {
    id: DirectorComplianceCheckId;
    passed: boolean;
};

export type DirectorComplianceSummary = {
    passed: number;
    total: number;
    checks: DirectorComplianceCheck[];
};

/**
 * 脚本合规体检（4 项）：
 * - hook：前 3 秒内存在开场钩子；
 * - duration：总时长在 15–30s；
 * - shotCount：分镜数量在 4–8 个；
 * - structure：分镜 id 唯一且时长均为正数（段落结构完整）。
 */
export function evaluateDirectorCompliance(shots: readonly DirectorDemoShot[]): DirectorComplianceSummary {
    const summary = summarizeStoryboard(shots);
    const checks: DirectorComplianceCheck[] = [
        { id: "hook", passed: shots.length > 0 && shots[0].isHook && shots[0].duration <= 3 },
        { id: "duration", passed: summary.totalDuration >= 15 && summary.totalDuration <= 30 },
        { id: "shotCount", passed: summary.shotCount >= 4 && summary.shotCount <= 8 },
        {
            id: "structure",
            passed: new Set(shots.map((shot) => shot.id)).size === shots.length && shots.every((shot) => shot.duration > 0),
        },
    ];
    return {
        passed: checks.filter((check) => check.passed).length,
        total: checks.length,
        checks,
    };
}

export function totalCopyRatioPercent(segments: readonly DirectorCopyRatioSegment[] = DIRECTOR_COPY_RATIO): number {
    return segments.reduce((sum, segment) => sum + segment.percent, 0);
}

export function isRhythmPeak(height: number, threshold = DIRECTOR_RHYTHM_PEAK_THRESHOLD): boolean {
    return height >= threshold;
}

export function countRhythmPeaks(bars: readonly number[] = DIRECTOR_RHYTHM_BARS, threshold = DIRECTOR_RHYTHM_PEAK_THRESHOLD): number {
    return bars.filter((height) => isRhythmPeak(height, threshold)).length;
}

/** 循环取下一个索引（用于对标预览的上一个 / 下一个镜头）。 */
export function cycleIndex(current: number, delta: number, length: number): number {
    if (length <= 0) return 0;
    return (((current + delta) % length) + length) % length;
}
