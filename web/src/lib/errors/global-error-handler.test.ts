import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "@/i18n";
import { useNotificationStore } from "@/stores/use-notification-store";

import { useErrorStore } from "./error-store";
import { installGlobalErrorHandlers, reportApiError, reportError, resetGlobalErrorHandlersForTests } from "./global-error-handler";

describe("global error handler", () => {
    beforeEach(() => {
        resetGlobalErrorHandlersForTests();
        useErrorStore.setState({ notices: [] });
        useNotificationStore.setState({ notifications: [] });
    });

    afterEach(() => {
        resetGlobalErrorHandlersForTests();
        vi.restoreAllMocks();
    });

    it("reports a normalized error to the toast queue and the notification center", () => {
        const appError = reportError(new TypeError("Failed to fetch"), { source: "api", context: "query:test" });
        expect(appError.kind).toBe("network");
        const notices = useErrorStore.getState().notices;
        expect(notices).toHaveLength(1);
        expect(notices[0]).toMatchObject({
            source: "api",
            message: i18n.t("errors.messages.network"),
            retryable: true,
        });
        const notifications = useNotificationStore.getState().notifications;
        expect(notifications).toHaveLength(1);
        expect(notifications[0]).toMatchObject({
            kind: "error",
            titleKey: "errors.notificationTitle",
            detail: i18n.t("errors.messages.network"),
        });
    });

    it("deduplicates identical errors from the same source within the window", () => {
        reportApiError({ status: 500, message: "boom" });
        reportApiError({ status: 500, message: "boom" });
        expect(useErrorStore.getState().notices).toHaveLength(1);
        expect(useNotificationStore.getState().notifications).toHaveLength(1);

        reportError({ status: 500, message: "boom" }, { source: "api" });
        expect(useErrorStore.getState().notices).toHaveLength(1);

        reportError({ status: 500, message: "boom" }, { source: "operation" });
        expect(useErrorStore.getState().notices).toHaveLength(2);
    });

    it("can skip the notification center while still showing the toast", () => {
        reportError(new Error("boom"), { source: "boundary", notifyCenter: false });
        expect(useErrorStore.getState().notices).toHaveLength(1);
        expect(useNotificationStore.getState().notifications).toHaveLength(0);
    });

    it("ignores silent reports and aborted operations", () => {
        reportError(new Error("boom"), { silent: true });
        reportError(new DOMException("aborted", "AbortError"));
        expect(useErrorStore.getState().notices).toHaveLength(0);
        expect(useNotificationStore.getState().notifications).toHaveLength(0);
    });

    it("captures window error events", () => {
        const cleanup = installGlobalErrorHandlers(window);
        const error = new Error("runtime exploded");
        window.dispatchEvent(new ErrorEvent("error", { error, message: error.message }));
        expect(useErrorStore.getState().notices[0]).toMatchObject({ source: "global", message: "runtime exploded" });
        cleanup();
    });

    it("captures unhandled rejections, prevents default and stays idempotent", () => {
        const first = installGlobalErrorHandlers(window);
        const second = installGlobalErrorHandlers(window);
        expect(second).toBe(first);

        const event = new Event("unhandledrejection") as PromiseRejectionEvent;
        Object.defineProperty(event, "reason", { value: new TypeError("Failed to fetch") });
        const preventDefault = vi.spyOn(event, "preventDefault");
        window.dispatchEvent(event);

        expect(preventDefault).toHaveBeenCalledTimes(1);
        expect(useErrorStore.getState().notices).toHaveLength(1);
        expect(useErrorStore.getState().notices[0]).toMatchObject({
            source: "global",
            message: i18n.t("errors.messages.network"),
        });

        first();
        const afterCleanup = new Event("unhandledrejection") as PromiseRejectionEvent;
        Object.defineProperty(afterCleanup, "reason", { value: new Error("ignored after cleanup") });
        window.dispatchEvent(afterCleanup);
        expect(useErrorStore.getState().notices).toHaveLength(1);
    });

    it("ignores empty window error events", () => {
        const cleanup = installGlobalErrorHandlers(window);
        window.dispatchEvent(new ErrorEvent("error", { message: "" }));
        expect(useErrorStore.getState().notices).toHaveLength(0);
        cleanup();
    });
});
