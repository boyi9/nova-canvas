import type { ComponentPropsWithoutRef } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

function Dialog({ ...props }: ComponentPropsWithoutRef<typeof DialogPrimitive.Root>) {
    return <DialogPrimitive.Root data-slot="ui-dialog" {...props} />;
}

function DialogTrigger({ ...props }: ComponentPropsWithoutRef<typeof DialogPrimitive.Trigger>) {
    return <DialogPrimitive.Trigger data-slot="ui-dialog-trigger" {...props} />;
}

function DialogClose({ ...props }: ComponentPropsWithoutRef<typeof DialogPrimitive.Close>) {
    return <DialogPrimitive.Close data-slot="ui-dialog-close" {...props} />;
}

function DialogHeader({ className, ...props }: ComponentPropsWithoutRef<"div">) {
    return <div data-slot="ui-dialog-header" className={cn("flex flex-col gap-1.5 pr-8", className)} {...props} />;
}

function DialogFooter({ className, ...props }: ComponentPropsWithoutRef<"div">) {
    return <div data-slot="ui-dialog-footer" className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)} {...props} />;
}

function DialogTitle({ className, ...props }: ComponentPropsWithoutRef<typeof DialogPrimitive.Title>) {
    return <DialogPrimitive.Title className={cn("text-base leading-6 font-semibold text-foreground", className)} {...props} />;
}

function DialogDescription({ className, ...props }: ComponentPropsWithoutRef<typeof DialogPrimitive.Description>) {
    return <DialogPrimitive.Description className={cn("text-sm leading-5 text-muted-foreground", className)} {...props} />;
}

type DialogContentProps = ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    showCloseButton?: boolean;
    overlayClassName?: string;
    /** 对齐 antd Modal 默认 maskClosable=true：点击遮罩关闭。 */
    closeOnOverlayClick?: boolean;
};

function DialogContent({ className, children, showCloseButton = true, overlayClassName, closeOnOverlayClick = true, ...props }: DialogContentProps) {
    const overlay = (
        <DialogPrimitive.Overlay data-slot="ui-dialog-overlay" className={cn("fixed inset-0 z-50 bg-[var(--nova-bg-mask)] backdrop-blur-[2px] data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0", overlayClassName)} />
    );
    return (
        <DialogPrimitive.Portal>
            {closeOnOverlayClick ? <DialogPrimitive.Close asChild>{overlay}</DialogPrimitive.Close> : overlay}
            <DialogPrimitive.Content
                className={cn(
                    "fixed top-1/2 left-1/2 z-50 grid w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl border border-border bg-background p-5 text-foreground shadow-2xl outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
                    className,
                )}
                {...props}
            >
                {children}
                {showCloseButton ? (
                    <DialogPrimitive.Close className="absolute top-3.5 right-3.5 grid size-7 cursor-pointer place-items-center rounded-lg text-muted-foreground transition hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/30">
                        <X className="size-4" />
                    </DialogPrimitive.Close>
                ) : null}
            </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
    );
}

export { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger };
