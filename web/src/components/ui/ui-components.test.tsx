import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    FormField,
    PropertyPanel,
    PropertyPanelBody,
    PropertyPanelHeader,
    PropertyRow,
    UICallout,
    UIColorPicker,
    UICheckbox,
    UIInput,
    UIKbd,
    UILabel,
    UIProgress,
    UISkeleton,
    UISlider,
    UISwitch,
    UITag,
    UIButton,
    UITextarea,
} from "./index";

describe("UIButton", () => {
    it("renders variants, sizes and loading state", () => {
        const onClick = vi.fn();
        render(
            <>
                <UIButton onClick={onClick}>Save</UIButton>
                <UIButton variant="destructive" size="sm">
                    Delete
                </UIButton>
                <UIButton loading>Working</UIButton>
            </>,
        );

        fireEvent.click(screen.getByRole("button", { name: "Save" }));
        expect(onClick).toHaveBeenCalledTimes(1);

        expect(screen.getByRole("button", { name: "Working" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Working" })).toHaveAttribute("aria-busy", "true");
        expect(screen.getByRole("button", { name: "Delete" }).className).toContain("bg-destructive");
    });

    it("covers the prototype button matrix: soft/ok/warn/danger, xs/xl, block", () => {
        render(
            <>
                <UIButton variant="soft">Soft</UIButton>
                <UIButton variant="ok">Ok</UIButton>
                <UIButton variant="warn">Warn</UIButton>
                <UIButton variant="danger">DangerSoft</UIButton>
                <UIButton size="xs">Tiny</UIButton>
                <UIButton size="xl">Huge</UIButton>
                <UIButton block>Full</UIButton>
            </>,
        );

        expect(screen.getByRole("button", { name: "Soft" }).className).toContain("--nova-bg-panel-3");
        expect(screen.getByRole("button", { name: "Ok" }).className).toContain("--nova-ok-dim");
        expect(screen.getByRole("button", { name: "Warn" }).className).toContain("--nova-warn-dim");
        expect(screen.getByRole("button", { name: "DangerSoft" }).className).toContain("--nova-danger-dim");
        expect(screen.getByRole("button", { name: "Tiny" }).className).toContain("h-[22px]");
        expect(screen.getByRole("button", { name: "Huge" }).className).toContain("h-[52px]");
        expect(screen.getByRole("button", { name: "Full" }).className).toContain("w-full");
    });
});

describe("form primitives", () => {
    it("connects labels, errors and controls to one field", () => {
        render(
            <FormField label="Component name" error="Name is required" required>
                <UIInput defaultValue="" />
            </FormField>,
        );

        const input = screen.getByLabelText(/Component name/i);
        expect(input).toBeRequired();
        expect(input).toHaveAttribute("aria-invalid", "true");
        expect(screen.getByText("Name is required")).toBeInTheDocument();
    });

    it("supports textarea, switch and checkbox", () => {
        const onCheckedChange = vi.fn();
        const onCheckboxChange = vi.fn();
        render(
            <>
                <UILabel htmlFor="notes">Notes</UILabel>
                <UITextarea id="notes" />
                <UISwitch aria-label="Enabled" onCheckedChange={onCheckedChange} />
                <UICheckbox aria-label="Subscribed" onChange={onCheckboxChange} />
            </>,
        );

        expect(screen.getByLabelText("Notes").tagName).toBe("TEXTAREA");
        fireEvent.click(screen.getByRole("switch", { name: "Enabled" }));
        expect(onCheckedChange).toHaveBeenCalled();
        fireEvent.click(screen.getByRole("checkbox", { name: "Subscribed" }));
        expect(onCheckboxChange).toHaveBeenCalled();
    });
});

describe("Dialog", () => {
    it("renders an accessible dialog shell", () => {
        render(
            <Dialog open>
                <DialogContent data-testid="ui-dialog-content">
                    <DialogHeader>
                        <DialogTitle>Confirm settings</DialogTitle>
                        <DialogDescription>Apply the shared dialog shell.</DialogDescription>
                    </DialogHeader>
                </DialogContent>
            </Dialog>,
        );

        expect(screen.getByRole("dialog", { name: "Confirm settings" })).toBeInTheDocument();
        expect(screen.getByText("Apply the shared dialog shell.")).toBeInTheDocument();
    });
});

describe("DropdownMenu", () => {
    it("opens a menu and invokes the selected action", async () => {
        const onSelect = vi.fn();
        render(
            <DropdownMenu open>
                <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
                <DropdownMenuContent>
                    <DropdownMenuItem onSelect={onSelect}>Duplicate</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>,
        );

        const item = await screen.findByRole("menuitem", { name: "Duplicate" });
        fireEvent.click(item);
        await waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1));
    });
});

describe("UIColorPicker", () => {
    it("opens presets, native picker and hex input", async () => {
        function Picker() {
            const [value, setValue] = useState("#2563eb");
            return (
                <>
                    <UIColorPicker value={value} onChange={setValue} allowNone noneLabel="None" />
                    <output data-testid="picked-color">{value}</output>
                </>
            );
        }

        render(<Picker />);
        fireEvent.click(screen.getByTestId("ui-color-picker-trigger"));
        const nativeInput = (await screen.findAllByLabelText("HEX"))[0];
        fireEvent.change(nativeInput, { target: { value: "#dc2626" } });
        await waitFor(() => expect(screen.getByTestId("picked-color")).toHaveTextContent("#dc2626"));

        fireEvent.click(screen.getByRole("button", { name: "None" }));
        await waitFor(() => expect(screen.getByTestId("picked-color")).toHaveTextContent("none"));
    });
});

describe("PropertyPanel", () => {
    it("composes a panel header, row and control", () => {
        render(
            <PropertyPanel data-testid="property-panel">
                <PropertyPanelHeader title="Component properties" description="Shared property panel" />
                <PropertyPanelBody>
                    <PropertyRow label="Fill color">
                        <UIButton variant="outline" size="sm">
                            Change
                        </UIButton>
                    </PropertyRow>
                </PropertyPanelBody>
            </PropertyPanel>,
        );

        expect(screen.getByTestId("property-panel")).toBeInTheDocument();
        expect(screen.getByRole("heading", { level: 3, name: "Component properties" })).toBeInTheDocument();
        expect(screen.getByText("Fill color")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Change" })).toBeInTheDocument();
    });
});

describe("feedback primitives (prototype §4-5)", () => {
    it("renders tag tones, kbd and callout", () => {
        render(
            <div>
                <UITag tone="ok" data-testid="tag-ok">
                    WCAG
                </UITag>
                <UIKbd>Ctrl</UIKbd>
                <UICallout tone="warn" title="Heads up">
                    Body text
                </UICallout>
            </div>,
        );

        expect(screen.getByTestId("tag-ok").className).toContain("--nova-ok-dim");
        expect(screen.getByText("Ctrl").tagName).toBe("KBD");
        expect(screen.getByText("Heads up")).toBeInTheDocument();
        expect(screen.getByText("Body text")).toBeInTheDocument();
    });

    it("progress clamps value and exposes aria state", () => {
        render(<UIProgress value={140} label={<span>Upload</span>} />);
        const bar = screen.getByRole("progressbar");
        expect(bar).toHaveAttribute("aria-valuenow", "100");
        expect(screen.getByText("Upload")).toBeInTheDocument();
    });

    it("skeleton renders requested lines and is aria-hidden", () => {
        const { container } = render(<UISkeleton lines={3} />);
        expect(container.querySelectorAll("[aria-hidden]")).toHaveLength(1);
        expect(container.querySelectorAll('[class*="animate-pulse"]')).toHaveLength(3);
    });

    it("input success state styles but stays valid", () => {
        render(<UIInput defaultValue="ok@example.com" success />);
        const input = screen.getByRole("textbox") as HTMLInputElement;
        expect(input.className).toContain("--nova-ok");
        expect(input).not.toHaveAttribute("aria-invalid");
    });

    it("slider exposes range semantics with number values", () => {
        render(<UISlider value={[40]} min={0} max={100} onValueChange={() => undefined} />);
        const slider = screen.getByRole("slider");
        expect(slider).toHaveAttribute("aria-valuenow", "40");
        expect(slider).toHaveAttribute("aria-valuemax", "100");
    });
});
