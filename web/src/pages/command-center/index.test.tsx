// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";

import "@/i18n";
import i18n from "@/i18n";
import CommandCenterPage from "@/pages/command-center";
import { useCanvasStore, type CanvasProject } from "@/stores/canvas/use-canvas-store";
import { useCanvasUiStore } from "@/stores/canvas/use-canvas-ui-store";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.now();

function makeProject(id: string, title: string, updatedAt: string, nodeCount = 0, connectionCount = 0): CanvasProject {
    return {
        id,
        title,
        createdAt: updatedAt,
        updatedAt,
        nodes: Array.from({ length: nodeCount }, (_, index) => ({ id: `${id}-n${index}` })) as unknown as CanvasProject["nodes"],
        connections: Array.from({ length: connectionCount }, (_, index) => ({ id: `${id}-c${index}` })) as unknown as CanvasProject["connections"],
        chatSessions: [],
        activeChatId: null,
        backgroundMode: "lines",
        showImageInfo: false,
        viewport: { x: 0, y: 0, k: 1 },
    };
}

function renderPage() {
    return render(
        <MemoryRouter initialEntries={["/command-center"]}>
            <Routes>
                <Route path="/command-center" element={<CommandCenterPage />} />
                <Route path="/canvas/:id" element={<div data-testid="canvas-route">canvas</div>} />
            </Routes>
        </MemoryRouter>,
    );
}

describe("command center page", () => {
    beforeEach(() => {
        useCanvasStore.setState({ hydrated: true, projects: [] });
        useCanvasUiStore.setState({ selectedProjectIds: [], deleteProjectIds: [], editingProjectId: null, editingProjectTitle: "" });
    });

    it("renders stats cards, recent projects and the canvas list", () => {
        const older = makeProject("older", "Alpha", new Date(NOW - 10 * DAY).toISOString(), 2, 1);
        const newest = makeProject("newest", "Beta", new Date(NOW - 1 * 60 * 60 * 1000).toISOString(), 1, 2);
        const mid = makeProject("mid", "Gamma", new Date(NOW - 2 * DAY).toISOString(), 0, 0);
        useCanvasStore.setState({ hydrated: true, projects: [older, mid, newest] });

        renderPage();

        expect(screen.getByTestId("command-center")).toBeInTheDocument();
        expect(screen.getByTestId("stat-canvas-count-value")).toHaveTextContent("3");
        expect(screen.getByTestId("stat-node-count-value")).toHaveTextContent("3");
        expect(screen.getByTestId("stat-connection-count-value")).toHaveTextContent("3");
        expect(screen.getByTestId("stat-recent-count-value")).toHaveTextContent("2");

        const recent = screen.getAllByTestId("recent-project");
        expect(recent.map((item) => item.querySelector("h3")?.textContent)).toEqual(["Beta", "Gamma", "Alpha"]);

        const rows = screen.getAllByTestId("canvas-row");
        expect(rows).toHaveLength(3);
        expect(rows[0]).toHaveTextContent("Beta");
        expect(rows[0]).toHaveTextContent(i18n.t("commandCenter.list.stats", { nodes: 1, connections: 2 }));
        expect(rows[2]).toHaveTextContent("Alpha");
    });

    it("shows the empty state when there are no projects", () => {
        renderPage();

        expect(screen.getByTestId("stat-canvas-count-value")).toHaveTextContent("0");
        expect(screen.getByTestId("recent-empty")).toBeInTheDocument();
        expect(screen.getByTestId("canvas-list")).toHaveTextContent(i18n.t("commandCenter.list.empty"));
    });

    it("creates a new canvas and opens it", () => {
        renderPage();

        fireEvent.click(screen.getByTestId("command-center-create"));

        const projects = useCanvasStore.getState().projects;
        expect(projects).toHaveLength(1);
        expect(projects[0].title).toBe(i18n.t("canvas.defaultTitle", { count: 1 }));
        expect(screen.getByTestId("canvas-route")).toBeInTheDocument();
    });

    it("renames a project inline and updates updatedAt", () => {
        const project = makeProject("p1", "Alpha", new Date(NOW - 2 * DAY).toISOString());
        useCanvasStore.setState({ hydrated: true, projects: [project] });
        renderPage();

        fireEvent.click(screen.getByRole("button", { name: i18n.t("commandCenter.list.renameAria", { name: "Alpha" }) }));
        const input = screen.getByTestId("canvas-rename-input");
        fireEvent.change(input, { target: { value: "  Beta Canvas  " } });
        fireEvent.click(screen.getByTestId("canvas-rename-save"));

        const updated = useCanvasStore.getState().projects[0];
        expect(updated.title).toBe("Beta Canvas");
        expect(Date.parse(updated.updatedAt)).toBeGreaterThanOrEqual(NOW - 5000);
        expect(screen.queryByTestId("canvas-rename-input")).not.toBeInTheDocument();
        expect(screen.getByTestId("canvas-row")).toHaveTextContent("Beta Canvas");
    });

    it("cancels renaming with the cancel button and keeps the original title", () => {
        useCanvasStore.setState({ hydrated: true, projects: [makeProject("p1", "Alpha", new Date(NOW).toISOString())] });
        renderPage();

        fireEvent.click(screen.getByRole("button", { name: i18n.t("commandCenter.list.renameAria", { name: "Alpha" }) }));
        fireEvent.change(screen.getByTestId("canvas-rename-input"), { target: { value: "Changed" } });
        fireEvent.click(screen.getByTestId("canvas-rename-cancel"));

        expect(useCanvasStore.getState().projects[0].title).toBe("Alpha");
        expect(screen.queryByTestId("canvas-rename-input")).not.toBeInTheDocument();
    });

    it("filters the canvas list by title", () => {
        useCanvasStore.setState({
            hydrated: true,
            projects: [makeProject("a", "新品发布画布", new Date(NOW).toISOString()), makeProject("b", "Launch Plan", new Date(NOW - 1000).toISOString())],
        });
        renderPage();

        fireEvent.change(screen.getByTestId("canvas-search"), { target: { value: "launch" } });
        let rows = screen.getAllByTestId("canvas-row");
        expect(rows).toHaveLength(1);
        expect(rows[0]).toHaveTextContent("Launch Plan");

        fireEvent.change(screen.getByTestId("canvas-search"), { target: { value: "不存在" } });
        rows = screen.queryAllByTestId("canvas-row");
        expect(rows).toHaveLength(0);
        expect(screen.getByTestId("canvas-list-empty")).toBeInTheDocument();
    });

    it("deletes a project after confirming in the shared dialog", () => {
        useCanvasStore.setState({ hydrated: true, projects: [makeProject("p1", "Alpha", new Date(NOW).toISOString())] });
        renderPage();

        fireEvent.click(screen.getByRole("button", { name: i18n.t("commandCenter.list.deleteAria", { name: "Alpha" }) }));
        const dialog = screen.getByRole("dialog");
        expect(dialog).toHaveTextContent(i18n.t("canvas.project.deleteTitle"));

        fireEvent.click(within(dialog).getByRole("button", { name: i18n.t("common.delete") }));

        expect(useCanvasStore.getState().projects).toEqual([]);
        expect(screen.getByTestId("canvas-list")).toHaveTextContent(i18n.t("commandCenter.list.empty"));
    });

    it("shows a loading placeholder while the canvas store is not hydrated", () => {
        useCanvasStore.setState({ hydrated: false, projects: [] });
        renderPage();

        expect(screen.getByTestId("command-center-loading")).toBeInTheDocument();
    });
});
