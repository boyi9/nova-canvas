import { NovaSDK } from "@/sdk/client";
import { NovaSDKError } from "@/sdk/types";
import type { CanvasConnection, CanvasNodeData } from "@/types/canvas";
import type { CanvasProject } from "@/stores/canvas/use-canvas-store";
import { useCanvasStore } from "@/stores/canvas/use-canvas-store";

/**
 * 画布 ⇄ 后端同步服务（创作域核心页联调）。
 *
 * 数据流向：
 *  1. 启动：本地画布项目与后端项目建立映射（不存在则创建），拉取后端画布文档；
 *     方向判定（谁有变更谁赢）：
 *       - 远端为空 → 推送本地；
 *       - 本地自上次同步后有变更（**持久化签名**比对，跨刷新有效）→ 推送本地；
 *       - 首次同步且本地有内容且本地比远端新（updatedAt 兜底）→ 推送本地，防止旧远端覆盖本地较新画布；
 *       - 其余 → 以远端为准应用到本地，保证刷新后数据不丢。
 *  2. 编辑：订阅 canvas store，变更后防抖 1.2s 全量保存（客户端为准），
 *     保存携带上次同步的远端 version 做 if_version 乐观锁；409 时重读远端最新版本后重推。
 *
 * 映射规则（与后端 canvasdoc 约定一致）：
 *  - nodes   → elements（id/type 为一等字段，title/position/width/height/zIndex/metadata 为属性）
 *  - 其余画布级字段（connections/chatSessions/viewport 等）→ 文档扩展字段原样透传
 *  - 本地项目 id（nanoid）→ 后端项目 id（uuid），映射存于 localStorage
 */

const SYNC_MAP_KEY = "nova-canvas:backend_sync:v1";
/** localId → { sig: 上次同步的本地签名, version: 上次同步的远端版本 }，持久化以便跨刷新判定。 */
const SYNC_STATE_KEY = "nova-canvas:backend_sync_state:v1";
const SYNC_DEBOUNCE_MS = 1200;

export type CanvasRemoteDoc = {
    version?: number;
    updated_at?: string;
    elements?: Array<Record<string, unknown>>;
    connections?: CanvasConnection[];
    title?: string;
    [key: string]: unknown;
};

type SyncMap = Record<string, string>;
type SyncEntry = { sig: string; version: number };

let sdk: NovaSDK | null = null;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let syncSubscribed = false;
let syncStateCache: Record<string, SyncEntry> | null = null;

export function setCanvasBackendSDK(instance: NovaSDK) {
    sdk = instance;
}

function getSDK(): NovaSDK | null {
    if (sdk) return sdk;
    if (typeof window === "undefined") return null;
    sdk = new NovaSDK();
    return sdk;
}

export function readSyncMap(): SyncMap {
    if (typeof localStorage === "undefined") return {};
    try {
        return JSON.parse(localStorage.getItem(SYNC_MAP_KEY) || "{}") as SyncMap;
    } catch {
        return {};
    }
}

function writeSyncMap(map: SyncMap) {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(SYNC_MAP_KEY, JSON.stringify(map));
}

function loadSyncState(): Record<string, SyncEntry> {
    if (syncStateCache) return syncStateCache;
    if (typeof localStorage === "undefined") {
        syncStateCache = {};
        return syncStateCache;
    }
    try {
        syncStateCache = JSON.parse(localStorage.getItem(SYNC_STATE_KEY) || "{}") as Record<string, SyncEntry>;
    } catch {
        syncStateCache = {};
    }
    return syncStateCache;
}

function saveSyncState(state: Record<string, SyncEntry>) {
    syncStateCache = state;
    if (typeof localStorage !== "undefined") localStorage.setItem(SYNC_STATE_KEY, JSON.stringify(state));
}

function getSyncEntry(localId: string): SyncEntry | undefined {
    return loadSyncState()[localId];
}

