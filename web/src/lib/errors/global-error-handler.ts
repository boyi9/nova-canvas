import { useNotificationStore } from "@/stores/use-notification-store";

import { normalizeAppError, type AppError } from "./app-error";
import { useErrorStore, type ErrorNoticeSource } from "./error-store";

export type ReportErrorOptions = {
    source?: ErrorNoticeSource;
    context?: string;
    detail?: string;
    hint?: string;
    /** 仅归一化，不弹出提示 / 不写通知中心（用于预期内错误或调用方自行提示）。 */
    silent?: boolean;
    /** 是否同时写入通知中心，默认写入。 */
    notifyCenter?: boolean;
};

const DEDUPE_WINDOW_MS = 1200;
const installed = new WeakMap<Window, () => void>();

/**
 * 上报一个异常：归一为 AppError，推入全局错误提示队列并写入通知中心。
 * 同一来源 + 同一文案 + 同一细节在 1.2s 内去重，避免一次失败弹出多条提示。
 * 主动取消（aborted）不上报。
 */
export function reportError(error: unknown, options: ReportErrorOptions = {}): AppError {
    const appError = normalizeAppError(error, { context: options.context });
    if (options.silent || appError.kind === "aborted") return appError;

    const source = options.source ?? "global";
    const message = appError.userMessage;
    const detail = options.detail ?? appError.detail;
    const now = Date.now();
    const store = useErrorStore.getState();
    const duplicate = store.notices.some((notice) => notice.source === source && notice.message === message && (notice.detail ?? "") === (detail ?? "") && now - notice.createdAt < DEDUPE_WINDOW_MS);

    if (!duplicate) {
        store.push({ source, message, detail, hint: options.hint, retryable: appError.retryable });
        if (options.notifyCenter !== false) {
            useNotificationStore.getState().push("error", "errors.notificationTitle", message);
        }
    }
    return appError;
}

/** 接口层失败提示的统一入口（source = api）。 */
export function reportApiError(error: unknown, context?: string): AppError {
    return reportError(error, { source: "api", context });
}

/**
 * 安装全局错误捕获：
 * - `error`：捕获脚本运行时错误并提示，不向用户抛出白屏；
 * - `unhandledrejection`：捕获未处理的 Promise/接口异常并提示，同时阻止默认未处理行为，避免页面崩溃。
 * 重复调用幂等；返回卸载函数。
 */
export function installGlobalErrorHandlers(win: Window = window): () => void {
    const existing = installed.get(win);
    if (existing) return existing;

    const onError = (event: ErrorEvent) => {
        if (event.error == null && !event.message) return;
        const error = event.error ?? new Error(event.message);
        reportError(error, { source: "global", context: "window.error" });
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
        reportError(event.reason, { source: "global", context: "unhandledrejection" });
        // 阻止浏览器对未处理拒绝的默认行为，接口报错时页面保持可用
        event.preventDefault?.();
    };

    win.addEventListener("error", onError);
    win.addEventListener("unhandledrejection", onUnhandledRejection as EventListener);

    const cleanup = () => {
        win.removeEventListener("error", onError);
        win.removeEventListener("unhandledrejection", onUnhandledRejection as EventListener);
        installed.delete(win);
    };
    installed.set(win, cleanup);
    return cleanup;
}

/** 测试辅助：卸载并允许再次安装。 */
export function resetGlobalErrorHandlersForTests(win: Window = window): void {
    const cleanup = installed.get(win);
    if (cleanup) cleanup();
    installed.delete(win);
}
