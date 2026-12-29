import { beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "@/i18n";
import { useErrorStore } from "@/lib/errors/error-store";
import type { WebdavSyncConfig } from "@/stores/use-config-store";

const mocks = vi.hoisted(() => {
    const localProject = { id: "local-1", title: "本地画布", updatedAt: "2026-01-01T00:00:00.000Z" };
    const remoteProject = { id: "remote-1", title: "远端画布", updatedAt: "2026-01-02T00:00:00.000Z" };
    return {
        localProject,
        remoteProject,
        canvasState: {
            hydrated: true,
            projects: [] as unknown[],
            replaceProjects: vi.fn(),
        },
        assetState: {
            hydrated: true,
            assets: [] as unknown[],
            replaceAssets: vi.fn(),
        },
        downloadWebdavFile: vi.fn(),
        uploadWebdavFile: vi.fn(),
    };
});

vi.mock("localforage", () => ({
    default: {
        createInstance: () => ({
            iterate: async () => {},
            clear: async () => {},
            setItem: async () => {},
        }),
    },
}));

vi.mock("@/services/webdav-sync", () => ({
    WEBDAV_MANIFEST_FILE_NAME: "manifest.json",
    downloadWebdavFile: mocks.downloadWebdavFile,
    uploadWebdavFile: mocks.uploadWebdavFile,
}));

vi.mock("@/stores/canvas/use-canvas-store", () => ({
    useCanvasStore: {
        getState: () => mocks.canvasState,
        subscribe: () => () => {},
    },
}));

vi.mock("@/stores/use-asset-store", () => ({
    useAssetStore: {
        getState: () => mocks.assetState,
        subscribe: () => () => {},
    },
}));

import { syncAppDataToWebdav } from "./app-sync";

const config: WebdavSyncConfig = {
    url: "https://dav.example.com",
    username: "user",
    password: "pass",
    directory: "nova-canvas",
    lastSyncedAt: "",
};

const remoteManifest = () =>
    new Blob(
        [
            JSON.stringify({
                app: "nova-canvas",
                version: 1,
                domain: "canvas",
                exportedAt: "2026-01-02T00:00:00.000Z",
                data: { projects: [mocks.remoteProject] },
                files: [],
            }),
        ],
        { type: "application/json" },
    );

describe("syncAppDataToWebdav rollback", () => {
    beforeEach(() => {
        useErrorStore.setState({ notices: [] });
        mocks.canvasState.projects = [mocks.localProject];
        mocks.canvasState.replaceProjects.mockReset().mockImplementation((projects: unknown[]) => {
            mocks.canvasState.projects = projects;
        });
        mocks.assetState.replaceAssets.mockReset();
        mocks.downloadWebdavFile.mockReset().mockImplementation(async (_config: WebdavSyncConfig, path: string) => {
            if (path === "canvas/manifest.json") return remoteManifest();
            return null;
        });
        mocks.uploadWebdavFile.mockReset().mockResolvedValue(undefined);
    });

    it("merges remote data and uploads the manifest on success", async () => {
        const result = await syncAppDataToWebdav(config);
        expect(result.projects).toBe(2);
        expect(result.mergedRemote).toBe(true);
        expect(mocks.canvasState.projects).toEqual([mocks.remoteProject, mocks.localProject]);
        expect(mocks.uploadWebdavFile).toHaveBeenCalledWith(config, "canvas/manifest.json", expect.any(Blob), "application/json");
        expect(useErrorStore.getState().notices).toHaveLength(0);
    });

    it("restores the local snapshot when uploading after the remote merge fails", async () => {
        mocks.uploadWebdavFile.mockImplementation(async (_config: WebdavSyncConfig, path: string) => {
            if (path === "canvas/manifest.json") throw new Error("上传画布清单失败");
        });

        await expect(syncAppDataToWebdav(config)).rejects.toThrow("上传画布清单失败");

        // 先写入合并结果，再在失败时回滚到操作前的本地画布
        expect(mocks.canvasState.replaceProjects).toHaveBeenCalledTimes(2);
        expect(mocks.canvasState.replaceProjects).toHaveBeenNthCalledWith(1, [mocks.remoteProject, mocks.localProject]);
        expect(mocks.canvasState.replaceProjects).toHaveBeenNthCalledWith(2, [mocks.localProject]);
        expect(mocks.canvasState.projects).toEqual([mocks.localProject]);

        const notices = useErrorStore.getState().notices;
        expect(notices).toHaveLength(1);
        expect(notices[0]).toMatchObject({
            source: "operation",
            message: "上传画布清单失败",
            hint: i18n.t("errors.rollback"),
        });
    });
});
