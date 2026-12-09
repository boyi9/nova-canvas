import { describe, expect, it } from "vitest";

import { canvasDocumentSnapshotEquals, createCanvasDocumentSnapshot, sanitizeCanvasProject, sanitizeViewportSize, type CanvasDocumentLike } from "./canvas-state";
import type { CanvasConnection, CanvasNodeData } from "@/types/canvas";

describe("createCanvasDocumentSnapshot", () => {
    it("fills a persisted or imported document with safe defaults", () => {
        const document = createCanvasDocumentSnapshot({
            nodes: undefined,
            connections: "broken",
            chatSessions: null,
            activeChatId: "",
            backgroundMode: "rainbow",
            showImageInfo: 1,
            viewport: { x: Number.NaN, y: 10, k: 99 },
        } as unknown as CanvasDocumentLike);

        expect(document).toEqual({
            nodes: [],
            connections: [],
            chatSessions: [],
            activeChatId: null,
            backgroundMode: "lines",
            showImageInfo: false,
            viewport: { x: 0, y: 10, k: 5 },
        });
    });

    it("keeps valid document fields", () => {
        const nodes = [{ id: "node" }] as unknown as CanvasNodeData[];
        const viewport = { x: 12, y: -20, k: 0.8 };
        const document = createCanvasDocumentSnapshot({ nodes, connections: [], chatSessions: [], activeChatId: "chat", backgroundMode: "dots", showImageInfo: true, viewport });
        expect(document.nodes).toBe(nodes);
        expect(document.activeChatId).toBe("chat");
        expect(document.backgroundMode).toBe("dots");
        expect(document.showImageInfo).toBe(true);
        expect(document.viewport).toEqual(viewport);
    });
});

describe("canvasDocumentSnapshotEquals", () => {
    it("uses reference equality for collections", () => {
        const nodes = [{ id: "node" }] as unknown as CanvasNodeData[];
        const base = createCanvasDocumentSnapshot({ nodes, viewport: { x: 0, y: 0, k: 1 } });
        expect(canvasDocumentSnapshotEquals(base, base)).toBe(true);
        expect(canvasDocumentSnapshotEquals(base, { ...base, viewport: { ...base.viewport } })).toBe(true);
        expect(canvasDocumentSnapshotEquals(base, { ...base, viewport: { ...base.viewport, x: 1 } })).toBe(false);
        expect(canvasDocumentSnapshotEquals(base, { ...base, nodes: [...nodes] })).toBe(false);
        expect(canvasDocumentSnapshotEquals(null, base)).toBe(false);
    });
});

describe("sanitizeViewportSize", () => {
    it("accepts a saved canvas size and rejects old or malformed sizes", () => {
        expect(sanitizeViewportSize({ width: 558, height: 800 })).toEqual({ width: 558, height: 800 });
        expect(sanitizeViewportSize(undefined)).toBeNull();
        expect(sanitizeViewportSize({ width: 0, height: 800 })).toBeNull();
        expect(sanitizeViewportSize({ width: Number.NaN, height: 800 })).toBeNull();
    });
});

describe("sanitizeCanvasProject", () => {
    it("repairs persisted project fields while preserving project metadata", () => {
        const project = {
            id: "p1",
            title: "My canvas",
            createdAt: "2026-01-01",
            updatedAt: "2026-01-02",
            nodes: null,
            connections: undefined,
            chatSessions: [],
            activeChatId: "chat-1",
            backgroundMode: "blank",
            showImageInfo: true,
            viewport: { x: 4, y: 8, k: 1000 },
        };

        expect(sanitizeCanvasProject(project)).toEqual({
            ...project,
            nodes: [],
            connections: [],
            chatSessions: [],
            activeChatId: "chat-1",
            backgroundMode: "blank",
            showImageInfo: true,
            viewport: { x: 4, y: 8, k: 5 },
        });
    });

    it("preserves the saved viewport size for import/export round trips", () => {
        const project = sanitizeCanvasProject({ viewportSize: { width: 558, height: 800 } });
        expect(project.viewportSize).toEqual({ width: 558, height: 800 });
    });

    it("keeps only well-formed connections and valid anchor/routing fields", () => {
        const project = sanitizeCanvasProject({
            connections: [
                { id: "c1", fromNodeId: "a", toNodeId: "b" },
                { id: "c2", fromNodeId: "a", toNodeId: "b", fromAnchor: "top", toAnchor: "bottom", routing: "orthogonal" },
                { id: "c3", fromNodeId: "a", toNodeId: "b", fromAnchor: "middle", routing: "wavy" },
                { id: "", fromNodeId: "a", toNodeId: "b" },
                { id: "c4", fromNodeId: "a" },
                { id: "c5", fromNodeId: "a", toNodeId: "b", extra: true },
                null,
                "broken",
            ],
        });

        expect(project.connections).toEqual([
            { id: "c1", fromNodeId: "a", toNodeId: "b" },
            { id: "c2", fromNodeId: "a", toNodeId: "b", fromAnchor: "top", toAnchor: "bottom", routing: "orthogonal" },
            { id: "c3", fromNodeId: "a", toNodeId: "b" },
            { id: "c5", fromNodeId: "a", toNodeId: "b" },
        ]);
    });

    it("does not sanitize connections inside history snapshots (reference equality)", () => {
        const connections = [{ id: "c1", fromNodeId: "a", toNodeId: "b", routing: "wavy" }] as unknown as CanvasConnection[];
        const snapshot = createCanvasDocumentSnapshot({ connections });
        expect(snapshot.connections).toBe(connections);
    });
});
