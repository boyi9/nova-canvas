import type { InputHTMLAttributes, LabelHTMLAttributes, ReactElement, ReactNode, TextareaHTMLAttributes } from "react";
import { cloneElement, useId, isValidElement } from "react";
import { Label as LabelPrimitive, Slider as SliderPrimitive, Switch as SwitchPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

export function UILabel({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
    return <LabelPrimitive.Root className={cn("flex select-none items-center gap-1 text-sm leading-none font-medium text-foreground", className)} {...props} />;
}

export type UIInputProps = InputHTMLAttributes<HTMLInputElement> & {
    leadingIcon?: ReactNode;
    trailingIcon?: ReactNode;
    invalid?: boolean;
    /** 校验通过态（原型 .input.is-success：绿色描边） */
    success?: boolean;
};

export type UILabelProps = LabelHTMLAttributes<HTMLLabelElement>;

export function UIInput({ className, leadingIcon, trailingIcon, invalid = false, success = false, ...props }: UIInputProps) {
    const input = (
        <input
            data-slot="ui-input"
            aria-invalid={invalid || undefined}
            className={cn(
                "h-8 w-full min-w-0 rounded-[var(--nova-r2)] border border-input bg-background px-3 text-[var(--nova-f3)] text-foreground transition outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20",
                invalid ? null : success ? "border-[var(--nova-ok)]/70 focus-visible:border-[var(--nova-ok)] focus-visible:ring-[var(--nova-ok)]/25" : null,
                leadingIcon ? "pl-9" : null,
                trailingIcon ? "pr-9" : null,
                className,
            )}
            {...props}
        />
    );

    if (!leadingIcon && !trailingIcon) return input;
    return (
        <div className="relative w-full">
            {leadingIcon ? <span className="pointer-events-none absolute top-1/2 left-2.5 flex -translate-y-1/2 items-center text-muted-foreground">{leadingIcon}</span> : null}
            {input}
            {trailingIcon ? <span className="pointer-events-none absolute top-1/2 right-2.5 flex -translate-y-1/2 items-center text-muted-foreground">{trailingIcon}</span> : null}
        </div>
    );
}

export type UITextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean; success?: boolean };

export function UITextarea({ className, invalid = false, success = false, ...props }: UITextareaProps) {
    return (
        <textarea
            data-slot="ui-textarea"
            aria-invalid={invalid || undefined}
            className={cn(
                "thin-scrollbar min-h-20 w-full rounded-[var(--nova-r2)] border border-input bg-background px-3 py-2 text-[var(--nova-f3)] leading-5 text-foreground transition outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20",
                invalid ? null : success ? "border-[var(--nova-ok)]/70 focus-visible:border-[var(--nova-ok)] focus-visible:ring-[var(--nova-ok)]/25" : null,
                className,
            )}
            {...props}
        />
    );
}

export type UISwitchProps = React.ComponentProps<typeof SwitchPrimitive.Root>;

export function UISwitch({ className, ...props }: UISwitchProps) {
    return (
        <SwitchPrimitive.Root
            data-slot="ui-switch"
            className={cn(
                "inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-input transition outline-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-muted",
                className,
            )}
            {...props}
        >
            <SwitchPrimitive.Thumb className="pointer-events-none block size-4 rounded-full bg-background shadow transition-transform data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0.5" />
        </SwitchPrimitive.Root>
    );
}

export type UICheckboxProps = InputHTMLAttributes<HTMLInputElement>;
export function UICheckbox({ className, ...props }: UICheckboxProps) {
    return (
        <input
            type="checkbox"
            data-slot="ui-checkbox"
            className={cn("size-4 cursor-pointer rounded border border-input bg-background text-primary accent-primary outline-none transition focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50", className)}
            {...props}
        />
    );
}

/** 滑杆（原型 .slider：accent 填充 + r2 轨道 + 圆形滑块）。Radix Slider API：value/onValueChange 为数组。 */
export function UISlider({ className, ...props }: React.ComponentProps<typeof SliderPrimitive.Root>) {
    return (
        <SliderPrimitive.Root data-slot="ui-slider" className={cn("relative flex w-full touch-none select-none items-center py-1", className)} {...props}>
            <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-[var(--nova-bg-panel-3)]">
                <SliderPrimitive.Range className="absolute h-full bg-[var(--nova-accent)]" />
            </SliderPrimitive.Track>
            <SliderPrimitive.Thumb className="block size-4 shrink-0 rounded-full border-2 border-[var(--nova-accent)] bg-[var(--nova-text-1)] shadow-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--nova-line-focus)]/50 disabled:pointer-events-none disabled:opacity-50" />
        </SliderPrimitive.Root>
    );
}

export type FormFieldProps = {
    label?: ReactNode;
    hint?: ReactNode;
    error?: ReactNode;
    required?: boolean;
    id?: string;
    className?: string;
    children: ReactNode;
};

/** 表单字段容器：自动把 id / aria 状态注入唯一子元素。 */
export function FormField({ label, hint, error, required = false, id, className, children }: FormFieldProps) {
    const generatedId = useId();
    const fieldId = id || `ui-field-${generatedId}`;
    const descriptionId = hint || error ? `ui-field-description-${generatedId}` : undefined;
    const singleChild = isValidElement(children) ? (children as ReactElement<Record<string, unknown>>) : null;
    const renderedChildren = singleChild
        ? cloneElement(singleChild, {
              id: singleChild.props.id || fieldId,
              "aria-describedby": descriptionId,
              "aria-invalid": error ? true : undefined,
              "aria-required": required || undefined,
          })
        : children;

    return (
        <div data-slot="ui-form-field" className={cn("flex min-w-0 flex-col gap-1.5", className)}>
            {label ? (
                <UILabel htmlFor={fieldId}>
                    {label}
                    {required ? <span className="text-destructive">*</span> : null}
                </UILabel>
            ) : null}
            {renderedChildren}
            {hint || error ? (
                <p id={descriptionId} className={cn("text-xs leading-4", error ? "text-destructive" : "text-muted-foreground")}>
                    {error || hint}
                </p>
            ) : null}
        </div>
    );
}

export function FormMessage({ className, children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
    return (
        <p className={cn("text-xs leading-4 text-muted-foreground", className)} {...props}>
            {children}
        </p>
    );
}