function setSyncEntry(localId: string, entry: SyncEntry) {
    const state = loadSyncState();
    state[localId] = entry;
    saveSyncState(state);
}

function deleteSyncEntry(localId: string) {
    const state = loadSyncState();
    if (state[localId] === undefined) return;
    delete state[localId];
    saveSyncState(state);
}

/** 同步方向判定（纯函数）：远端为空/本地有未同步变更/首次同步且本地较新 → 推送本地；其余应用远端。 */
export function decideSyncDirection(params: { hasRemoteContent: boolean; syncedSig?: string; localSig: string; localHasContent: boolean; localUpdated: number; remoteUpdated: number }): "push-local" | "apply-remote" {
    if (!params.hasRemoteContent) return "push-local";
    if (params.syncedSig !== undefined && params.syncedSig !== params.localSig) return "push-local";
    // 首次同步（无持久化签名）时无法比对签名，用更新时间兜底：
    // 仅当本地确有内容且比远端新才推本地，避免空本地盖掉有内容的远端。
    if (params.syncedSig === undefined && params.localHasContent && params.localUpdated > params.remoteUpdated) return "push-local";
    return "apply-remote";
}

/** 全量保存：携带上次同步的远端版本做 if_version 乐观锁；409 时重读远端最新版本后重推（客户端为准，重读避免盲覆盖未知版本）。 */
async function saveCanvasWithLock(client: NovaSDK, remoteId: string, doc: Record<string, unknown>, baseVersion: number | undefined): Promise<number> {
    try {
        const saved = (await client.saveCanvas(remoteId, doc, baseVersion === undefined ? {} : { ifVersion: baseVersion })) as Record<string, unknown>;
        return Number(saved?.version || 0);
    } catch (error) {
        if (error instanceof NovaSDKError && error.code === 409) {
            const latest = (await client.getCanvas(remoteId)) as CanvasRemoteDoc;
            const saved = (await client.saveCanvas(remoteId, doc, { ifVersion: Number(latest.version || 0) })) as Record<string, unknown>;
            return Number(saved?.version || 0);
        }
        throw error;
    }
}

/** 本地画布文档 → 后端画布文档（全量）。 */
export function toRemoteDoc(project: CanvasProject): Record<string, unknown> {
    return {
        elements: project.nodes.map((node) => ({
            id: node.id,
            type: node.type,
            title: node.title,
            position: node.position,
            width: node.width,
            height: node.height,
            zIndex: node.zIndex,
            metadata: node.metadata,
        })),
        connections: project.connections,
        chatSessions: project.chatSessions,
        activeChatId: project.activeChatId,
        backgroundMode: project.backgroundMode,
        showImageInfo: project.showImageInfo,
        viewport: project.viewport,
        viewportSize: project.viewportSize,
        title: project.title,
    };
}

/** 后端画布文档 → 本地项目 patch（经 sanitizeCanvasProject 清洗后生效）。 */
export function toLocalPatch(remote: CanvasRemoteDoc): Partial<CanvasProject> {
    const nodes: CanvasNodeData[] = (remote.elements || []).map((el) => {
        const position = (el.position as { x: number; y: number } | undefined) || { x: 0, y: 0 };
        return {
            id: String(el.id ?? ""),
            type: String(el.type ?? "text"),
            title: String(el.title ?? ""),
            position: { x: Number(position.x) || 0, y: Number(position.y) || 0 },
            width: Number(el.width) || 0,
            height: Number(el.height) || 0,
            zIndex: typeof el.zIndex === "number" ? el.zIndex : undefined,
            metadata: (el.metadata as CanvasNodeData["metadata"]) || undefined,
        };
    });
    return {
        nodes,
        connections: Array.isArray(remote.connections) ? (remote.connections as CanvasConnection[]) : [],
        chatSessions: Array.isArray(remote.chatSessions) ? (remote.chatSessions as CanvasProject["chatSessions"]) : [],
        activeChatId: (remote.activeChatId as string | null) ?? null,
        backgroundMode: (remote.backgroundMode as CanvasProject["backgroundMode"]) || "lines",
        showImageInfo: Boolean(remote.showImageInfo),
        viewport: (remote.viewport as CanvasProject["viewport"]) || { x: 0, y: 0, k: 1 },
        viewportSize: (remote.viewportSize as CanvasProject["viewportSize"]) || undefined,
    };
}

