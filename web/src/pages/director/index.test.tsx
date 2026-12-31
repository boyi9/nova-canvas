// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import "@/i18n";
import i18n from "@/i18n";
import DirectorPage from "@/pages/director";
import { DIRECTOR_DEMO_SHOTS, DIRECTOR_WORKFLOW_STEPS } from "@/lib/director/workflow";

describe("director page", () => {
    it("renders the benchmark analysis sidebar, storyboard table and workflow summary", () => {
        render(<DirectorPage />);

        expect(screen.getByTestId("director")).toBeInTheDocument();
        expect(screen.getByRole("heading", { level: 1, name: i18n.t("director.heading") })).toBeInTheDocument();
        expect(screen.getByTestId("director-title")).toHaveTextContent(i18n.t("director.demo.title"));
        expect(screen.getByTestId("director-step-label")).toHaveTextContent("第 1 步 / 共 5 步 · 脚本创作");
        expect(screen.getByTestId("director-chip-shots")).toHaveTextContent("分镜 6/6");
        expect(screen.getByTestId("director-chip-duration")).toHaveTextContent("总时长 27s");
        expect(screen.getByTestId("director-chip-compliance")).toHaveTextContent("合规 4/4 通过");

        // 左栏：爆款分析
        const analysis = screen.getByTestId("director-analysis");
        expect(analysis).toHaveTextContent(i18n.t("director.analysis.title"));
        expect(screen.getByTestId("director-preview")).toHaveTextContent("SPF50+");
        expect(screen.getByTestId("director-skeleton").children).toHaveLength(DIRECTOR_DEMO_SHOTS.length);
        expect(screen.getAllByTestId("director-rhythm-bar")).toHaveLength(12);
        expect(screen.getByTestId("director-copy-ratio")).toHaveTextContent("钩子");
        expect(screen.getByTestId("director-copy-ratio")).toHaveTextContent("CTA");
        expect(analysis).toHaveTextContent("#夏日清爽");
        expect(analysis).toHaveTextContent("120 BPM");

        // 分镜脚本表：6 行 + 合计 27.0s
        const rows = screen.getAllByTestId("director-shot-row");
        expect(rows).toHaveLength(6);
        expect(rows[0]).toHaveTextContent("01 · 痛点");
        expect(rows[0]).toHaveTextContent("3.0s");
        expect(rows[5]).toHaveTextContent("06 · 结尾钩子");
        expect(screen.getByTestId("director-total")).toHaveTextContent("6 镜 · 27.0s");

        // 状态栏
        expect(screen.getByTestId("director-status-shots")).toHaveTextContent("分镜 6/6 · 27s");
        expect(screen.getByTestId("director-status-compliance")).toHaveTextContent("合规 4/4 通过");
        expect(screen.getByTestId("director-statusbar")).toHaveTextContent("AI内容已标识");
    });

    it("switches between storyboard and voice-over views", () => {
        render(<DirectorPage />);

        const boardTab = screen.getByTestId("director-tab-board");
        const voiceTab = screen.getByTestId("director-tab-voiceover");
        expect(boardTab).toHaveAttribute("aria-selected", "true");
        expect(screen.getByTestId("director-pane-board")).toBeVisible();
        expect(screen.getByTestId("director-pane-voiceover")).not.toBeVisible();

        fireEvent.click(voiceTab);
        expect(voiceTab).toHaveAttribute("aria-selected", "true");
        expect(boardTab).toHaveAttribute("aria-selected", "false");
        expect(screen.getByTestId("director-pane-voiceover")).toBeVisible();
        expect(screen.getByTestId("director-pane-board")).not.toBeVisible();

        const items = screen.getAllByTestId("director-voiceover-item");
        expect(items).toHaveLength(6);
        expect(items[0]).toHaveTextContent("01 痛点 · 3s");
        expect(items[0]).toHaveTextContent("情绪：共鸣吐槽 · 语速偏快");
        expect(items[1]).toHaveTextContent("4.5s");

        fireEvent.click(boardTab);
        expect(screen.getByTestId("director-pane-board")).toBeVisible();
    });

    it("selects storyboard rows with click and keyboard and links the preview controls", () => {
        render(<DirectorPage />);

        const rows = screen.getAllByTestId("director-shot-row");
        expect(rows[0]).toHaveAttribute("aria-selected", "false");

        fireEvent.click(rows[2]);
        expect(rows[2]).toHaveAttribute("aria-selected", "true");
        expect(screen.getByTestId("director-selected")).toHaveTextContent("03 · 效果验证");
        expect(screen.getByTestId("director-preview-shot")).toHaveTextContent("03 · 验证");

        // 再次点击取消选中
        fireEvent.click(rows[2]);
        expect(rows[2]).toHaveAttribute("aria-selected", "false");
        expect(screen.queryByTestId("director-preview-shot")).not.toBeInTheDocument();

        // 键盘 Enter 选中，空格取消
        rows[4].focus();
        fireEvent.keyDown(rows[4], { key: "Enter" });
        expect(rows[4]).toHaveAttribute("aria-selected", "true");
        fireEvent.keyDown(rows[4], { key: " " });
        expect(rows[4]).toHaveAttribute("aria-selected", "false");

        // 预览上一个 / 下一个联动选中镜头
        fireEvent.click(screen.getByTestId("director-preview-next"));
        expect(screen.getByTestId("director-preview-shot")).toHaveTextContent("01 · 痛点");
        fireEvent.click(screen.getByTestId("director-preview-next"));
        expect(screen.getByTestId("director-preview-shot")).toHaveTextContent("02 · 登场");
        fireEvent.click(screen.getByTestId("director-preview-prev"));
        expect(screen.getByTestId("director-preview-shot")).toHaveTextContent("01 · 痛点");

        // 播放 / 暂停切换
        const playButton = screen.getByTestId("director-preview-play");
        expect(playButton).toHaveAttribute("aria-pressed", "false");
        fireEvent.click(playButton);
        expect(playButton).toHaveAttribute("aria-pressed", "true");
        expect(playButton).toHaveAccessibleName(i18n.t("director.analysis.pause"));
    });

    it("runs the AI rewrite demo state and opens the workflow foundation dialog", async () => {
        render(<DirectorPage />);

        const rewrite = screen.getByTestId("director-rewrite");
        expect(rewrite).toBeEnabled();
        fireEvent.click(rewrite);
        expect(rewrite).toBeDisabled();
        expect(rewrite).toHaveTextContent(i18n.t("director.actions.rewritten"));

        fireEvent.click(screen.getByTestId("director-next"));
        const dialog = await screen.findByRole("dialog");
        expect(dialog).toHaveTextContent(i18n.t("director.workflow.dialogTitle"));
        expect(dialog).toHaveTextContent("脚本体检 4/4");
        expect(dialog).toHaveTextContent("下一步「前期筹备」页面将在后续版本开放");

        const steps = within(dialog).getAllByTestId("director-workflow-step");
        expect(steps).toHaveLength(DIRECTOR_WORKFLOW_STEPS.length);
        expect(steps[0]).toHaveAttribute("data-step-status", "current");
        expect(steps[1]).toHaveAttribute("data-step-status", "upcoming");
        expect(steps[1]).toHaveTextContent("前期筹备");

        fireEvent.click(within(dialog).getByRole("button", { name: i18n.t("director.actions.close") }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        // 底部下一步按钮同样打开工作流弹窗
        fireEvent.click(screen.getByTestId("director-next-banner-button"));
        expect(await screen.findByRole("dialog")).toBeInTheDocument();
    });
});
