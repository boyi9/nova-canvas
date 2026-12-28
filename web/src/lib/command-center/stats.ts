import type { CanvasProject } from "@/stores/canvas/use-canvas-store";

export type CommandCenterStats = {
    canvasCount: number;
    nodeCount: number;
    connectionCount: number;
    recentUpdatedCount: number;
};

export const RECENT_WINDOW_DAYS = 7;
export const RECENT_PROJECT_LIMIT = 4;

const DAY_MS = 24 * 60 * 60 * 1000;

type ProjectLike = {
    nodes: readonly unknown[];
    connections: readonly unknown[];
    updatedAt: string;
};

function toTimestamp(value: string): number {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

/** 指挥中心数据统计卡片：画布总数、图元总数、连线总数、近 N 天有更新的画布数。 */
export function computeCommandCenterStats(projects: readonly ProjectLike[], now: number = Date.now(), windowDays: number = RECENT_WINDOW_DAYS): CommandCenterStats {
    const threshold = now - Math.max(0, windowDays) * DAY_MS;
    return projects.reduce<CommandCenterStats>(
        (acc, project) => {
            acc.canvasCount += 1;
            acc.nodeCount += project.nodes.length;
            acc.connectionCount += project.connections.length;
            if (toTimestamp(project.updatedAt) >= threshold) acc.recentUpdatedCount += 1;
            return acc;
        },
        { canvasCount: 0, nodeCount: 0, connectionCount: 0, recentUpdatedCount: 0 },
    );
}

/** 按更新时间倒序排列（不修改传入数组）；无效时间排到最后。 */
export function sortProjectsByUpdated<T extends Pick<CanvasProject, "updatedAt">>(projects: readonly T[]): T[] {
    return [...projects].sort((a, b) => toTimestamp(b.updatedAt) - toTimestamp(a.updatedAt));
}

/** 最近项目：按更新时间倒序取前 limit 个。 */
export function pickRecentProjects<T extends Pick<CanvasProject, "updatedAt">>(projects: readonly T[], limit: number = RECENT_PROJECT_LIMIT): T[] {
    if (limit <= 0) return [];
    return sortProjectsByUpdated(projects).slice(0, limit);
}

/** 画布列表搜索：忽略大小写，按标题子串匹配。 */
export function filterProjectsByTitle<T extends Pick<CanvasProject, "title">>(projects: readonly T[], query: string): T[] {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return [...projects];
    return projects.filter((project) => project.title.toLowerCase().includes(keyword));
}
