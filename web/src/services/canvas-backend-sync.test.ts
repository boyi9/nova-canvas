import { describe, expect, it } from "vitest";

import { decideSyncDirection, projectSignature, toLocalPatch, toRemoteDoc } from "./canvas-backend-sync";
import type { CanvasProject } from "@/stores/canvas/use-canvas-store";

const project = {
    id: "local-1",
    title: "demo-canvas",
    createdAt: "2026-12-28T00:00:00.000Z",
    updatedAt: "2026-12-28T01:00:00.000Z",
    nodes: [
        {
            id: "n1",
            type: "rectangle",
            title: "bg-rect",
            position: { x: 100, y: 200 },
            width: 300,
            height: 150,
            zIndex: 2,
            metadata: { fill: "#ff0000", strokeWidth: 1 },
        },
        {
            id: "n2",
            type: "text",
            title: "headline",
            position: { x: 0, y: 0 },
            width: 200,
            height: 60,
            metadata: { content: "promo" },
        },
    ],
    connections: [{ id: "c1", fromNodeId: "n1", toNodeId: "n2", fromAnchor: "right", toAnchor: "left" }],
    chatSessions: [],
    activeChatId: null,
    backgroundMode: "dots",
    showImageInfo: true,
    viewport: { x: 10, y: 20, k: 1.5 },
    viewportSize: { width: 1280, height: 720 },
} satisfies CanvasProject;

describe("canvas-backend-sync mapping", () => {
    it("toRemoteDoc maps nodes to elements (id/type first-class), passthrough canvas fields", () => {
        const doc = toRemoteDoc(project);
        const elements = doc.elements as Array<Record<string, unknown>>;

        expect(elements).toHaveLength(2);
        expect(elements[0]).toMatchObject({ id: "n1", type: "rectangle", width: 300, height: 150, zIndex: 2 });
        expect((elements[0].metadata as Record<string, unknown>).fill).toBe("#ff0000");
        expect(doc.connections).toEqual(project.connections);
        expect(doc.title).toBe("demo-canvas");
        expect(doc.viewport).toEqual({ x: 10, y: 20, k: 1.5 });
        expect(doc.backgroundMode).toBe("dots");
    });

    it("toRemoteDoc -> toLocalPatch round trip loses nothing (refresh restore basis)", () => {
        const remote = toRemoteDoc(project);
        const patched = { ...project, ...toLocalPatch(remote) };

        expect(patched.nodes).toEqual(project.nodes);
        expect(patched.connections).toEqual(project.connections);
        expect(patched.viewport).toEqual(project.viewport);
        expect(patched.viewportSize).toEqual(project.viewportSize);
        expect(patched.backgroundMode).toBe("dots");
        expect(patched.showImageInfo).toBe(true);
        expect(patched.activeChatId).toBeNull();
    });

    it("toLocalPatch applies safe defaults for empty remote docs", () => {
        const patch = toLocalPatch({ elements: [] });
        expect(patch.nodes).toEqual([]);
        expect(patch.connections).toEqual([]);
        expect(patch.backgroundMode).toBe("lines");
        expect(patch.viewport).toEqual({ x: 0, y: 0, k: 1 });
    });

    it("toLocalPatch tolerates missing fields / bad numbers", () => {
        const patch = toLocalPatch({
            elements: [{ id: "n9", type: "circle", position: { x: "bad", y: 5 }, width: "40" }, {}],
        });
        expect(patch.nodes?.[0]).toMatchObject({ id: "n9", type: "circle" });
        expect(patch.nodes?.[0].position).toEqual({ x: 0, y: 5 });
        expect(patch.nodes?.[0].width).toBe(40);
        expect(patch.nodes?.[1]).toMatchObject({ id: "", type: "text" });
    });

    it("projectSignature ignores updatedAt, reflects content changes", () => {
        const a = projectSignature(project);
        const b = projectSignature({ ...project, updatedAt: "2026-12-28T09:00:00.000Z" });
        const c = projectSignature({ ...project, nodes: [...project.nodes, { id: "n3", type: "text", title: "new", position: { x: 1, y: 1 }, width: 1, height: 1 }] });

        expect(a).toBe(b);
        expect(a).not.toBe(c);
    });
});

describe("decideSyncDirection (谁有变更谁赢)", () => {
    const base = { localSig: "sig-local", localHasContent: true, localUpdated: 1_000, remoteUpdated: 500 };

    it("pushes local when the remote doc is empty", () => {
        expect(decideSyncDirection({ ...base, hasRemoteContent: false, syncedSig: undefined })).toBe("push-local");
        expect(decideSyncDirection({ ...base, hasRemoteContent: false, syncedSig: base.localSig })).toBe("push-local");
    });

    it("pushes local when local changed since the last synced signature (persisted across refreshes)", () => {
        expect(decideSyncDirection({ ...base, hasRemoteContent: true, syncedSig: "sig-old" })).toBe("push-local");
    });

    it("applies remote on first sync when the remote is newer", () => {
        expect(decideSyncDirection({ ...base, hasRemoteContent: true, syncedSig: undefined, localUpdated: 100, remoteUpdated: 500 })).toBe("apply-remote");
    });

    it("pushes local on first sync when local has content and is newer (prevents stale-remote overwrite)", () => {
        expect(decideSyncDirection({ ...base, hasRemoteContent: true, syncedSig: undefined, localUpdated: 900, remoteUpdated: 500 })).toBe("push-local");
    });

    it("applies remote on first sync when local is empty (never clobber remote content with an empty canvas)", () => {
        expect(decideSyncDirection({ ...base, hasRemoteContent: true, syncedSig: undefined, localHasContent: false, localUpdated: 900, remoteUpdated: 500 })).toBe("apply-remote");
    });

    it("applies remote when local is unchanged since the last sync", () => {
        expect(decideSyncDirection({ ...base, hasRemoteContent: true, syncedSig: base.localSig })).toBe("apply-remote");
    });
});
