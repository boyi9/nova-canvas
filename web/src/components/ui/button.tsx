import type { ButtonHTMLAttributes, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition outline-none focus-visible:ring-3 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    {
        variants: {
            variant: {
                primary: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
                secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
                outline: "border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground",
                ghost: "bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground",
                destructive: "bg-destructive text-white shadow-sm hover:bg-destructive/90",
            },
            size: {
                sm: "h-8 px-3 text-xs",
                default: "h-9 px-4 text-sm",
                lg: "h-10 px-5 text-sm",
                icon: "size-9 p-0",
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
        loading?: boolean;
        leadingIcon?: ReactNode;
        trailingIcon?: ReactNode;
    };

/** 通用按钮：统一尺寸、状态、焦点与图标布局，不绑定业务文案。 */
export function UIButton({ className, variant, size, loading = false, leadingIcon, trailingIcon, children, disabled, type = "button", ...props }: UIButtonProps) {
    return (
        <button type={type} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
            {loading ? <LoaderCircle className="animate-spin" aria-hidden /> : leadingIcon}
            {children}
            {loading ? null : trailingIcon}
        </button>
    );
}

export { buttonVariants };