/** 签名：仅比较同步关注的内容，避免把 updatedAt 这类无意义字段算进脏检查。 */
export function projectSignature(project: CanvasProject): string {
    return JSON.stringify(toRemoteDoc(project));
}

/** 为本地项目找到（或创建）后端项目并写入映射；远端项目与本地按标题匹配。
 *  匹配时排除已被其它本地项目占用的远端项目，避免多个本地同名项目绑到同一远端互相覆盖。 */
async function ensureBackendProject(localId: string, project: CanvasProject, map: SyncMap): Promise<string | null> {
    const client = getSDK();
    if (!client) return null;
    const existing = map[localId];
    if (existing) return existing;

    const occupied = new Set(Object.entries(map).map(([, remoteId]) => remoteId));
    // 先按标题精确匹配（避免重复创建同名项目），再退化为新建
    const list = await client.listProjects(100, 0);
    const match = (list.projects as Array<Record<string, unknown>>).filter((item) => item.name === project.title && !occupied.has(String(item.id || ""))).sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")))[0];
    if (match?.id) {
        map[localId] = String(match.id);
        writeSyncMap(map);
        return String(match.id);
    }

    const created = (await client.createProject(project.title || "Untitled Canvas", "canvas")) as Record<string, unknown>;
    if (!created?.id) return null;
    map[localId] = String(created.id);
    writeSyncMap(map);
    return String(created.id);
}

/** 拉取单个项目的远端画布并按"谁有变更谁赢"合并：
 *  - 远端为空（version 0）→ 推送本地
 *  - 本地自上次同步后有变更（**持久化签名**比对，跨刷新有效）→ 推送本地
 *  - 首次同步且本地有内容且本地较新（updatedAt 兜底）→ 推送本地
 *  - 其余（首次同步/本地无新改动）→ 以远端为准应用到本地，保证刷新后不丢数据 */
export async function syncProjectFromBackend(localId: string, project: CanvasProject, map: SyncMap = readSyncMap()): Promise<"applied-remote" | "pushed-local" | "skipped"> {
    const client = getSDK();
    if (!client) return "skipped";
    const remoteId = await ensureBackendProject(localId, project, map);
    if (!remoteId) return "skipped";

    const remote = (await client.getCanvas(remoteId)) as CanvasRemoteDoc;
    const remoteVersion = Number(remote.version || 0);
    const hasRemoteContent = remoteVersion > 0 && Array.isArray(remote.elements) && remote.elements.length > 0;
    const signature = projectSignature(project);
    const synced = getSyncEntry(localId);

    const direction = decideSyncDirection({
        hasRemoteContent,
        syncedSig: synced?.sig,
        localSig: signature,
        localHasContent: project.nodes.length > 0 || project.connections.length > 0 || (project.chatSessions?.length ?? 0) > 0,
        localUpdated: Date.parse(project.updatedAt || "") || 0,
        remoteUpdated: Date.parse(String(remote.updated_at || "")) || 0,
    });

    if (direction === "push-local") {
        const newVersion = await saveCanvasWithLock(client, remoteId, toRemoteDoc(project), synced?.version);
        setSyncEntry(localId, { sig: signature, version: newVersion });
        return "pushed-local";
    }

    // 以远端为准应用到本地
    const store = useCanvasStore.getState();
    store.updateProject(localId, toLocalPatch(remote));
    if (remote.title && remote.title !== project.title) store.renameProject(localId, remote.title);
    const applied = useCanvasStore.getState().projects.find((item) => item.id === localId);
    setSyncEntry(localId, { sig: projectSignature(applied || project), version: remoteVersion });
    return "applied-remote";
}

