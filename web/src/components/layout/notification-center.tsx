import { useState } from "react";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, UIButton, UITag } from "@/components/ui";
import { cn } from "@/lib/utils";
import { countUnread, useNotificationStore, type WorkbenchNotification } from "@/stores/use-notification-store";

/** 相对时间：刚刚 / N 分钟前 / N 小时前，超过一天显示日期。 */
function formatRelativeTime(iso: string, language: string): string {
    const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
    const formatter = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
    if (minutes < 1) return formatter.format(0, "minute");
    if (minutes < 60) return formatter.format(-minutes, "minute");
    if (minutes < 60 * 24) return formatter.format(-Math.floor(minutes / 60), "hour");
    return new Date(iso).toLocaleDateString(language);
}

const KIND_DOT: Record<WorkbenchNotification["kind"], string> = {
    success: "bg-emerald-500",
    error: "bg-red-500",
    info: "bg-sky-500",
};

/** 顶栏通知中心：铃铛 + 未读徽标，打开即全部已读；条目为工作台任务完成/失败事件。 */
export function NotificationCenter() {
    const { t, i18n } = useTranslation();
    const notifications = useNotificationStore((state) => state.notifications);
    const markAllRead = useNotificationStore((state) => state.markAllRead);
    const clearAll = useNotificationStore((state) => state.clearAll);
    const [open, setOpen] = useState(false);
    const unread = countUnread(notifications);
    const visible = notifications.slice(0, 10);

    return (
        <DropdownMenu
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                if (next) markAllRead();
            }}
        >
            <DropdownMenuTrigger asChild>
                <UIButton
                    type="button"
                    variant="ghost"
                    size="icon"
                    data-testid="notification-center-trigger"
                    className="relative text-muted-foreground transition hover:text-foreground"
                    aria-label={t("topNav.notifications.open")}
                    title={t("topNav.notifications.open")}
                >
                    <Bell className="size-4" />
                    {unread > 0 ? (
                        <span data-testid="notification-unread-badge" className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-4 text-white">
                            {unread > 9 ? "9+" : unread}
                        </span>
                    ) : null}
                </UIButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-0" data-testid="notification-center">
                <div className="flex items-center justify-between border-b border-border px-3 py-2">
                    <span className="text-sm font-medium text-foreground">{t("topNav.notifications.title")}</span>
                    <span className="flex items-center gap-1">
                        <button
                            type="button"
                            data-testid="notification-mark-all-read"
                            className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
                            onClick={markAllRead}
                            disabled={visible.length === 0}
                        >
                            <CheckCheck className="size-3.5" />
                            {t("topNav.notifications.markAllRead")}
                        </button>
                        <button
                            type="button"
                            data-testid="notification-clear"
                            className={cn("inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs text-muted-foreground transition hover:bg-muted hover:text-destructive disabled:pointer-events-none disabled:opacity-50")}
                            onClick={clearAll}
                            disabled={visible.length === 0}
                        >
                            <Trash2 className="size-3.5" />
                            {t("topNav.notifications.clear")}
                        </button>
                    </span>
                </div>
                <div className="max-h-80 overflow-y-auto py-1">
                    {visible.length === 0 ? (
                        <p className="px-4 py-8 text-center text-sm text-muted-foreground" data-testid="notification-empty">
                            {t("topNav.notifications.empty")}
                        </p>
                    ) : (
                        visible.map((item) => (
                            <div key={item.id} data-testid="notification-item" className="flex items-start gap-2 px-3 py-2 text-sm">
                                <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", KIND_DOT[item.kind])} />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium text-foreground">{t(item.titleKey)}</p>
                                    {item.detail ? <p className="truncate text-xs text-muted-foreground">{item.detail}</p> : null}
                                    <p className="mt-0.5 text-[11px] text-muted-foreground">{formatRelativeTime(item.createdAt, i18n.resolvedLanguage || "zh-CN")}</p>
                                </div>
                                {item.read ? null : <UITag tone="accent">{t("topNav.notifications.unread")}</UITag>}
                            </div>
                        ))
                    )}
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
