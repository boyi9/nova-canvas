import { AlertTriangle, X } from "lucide-react";
import { useTranslation } from "react-i18next";

import { UIButton } from "@/components/ui";
import { useErrorStore } from "@/lib/errors/error-store";

/**
 * 全局错误提示浮层：订阅 useErrorStore，把全局捕获 / 接口失败 / 错误边界 / 可回滚操作的
 * 失败统一以可读 toast 展示（role="alert"），可逐条关闭。挂在 AppProviders 内全局生效。
 */
export function GlobalErrorToaster() {
    const { t } = useTranslation();
    const notices = useErrorStore((state) => state.notices);
    const dismiss = useErrorStore((state) => state.dismiss);

    if (notices.length === 0) return null;

    return (
        <div data-testid="global-error-toaster" className="pointer-events-none fixed top-4 right-4 z-[2000] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2" aria-live="assertive">
            {notices.map((notice) => (
                <div key={notice.id} data-testid="error-toast" data-error-source={notice.source} role="alert" className="pointer-events-auto flex items-start gap-2 rounded-xl border border-destructive/40 bg-card p-3 text-card-foreground shadow-xl">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                    <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-foreground">{t(`errors.titles.${notice.source}`)}</div>
                        <p data-testid="error-toast-message" className="mt-0.5 text-xs leading-5 break-words text-foreground">
                            {notice.message}
                        </p>
                        {notice.detail ? (
                            <p data-testid="error-toast-detail" className="mt-1 text-[11px] leading-4 break-words text-muted-foreground">
                                {notice.detail}
                            </p>
                        ) : null}
                        {notice.hint ? (
                            <p data-testid="error-toast-hint" className="mt-1 text-[11px] leading-4 text-[var(--nova-ok)]">
                                {notice.hint}
                            </p>
                        ) : null}
                    </div>
                    <UIButton type="button" size="icon" variant="ghost" className="size-6 shrink-0 rounded-full" aria-label={t("errors.dismiss")} title={t("errors.dismiss")} leadingIcon={<X className="size-3.5" />} onClick={() => dismiss(notice.id)} />
                </div>
            ))}
        </div>
    );
}
