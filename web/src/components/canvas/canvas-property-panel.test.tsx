import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// 初始化 i18n（同步），使组件内 t() 渲染 zh-CN 文案。
import "@/i18n";
import { CanvasPropertyPanel, type NodeGeometryPatch } from "./canvas-property-panel";
import { CanvasNodeType, type CanvasNodeData } from "@/types/canvas";

const shapeNode = (overrides: Partial<CanvasNodeData> = {}): CanvasNodeData => ({
    id: "rectangle-1",
    type: CanvasNodeType.Rectangle,
    title: "封面图元",
    position: { x: 100, y: 120 },
    width: 320,
    height: 200,
    metadata: { fill: "#ff0000", stroke: "#00ff00", strokeWidth: 4, cornerRadius: 12 },
    ...overrides,
});

describe("CanvasPropertyPanel", () => {
    it("renders design fields for a single selection and commits geometry changes", () => {
        const onGeometryChange = vi.fn();
        render(<CanvasPropertyPanel node={shapeNode()} selectionCount={1} nodeCount={3} connectionCount={2} onGeometryChange={onGeometryChange} onMetadataChange={() => undefined} />);

        expect(screen.getByTestId("canvas-property-panel")).toBeInTheDocument();
        expect(screen.getByText("封面图元")).toBeInTheDocument();

        const x = screen.getByTestId("property-position-x");
        fireEvent.change(x, { target: { value: "250" } });
        fireEvent.blur(x);
        expect(onGeometryChange).toHaveBeenCalledWith("rectangle-1", { position: { x: 250, y: 120 } });

        const height = screen.getByTestId("property-size-y");
        fireEvent.change(height, { target: { value: "80" } });
        fireEvent.keyDown(height, { key: "Enter" });
        expect(onGeometryChange).toHaveBeenLastCalledWith("rectangle-1", { height: 80 });
    });

    it("clamps undersized dimensions to the minimum node size", () => {
        const changes: NodeGeometryPatch[] = [];
        render(<CanvasPropertyPanel node={shapeNode()} selectionCount={1} nodeCount={1} connectionCount={0} onGeometryChange={(_nodeId, patch) => changes.push(patch)} onMetadataChange={() => undefined} />);

        const width = screen.getByTestId("property-size-x");
        fireEvent.change(width, { target: { value: "5" } });
        fireEvent.blur(width);
        expect(changes).toEqual([{ width: 40 }]);
    });

    it("reverts non-numeric drafts instead of committing them", () => {
        const onGeometryChange = vi.fn();
        render(<CanvasPropertyPanel node={shapeNode()} selectionCount={1} nodeCount={1} connectionCount={0} onGeometryChange={onGeometryChange} onMetadataChange={() => undefined} />);

        const x = screen.getByTestId("property-position-x");
        fireEvent.change(x, { target: { value: "abc" } });
        fireEvent.blur(x);
        expect(onGeometryChange).not.toHaveBeenCalled();
        expect((x as HTMLInputElement).value).toBe("100");
    });

    it("shows shape appearance with fill/stroke pickers and sliders", () => {
        const onMetadataChange = vi.fn();
        render(<CanvasPropertyPanel node={shapeNode()} selectionCount={1} nodeCount={1} connectionCount={0} onGeometryChange={() => undefined} onMetadataChange={onMetadataChange} />);

        expect(screen.getByTestId("property-fill-color-trigger")).toBeInTheDocument();
        expect(screen.getByTestId("property-stroke-color-trigger")).toBeInTheDocument();
        expect(screen.getAllByRole("slider").length).toBeGreaterThanOrEqual(2);
    });

    it("falls back to the canvas overview when nothing is selected", () => {
        render(<CanvasPropertyPanel node={null} selectionCount={0} nodeCount={7} connectionCount={4} onGeometryChange={() => undefined} onMetadataChange={() => undefined} />);

        // “画布概览”同时出现在头部描述与分区标题中。
        expect(screen.getAllByText("画布概览").length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText("7 个")).toBeInTheDocument();
        expect(screen.getByText("4 个")).toBeInTheDocument();
        expect(screen.getByText("点击画布中的节点查看并编辑属性")).toBeInTheDocument();
    });
});