async function flushSync() {
    flushTimer = null;
    const client = getSDK();
    if (!client) return;
    const map = readSyncMap();
    const store = useCanvasStore.getState();
    for (const project of store.projects) {
        try {
            const signature = projectSignature(project);
            const synced = getSyncEntry(project.id);
            if (synced && synced.sig === signature) continue;
            const remoteId = await ensureBackendProject(project.id, project, map);
            if (!remoteId) continue;
            const newVersion = await saveCanvasWithLock(client, remoteId, toRemoteDoc(project), synced?.version);
            setSyncEntry(project.id, { sig: signature, version: newVersion });
        } catch {
            // 单项目失败不阻塞其余项目，待下次变更重试
        }
    }
    // 本地已删除的项目同步删除远端
    for (const [localId, remoteId] of Object.entries(map)) {
        if (store.projects.some((project) => project.id === localId)) continue;
        delete map[localId];
        writeSyncMap(map);
        deleteSyncEntry(localId);
        void client.deleteProject(remoteId).catch(() => undefined);
    }
}

function scheduleFlush() {
    if (flushTimer) return;
    flushTimer = setTimeout(flushSync, SYNC_DEBOUNCE_MS);
}

/** 启动画布 ⇄ 后端同步（幂等）：拉取远端 + 订阅本地变更实时保存。
 *  无 token 时本调用不做任何持久副作用（不订阅、不置位），后续再次进入画布页会重试——
 *  token 由外部注入（本仓库无内置登录页），进入画布前通常已就绪。 */
export async function initCanvasBackendSync(): Promise<{ started: boolean; token: boolean }> {
    const token = typeof localStorage !== "undefined" ? localStorage.getItem("nova_token") : null;
    if (!token) return { started: false, token: false };
    if (syncSubscribed) return { started: true, token: true };
    syncSubscribed = true;

    const store = useCanvasStore;
    // 等 store 水合完成再拉取，避免远端数据被水合覆盖
    if (!store.getState().hydrated) {
        await new Promise<void>((resolve) => {
            const unsubscribe = store.subscribe((state) => {
                if (!state.hydrated) return;
                unsubscribe();
                resolve();
            });
        });
    }

    const map = readSyncMap();
    await Promise.all(store.getState().projects.map((project) => syncProjectFromBackend(project.id, project, map).catch(() => undefined)));

    // 补拉：后端已有内容但本地缺失的画布（本地存储被清空/换浏览器场景），在本地重建
    try {
        const list = await getSDK()!.listProjects(100, 0);
        const mappedRemote = new Set(Object.values(map));
        for (const item of list.projects as Array<Record<string, unknown>>) {
            const remoteId = String(item.id || "");
            if (!remoteId) continue;
            // 仅跳过「已映射且本地项目仍在」的远端项目；映射悬空（本地已丢失）时需要重建
            if (mappedRemote.has(remoteId) && Object.entries(map).some(([localId, rid]) => rid === remoteId && store.getState().projects.some((project) => project.id === localId))) continue;
            const remote = (await getSDK()!.getCanvas(remoteId)) as CanvasRemoteDoc;
            if (Number(remote.version || 0) <= 0) continue;
            const localId = store.getState().importProject({ title: String(item.name || "Canvas") });
            map[localId] = remoteId;
            writeSyncMap(map);
            const created = store.getState().projects.find((project) => project.id === localId);
            if (created) {
                await syncProjectFromBackend(localId, created, map).catch(() => undefined);
            }
        }
    } catch {
        // 项目列表拉取失败不阻塞后续订阅
    }

    store.subscribe(scheduleFlush);
    return { started: true, token: true };
}
