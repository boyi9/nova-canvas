import { describe, expect, it } from "vitest";

import { computeCommandCenterStats, filterProjectsByTitle, pickRecentProjects, sortProjectsByUpdated } from "@/lib/command-center/stats";

type MiniProject = { id: string; title: string; updatedAt: string; nodes: unknown[]; connections: unknown[] };

const NOW = Date.parse("2026-12-28T12:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;

function makeProject(id: string, title: string, daysAgo: number, nodeCount = 1, connectionCount = 0): MiniProject {
    return {
        id,
        title,
        updatedAt: new Date(NOW - daysAgo * DAY).toISOString(),
        nodes: Array.from({ length: nodeCount }, (_, index) => ({ id: `${id}-n${index}` })),
        connections: Array.from({ length: connectionCount }, (_, index) => ({ id: `${id}-c${index}` })),
    };
}

describe("command center stats helpers", () => {
    it("computes canvas/node/connection totals and recent updates within the window", () => {
        const projects = [makeProject("a", "A", 1, 3, 2), makeProject("b", "B", 6, 1, 4), makeProject("c", "C", 30, 5, 1)];

        expect(computeCommandCenterStats(projects, NOW)).toEqual({
            canvasCount: 3,
            nodeCount: 9,
            connectionCount: 7,
            recentUpdatedCount: 2,
        });
        expect(computeCommandCenterStats([], NOW)).toEqual({ canvasCount: 0, nodeCount: 0, connectionCount: 0, recentUpdatedCount: 0 });
        expect(computeCommandCenterStats(projects, NOW, 60).recentUpdatedCount).toBe(3);
    });

    it("treats invalid dates as oldest instead of crashing", () => {
        const projects = [makeProject("ok", "OK", 1), { id: "bad", title: "Bad", updatedAt: "not-a-date", nodes: [], connections: [] }];
        expect(computeCommandCenterStats(projects, NOW).recentUpdatedCount).toBe(1);
        expect(sortProjectsByUpdated(projects).map((p) => p.id)).toEqual(["ok", "bad"]);
    });

    it("sorts projects by updatedAt descending without mutating the input", () => {
        const projects = [makeProject("old", "Old", 10), makeProject("new", "New", 1), makeProject("mid", "Mid", 5)];
        const sorted = sortProjectsByUpdated(projects);

        expect(sorted.map((p) => p.id)).toEqual(["new", "mid", "old"]);
        expect(projects.map((p) => p.id)).toEqual(["old", "new", "mid"]);
    });

    it("picks recent projects with a limit", () => {
        const projects = [makeProject("a", "A", 4), makeProject("b", "B", 1), makeProject("c", "C", 3), makeProject("d", "D", 2), makeProject("e", "E", 5)];

        expect(pickRecentProjects(projects, 3).map((p) => p.id)).toEqual(["b", "d", "c"]);
        expect(pickRecentProjects(projects)).toHaveLength(4);
        expect(pickRecentProjects(projects, 0)).toEqual([]);
    });

    it("filters projects by title case-insensitively and trims the query", () => {
        const projects = [makeProject("a", "新品发布画布", 1), makeProject("b", "Launch Plan", 2), makeProject("c", "夏季 campaign", 3)];

        expect(filterProjectsByTitle(projects, "").map((p) => p.id)).toEqual(["a", "b", "c"]);
        expect(filterProjectsByTitle(projects, "  launch ").map((p) => p.id)).toEqual(["b"]);
        expect(filterProjectsByTitle(projects, "画布").map((p) => p.id)).toEqual(["a"]);
        expect(filterProjectsByTitle(projects, "不存在")).toEqual([]);
    });
});
