import { describe, expect, it } from "vitest";

import {
    countRhythmPeaks,
    cycleIndex,
    DIRECTOR_COPY_RATIO,
    DIRECTOR_CURRENT_STEP_ID,
    DIRECTOR_DEMO_SHOTS,
    DIRECTOR_RHYTHM_BARS,
    DIRECTOR_WORKFLOW_STEPS,
    evaluateDirectorCompliance,
    formatStoryboardDuration,
    formatVoiceoverDuration,
    getNextWorkflowStep,
    getWorkflowProgress,
    getWorkflowStepStatus,
    summarizeStoryboard,
    totalCopyRatioPercent,
} from "./workflow";

describe("director workflow", () => {
    it("summarizes the six demo shots to 27 seconds", () => {
        expect(summarizeStoryboard(DIRECTOR_DEMO_SHOTS)).toEqual({ shotCount: 6, totalDuration: 27 });
        expect(formatStoryboardDuration(27)).toBe("27s");
        expect(formatStoryboardDuration(27, 1)).toBe("27.0s");
        expect(formatStoryboardDuration(4.5)).toBe("4.5s");
        expect(formatVoiceoverDuration(3)).toBe("3s");
        expect(formatVoiceoverDuration(4.5)).toBe("4.5s");
    });

    it("passes all four compliance checks on the demo storyboard", () => {
        const summary = evaluateDirectorCompliance(DIRECTOR_DEMO_SHOTS);
        expect(summary).toMatchObject({ passed: 4, total: 4 });
        expect(summary.checks.map((check) => [check.id, check.passed])).toEqual([
            ["hook", true],
            ["duration", true],
            ["shotCount", true],
            ["structure", true],
        ]);
    });

    it("flags missing hooks, short/overlong durations and incomplete structures", () => {
        const noHook = evaluateDirectorCompliance(DIRECTOR_DEMO_SHOTS.map((shot) => ({ ...shot, isHook: false })));
        expect(noHook.checks.find((check) => check.id === "hook")?.passed).toBe(false);

        const tooShort = DIRECTOR_DEMO_SHOTS.slice(0, 1);
        const summary = evaluateDirectorCompliance(tooShort);
        expect(summary.checks.find((check) => check.id === "duration")?.passed).toBe(false);
        expect(summary.checks.find((check) => check.id === "shotCount")?.passed).toBe(false);

        const dirty = evaluateDirectorCompliance([{ ...DIRECTOR_DEMO_SHOTS[0], id: "dup" }, { ...DIRECTOR_DEMO_SHOTS[1], id: "dup" }, { ...DIRECTOR_DEMO_SHOTS[2], duration: 0 }, DIRECTOR_DEMO_SHOTS[3]]);
        expect(dirty.checks.find((check) => check.id === "structure")?.passed).toBe(false);
        expect(dirty.passed).toBeLessThan(4);
    });

    it("keeps the copy ratio at 100% and finds four rhythm peaks", () => {
        expect(DIRECTOR_COPY_RATIO).toHaveLength(4);
        expect(totalCopyRatioPercent()).toBe(100);
        expect(countRhythmPeaks()).toBe(4);
        expect(DIRECTOR_RHYTHM_BARS).toHaveLength(12);
    });

    it("describes the five-step workflow with script writing as the current step", () => {
        expect(DIRECTOR_WORKFLOW_STEPS.map((step) => step.id)).toEqual(["script", "preparation", "shooting", "editing", "publishing"]);
        expect(getWorkflowProgress(DIRECTOR_CURRENT_STEP_ID)).toEqual({ index: 0, stepNumber: 1, total: 5, percent: 20 });
        expect(getWorkflowProgress("publishing")).toEqual({ index: 4, stepNumber: 5, total: 5, percent: 100 });
        expect(getNextWorkflowStep("script")?.id).toBe("preparation");
        expect(getNextWorkflowStep("publishing")).toBeNull();
        expect(getWorkflowStepStatus("script")).toBe("current");
        expect(getWorkflowStepStatus("preparation")).toBe("upcoming");
        expect(getWorkflowStepStatus("script", "editing")).toBe("completed");
        expect(getWorkflowStepStatus("editing", "shooting")).toBe("upcoming");
    });

    it("cycles preview indices with wraparound", () => {
        expect(cycleIndex(0, 1, 6)).toBe(1);
        expect(cycleIndex(5, 1, 6)).toBe(0);
        expect(cycleIndex(0, -1, 6)).toBe(5);
        expect(cycleIndex(0, 1, 0)).toBe(0);
    });
});
