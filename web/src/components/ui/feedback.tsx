import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * 对齐原型 v12.94.0 components.html「标签 / 徽章 / KBD」「反馈组件」章节。
 * 颜色一律走 --nova-* 令牌，明暗主题自动切换。
 */

export type UITagTone = "default" | "accent" | "ok" | "warn" | "danger" | "info" | "purple";

const tagToneClasses: Record<UITagTone, string> = {
    default: "border-[var(--nova-line-strong)] bg-[var(--nova-bg-panel-3)] text-[var(--nova-text-2)]",
    accent: "border-[var(--nova-accent)]/40 bg-[var(--nova-accent-dim)] text-[var(--nova-accent)]",
    ok: "border-[var(--nova-ok)]/40 bg-[var(--nova-ok-dim)] text-[var(--nova-ok)]",
    warn: "border-[var(--nova-warn)]/40 bg-[var(--nova-warn-dim)] text-[var(--nova-warn)]",
    danger: "border-[var(--nova-danger)]/40 bg-[var(--nova-danger-dim)] text-[var(--nova-danger)]",
    info: "border-[var(--nova-info)]/40 bg-[var(--nova-info-dim)] text-[var(--nova-info)]",
    purple: "border-[var(--nova-purple)]/40 bg-[var(--nova-purple-dim)] text-[var(--nova-purple)]",
};

export type UITagProps = HTMLAttributes<HTMLSpanElement> & { tone?: UITagTone };

/** 标签（原型 .tag）：小号 dim 底语义徽章。 */
export function UITag({ className, tone = "default", ...props }: UITagProps) {
    return <span className={cn("inline-flex items-center gap-1 rounded-[var(--nova-r1)] border px-1.5 py-0.5 text-[var(--nova-f1)] leading-4 font-medium whitespace-nowrap", tagToneClasses[tone], className)} {...props} />;
}

export type UIKbdProps = HTMLAttributes<HTMLElement>;

/** 键盘键帽（原型 .kbd）。 */
export function UIKbd({ className, ...props }: UIKbdProps) {
    return (
        <kbd
            className={cn(
                "inline-flex h-5 min-w-5 items-center justify-center rounded-[var(--nova-r1)] border border-[var(--nova-line-strong)] bg-[var(--nova-bg-panel-3)] px-1.5 font-mono text-[var(--nova-f1)] text-[var(--nova-text-2)] shadow-[var(--nova-sh-card)]",
                className,
            )}
            {...props}
        />
    );
}

export type UICalloutProps = HTMLAttributes<HTMLDivElement> & {
    tone?: Extract<UITagTone, "accent" | "ok" | "warn" | "danger" | "info" | "purple">;
    title?: ReactNode;
    icon?: ReactNode;
};

const calloutToneClasses: Record<NonNullable<UICalloutProps["tone"]>, string> = {
    accent: "border-[var(--nova-accent)]/45 bg-[var(--nova-accent-dim)]/40 [&_[data-callout-icon]]:text-[var(--nova-accent)]",
    ok: "border-[var(--nova-ok)]/45 bg-[var(--nova-ok-dim)]/40 [&_[data-callout-icon]]:text-[var(--nova-ok)]",
    warn: "border-[var(--nova-warn)]/45 bg-[var(--nova-warn-dim)]/40 [&_[data-callout-icon]]:text-[var(--nova-warn)]",
    danger: "border-[var(--nova-danger)]/45 bg-[var(--nova-danger-dim)]/40 [&_[data-callout-icon]]:text-[var(--nova-danger)]",
    info: "border-[var(--nova-info)]/45 bg-[var(--nova-info-dim)]/40 [&_[data-callout-icon]]:text-[var(--nova-info)]",
    purple: "border-[var(--nova-purple)]/45 bg-[var(--nova-purple-dim)]/40 [&_[data-callout-icon]]:text-[var(--nova-purple)]",
};

/** 提示块（原型 .callout）：语义色描边 + dim 底，可带图标与标题。 */
export function UICallout({ className, tone = "accent", title, icon, children, ...props }: UICalloutProps) {
    return (
        <div className={cn("rounded-[var(--nova-r2)] border p-3 text-[var(--nova-f3)] leading-5 text-[var(--nova-text-1)]", calloutToneClasses[tone], className)} {...props}>
            {title || icon ? (
                <div className="flex items-center gap-1.5 font-semibold">
                    {icon ? (
                        <span data-callout-icon className="shrink-0 [&_svg]:size-4">
                            {icon}
                        </span>
                    ) : null}
                    {title ? <span>{title}</span> : null}
                </div>
            ) : null}
            {children ? <div className={title || icon ? "mt-1 text-[var(--nova-text-2)]" : undefined}>{children}</div> : null}
        </div>
    );
}

export type UIProgressProps = HTMLAttributes<HTMLDivElement> & {
    /** 0-100 */
    value: number;
    tone?: Extract<UITagTone, "accent" | "ok" | "warn" | "danger" | "info" | "purple">;
    label?: ReactNode;
};

const progressToneClasses: Record<NonNullable<UIProgressProps["tone"]>, string> = {
    accent: "bg-[var(--nova-accent)]",
    ok: "bg-[var(--nova-ok)]",
    warn: "bg-[var(--nova-warn)]",
    danger: "bg-[var(--nova-danger)]",
    info: "bg-[var(--nova-info)]",
    purple: "bg-[var(--nova-purple)]",
};

/** 进度条（原型 .progress）：语义色填充 + 面板色轨道。 */
export function UIProgress({ className, value, tone = "accent", label, ...props }: UIProgressProps) {
    const clamped = Math.max(0, Math.min(100, value));
    return (
        <div className={cn("w-full", className)} {...props}>
            {label ? <div className="mb-1 flex items-center justify-between text-[var(--nova-f2)] text-[var(--nova-text-2)]">{label}</div> : null}
            <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={clamped} className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--nova-bg-panel-3)]">
                <div className={cn("h-full rounded-full transition-[width] duration-[var(--nova-dur-base)] ease-[var(--nova-ease-out)]", progressToneClasses[tone])} style={{ width: `${clamped}%` }} />
            </div>
        </div>
    );
}

export type UISkeletonProps = HTMLAttributes<HTMLDivElement> & {
    /** 骨架形状：line 单行文本条 / rect 矩形块 / circle 圆形 */
    shape?: "line" | "rect" | "circle";
    /** line 行数（仅 line 生效） */
    lines?: number;
};

/** 骨架屏（原型 .skeleton）：reduced-motion 下自动静止。 */
export function UISkeleton({ className, shape = "line", lines = 1, ...props }: UISkeletonProps) {
    if (shape === "circle") {
        return <div aria-hidden className={cn("size-10 rounded-full bg-[var(--nova-bg-panel-3)] motion-safe:animate-pulse", className)} {...props} />;
    }
    if (shape === "rect") {
        return <div aria-hidden className={cn("h-20 w-full rounded-[var(--nova-r2)] bg-[var(--nova-bg-panel-3)] motion-safe:animate-pulse", className)} {...props} />;
    }
    return (
        <div aria-hidden className={cn("flex w-full flex-col gap-2", className)} {...props}>
            {Array.from({ length: Math.max(1, lines) }, (_, i) => (
                <div key={i} className={cn("h-3 rounded-[var(--nova-r1)] bg-[var(--nova-bg-panel-3)] motion-safe:animate-pulse", i === lines - 1 && lines > 1 ? "w-3/5" : "w-full")} />
            ))}
        </div>
    );
}
