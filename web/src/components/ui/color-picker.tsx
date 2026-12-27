import { useId, useState } from "react";
import { Popover as PopoverPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";
import { DEFAULT_COLOR_PRESETS, normalizeHexColor } from "./color-utils";
import { UIButton } from "./button";

type ColorInputsProps = {
    value: string;
    safeColor: string;
    isNone: boolean;
    disabled: boolean;
    noneValue: string;
    noneLabel: string;
    hexLabel: string;
    onChange: (value: string) => void;
};

function ColorInputs({ value, safeColor, isNone, disabled, noneValue, noneLabel, hexLabel, onChange }: ColorInputsProps) {
    const popoverId = useId();
    const [draft, setDraft] = useState(value);
    const [invalid, setInvalid] = useState(false);

    const commit = (next: string) => {
        setDraft(next);
        if (next.trim().toLowerCase() === noneValue) {
            setInvalid(false);
            onChange(noneValue);
            return;
        }
        const color = normalizeHexColor(next);
        if (color) {
            setInvalid(false);
            onChange(color);
        } else {
            setInvalid(true);
        }
    };

    return (
        <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor={`${popoverId}-native`}>
                {hexLabel}
            </label>
            <input id={`${popoverId}-native`} type="color" value={safeColor} disabled={disabled} onChange={(event) => commit(event.target.value)} className="size-8 cursor-pointer rounded-md border border-input bg-background p-1" />
            <label className="sr-only" htmlFor={`${popoverId}-hex`}>
                {hexLabel}
            </label>
            <input
                id={`${popoverId}-hex`}
                type="text"
                value={draft}
                disabled={disabled}
                spellCheck={false}
                onChange={(event) => commit(event.target.value)}
                onBlur={() => {
                    if (invalid) {
                        setDraft(isNone ? noneValue : value);
                        setInvalid(false);
                    }
                }}
                aria-invalid={invalid || undefined}
                className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs text-foreground outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive aria-invalid:ring-destructive/20"
            />
        </div>
    );
}

export type UIColorPickerProps = {
    value: string;
    onChange: (value: string) => void;
    presets?: readonly string[];
    allowNone?: boolean;
    noneValue?: string;
    noneLabel?: string;
    hexLabel?: string;
    disabled?: boolean;
    showValue?: boolean;
    triggerTestId?: string;
    className?: string;
};

/** 预设色板 + 原生取色器 + HEX 输入，统一弹层与无障碍标签。 */
export function UIColorPicker({
    value,
    onChange,
    presets = DEFAULT_COLOR_PRESETS,
    allowNone = false,
    noneValue = "none",
    noneLabel = "None",
    hexLabel = "HEX",
    disabled = false,
    showValue = true,
    triggerTestId = "ui-color-picker-trigger",
    className,
}: UIColorPickerProps) {
    const isNone = allowNone && value === noneValue;
    const normalized = normalizeHexColor(value);
    const safeColor = normalized || "#2563eb";
    const draftValue = isNone ? noneValue : normalized || value;

    return (
        <PopoverPrimitive.Root>
            <PopoverPrimitive.Trigger asChild>
                <UIButton type="button" variant="outline" size="sm" className={cn("w-fit justify-start gap-2", className)} disabled={disabled} aria-label={isNone ? noneLabel : value} data-testid={triggerTestId}>
                    <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded-full border", isNone ? "border-border" : "border-black/10")} style={isNone ? undefined : { backgroundColor: safeColor }}>
                        {isNone ? <span className="h-0.5 w-2.5 rotate-[-45deg] rounded-full bg-destructive" /> : null}
                    </span>
                    {showValue ? <span className="font-mono text-xs">{isNone ? noneLabel : safeColor}</span> : null}
                </UIButton>
            </PopoverPrimitive.Trigger>
            <PopoverPrimitive.Portal>
                <PopoverPrimitive.Content
                    sideOffset={6}
                    align="start"
                    data-testid="ui-color-picker-content"
                    className="z-[1200] w-64 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-xl outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
                >
                    <ColorInputs key={draftValue} value={draftValue} safeColor={safeColor} isNone={isNone} disabled={disabled} noneValue={noneValue} noneLabel={noneLabel} hexLabel={hexLabel} onChange={onChange} />
                    <div className="mt-3 flex flex-wrap gap-1.5">
                        {presets.map((preset) => {
                            const color = normalizeHexColor(preset);
                            if (!color) return null;
                            const selected = !isNone && color === safeColor;
                            return (
                                <button
                                    key={color}
                                    type="button"
                                    title={color}
                                    aria-label={color}
                                    aria-pressed={selected}
                                    disabled={disabled}
                                    onClick={() => onChange(color)}
                                    className={cn("size-6 cursor-pointer rounded-full border transition hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/30", selected ? "border-foreground" : "border-black/10")}
                                    style={{ backgroundColor: color }}
                                />
                            );
                        })}
                    </div>
                    {allowNone ? (
                        <UIButton type="button" variant="ghost" size="sm" className="mt-3 w-full" disabled={disabled} onClick={() => onChange(noneValue)}>
                            {noneLabel}
                        </UIButton>
                    ) : null}
                </PopoverPrimitive.Content>
            </PopoverPrimitive.Portal>
        </PopoverPrimitive.Root>
    );
}
