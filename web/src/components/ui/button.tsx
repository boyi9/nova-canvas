import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { LoaderCircle } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * 对齐原型 v12.99.0 components.html「按钮（7 态）」矩阵：
 * .btn × {primary|ghost|soft|danger|warn|ok} × {xs(22)|sm(26)|默认(32)|lg(44)|xl(52)|block}，
 * 状态：default / hover / active / focus-visible / disabled / loading / (destructive)error。
 * 尺寸与圆角用 --nova-* 令牌（docs/prototype/design-tokens.css）。
 */
const buttonVariants = cva(
    "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[var(--nova-r2)] font-medium outline-none transition-[background,border-color,color,box-shadow,transform] duration-[var(--nova-dur-fast)] ease-[var(--nova-ease-out)] focus-visible:ring-2 focus-visible:ring-[var(--nova-line-focus)]/50 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    {
        variants: {
            variant: {
                primary: "bg-primary text-primary-foreground font-semibold shadow-sm hover:brightness-110 hover:shadow-[0_4px_16px_rgba(139,92,246,0.35)] active:brightness-95",
                secondary: "bg-secondary text-secondary-foreground hover:bg-[var(--nova-bg-active)]",
                outline: "border border-[var(--nova-line-strong)] bg-transparent text-foreground hover:bg-[var(--nova-bg-hover)]",
                ghost: "bg-transparent text-foreground hover:bg-[var(--nova-bg-hover)]",
                destructive: "bg-destructive text-white shadow-sm hover:bg-destructive/90",
                /** 原型 .btn-soft：面板底色 + 一级文字 */
                soft: "border border-[var(--nova-line)] bg-[var(--nova-bg-panel-3)] text-[var(--nova-text-1)] hover:bg-[var(--nova-bg-hover)]",
                /** 原型 .btn-ok：dim 底 + 语义色文字 + 同系描边 */
                ok: "border border-[var(--nova-ok)]/40 bg-[var(--nova-ok-dim)] text-[var(--nova-ok)] hover:border-[var(--nova-ok)]/70",
                /** 原型 .btn-warn */
                warn: "border border-[var(--nova-warn)]/40 bg-[var(--nova-warn-dim)] text-[var(--nova-warn)] hover:border-[var(--nova-warn)]/70",
                /** 原型 .btn-danger（dim 底软危险，与实心 destructive 并存） */
                danger: "border border-[var(--nova-danger)]/40 bg-[var(--nova-danger-dim)] text-[var(--nova-danger)] hover:border-[var(--nova-danger)]/70",
            },
            size: {
                xs: "h-[22px] rounded-[var(--nova-r1)] px-2 text-[var(--nova-f1)] [&_svg:not([class*='size-'])]:size-3",
                sm: "h-[26px] px-2.5 text-[var(--nova-f2)] [&_svg:not([class*='size-'])]:size-3.5",
                default: "h-8 px-3.5 text-[var(--nova-f3)]",
                lg: "h-11 rounded-[var(--nova-r3)] px-6 text-[var(--nova-f5)] font-semibold",
                xl: "h-[52px] rounded-[var(--nova-r3)] px-7 text-[var(--nova-f5)] font-semibold",
                icon: "size-8 p-0",
            },
        },
        defaultVariants: {
            variant: "primary",
            size: "default",
        },
    },
);

export type UIButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
    VariantProps<typeof buttonVariants> & {
        /** React 19 ref-as-prop：antd Tooltip/Upload/Popconfirm(rc-trigger) 经 cloneElement 注入 ref 时直达 DOM button。 */
        ref?: Ref<HTMLButtonElement>;
        loading?: boolean;
        /** 块级按钮（原型 .btn-block：宽度撑满容器） */
        block?: boolean;
        leadingIcon?: ReactNode;
        trailingIcon?: ReactNode;
    };

/** 通用按钮：统一尺寸、状态、焦点与图标布局，不绑定业务文案。 */
export function UIButton({ className, variant, size, loading = false, block = false, leadingIcon, trailingIcon, children, disabled, type = "button", ref, ...props }: UIButtonProps) {
    return (
        <button ref={ref} type={type} className={cn(buttonVariants({ variant, size }), block && "w-full", className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
            {loading ? <LoaderCircle className="animate-spin" aria-hidden /> : leadingIcon}
            {children}
            {loading ? null : trailingIcon}
        </button>
    );
}

export { buttonVariants };
