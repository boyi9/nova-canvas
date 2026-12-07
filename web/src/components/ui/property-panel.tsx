import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { cn } from "@/lib/utils";

export function PropertyPanel({ className, children, ...props }: ComponentPropsWithoutRef<"section">) {
    return (
        <section data-slot="ui-property-panel" className={cn("w-80 shrink-0 rounded-xl border border-border bg-card text-card-foreground shadow-sm", className)} {...props}>
            {children}
        </section>
    );
}

export function PropertyPanelHeader({ className, title, description, actions, ...props }: ComponentPropsWithoutRef<"div"> & { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
    return (
        <div data-slot="ui-property-panel-header" className={cn("flex items-start justify-between gap-3 border-b border-border px-4 py-3", className)} {...props}>
            <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-foreground">{title}</h3>
                {description ? <p className="mt-1 text-xs leading-4 text-muted-foreground">{description}</p> : null}
            </div>
            {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
        </div>
    );
}

export function PropertyPanelBody({ className, ...props }: ComponentPropsWithoutRef<"div">) {
    return <div data-slot="ui-property-panel-body" className={cn("thin-scrollbar max-h-[70vh] overflow-y-auto p-4", className)} {...props} />;
}

export function PropertyPanelFooter({ className, ...props }: ComponentPropsWithoutRef<"div">) {
    return <div data-slot="ui-property-panel-footer" className={cn("flex items-center justify-end gap-2 border-t border-border px-4 py-3", className)} {...props} />;
}

export function PropertySection({ className, title, actions, children, ...props }: ComponentPropsWithoutRef<"section"> & { title?: ReactNode; actions?: ReactNode; children: ReactNode }) {
    return (
        <section data-slot="ui-property-section" className={cn("mb-5 last:mb-0", className)} {...props}>
            {title || actions ? (
                <div className="mb-2 flex items-center justify-between gap-2">
                    {title ? <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h4> : null}
                    {actions ? <div className="flex items-center gap-1">{actions}</div> : null}
                </div>
            ) : null}
            {children}
        </section>
    );
}

export function PropertyRow({ className, label, hint, required, children, ...props }: ComponentPropsWithoutRef<"div"> & { label: ReactNode; hint?: ReactNode; required?: boolean; children: ReactNode }) {
    return (
        <div data-slot="ui-property-row" className={cn("mb-3 flex items-center justify-between gap-3 last:mb-0", className)} {...props}>
            <div className="min-w-0">
                <div className="flex items-center gap-1 text-xs font-medium text-foreground">
                    <span className="truncate">{label}</span>
                    {required ? <span className="text-destructive">*</span> : null}
                </div>
                {hint ? <div className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{hint}</div> : null}
            </div>
            <div className="flex min-w-0 shrink-0 items-center justify-end">{children}</div>
        </div>
    );
}

export function PropertyGrid({ className, ...props }: ComponentPropsWithoutRef<"div">) {
    return <div data-slot="ui-property-grid" className={cn("grid gap-3", className)} {...props} />;
}
