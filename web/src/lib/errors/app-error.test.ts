import { beforeEach, describe, expect, it } from "vitest";

import i18n from "@/i18n";

import { AppError, errorKindMessage, getErrorMessage, normalizeAppError } from "./app-error";

function t(key: string): string {
    return i18n.t(key);
}

describe("normalizeAppError", () => {
    beforeEach(async () => {
        await i18n.changeLanguage("zh-CN");
    });

    it("maps network failures to a friendly retryable error", () => {
        const error = normalizeAppError(new TypeError("Failed to fetch"));
        expect(error).toBeInstanceOf(AppError);
        expect(error.kind).toBe("network");
        expect(error.userMessage).toBe(t("errors.messages.network"));
        expect(error.retryable).toBe(true);
        expect(error.detail).toBeUndefined();
    });

    it("maps axios-style network codes to network errors", () => {
        const error = normalizeAppError({ code: "ERR_NETWORK", message: "Network Error" });
        expect(error.kind).toBe("network");
        expect(error.userMessage).toBe(t("errors.messages.network"));
    });

    it("maps aborted requests to the cancelled message and marks them non-retryable", () => {
        const error = normalizeAppError(new DOMException("The operation was aborted.", "AbortError"));
        expect(error.kind).toBe("aborted");
        expect(error.userMessage).toBe(t("errors.messages.aborted"));
        expect(error.retryable).toBe(false);
    });

    it("maps timeouts to a friendly retryable error", () => {
        const error = normalizeAppError(Object.assign(new Error("timeout of 10000ms exceeded"), { code: "ECONNABORTED" }));
        expect(error.kind).toBe("timeout");
        expect(error.userMessage).toBe(t("errors.messages.timeout"));
        expect(error.retryable).toBe(true);
    });

    it.each([
        [401, "unauthorized", "errors.messages.unauthorized", false],
        [403, "forbidden", "errors.messages.forbidden", false],
        [404, "not_found", "errors.messages.notFound", false],
        [408, "timeout", "errors.messages.timeout", true],
        [429, "rate_limited", "errors.messages.rateLimited", true],
        [500, "server", "errors.messages.server", true],
        [503, "server", "errors.messages.server", true],
    ] as const)("maps HTTP %i to %s with localized message", (status, kind, key, retryable) => {
        const error = normalizeAppError({ status, message: "some server message" });
        expect(error.kind).toBe(kind);
        expect(error.status).toBe(status);
        expect(error.userMessage).toBe(t(key));
        expect(error.retryable).toBe(retryable);
        expect(error.detail).toBe("some server message");
    });

    it.each([400, 409, 422])("keeps explicit server messages for validation status %i", (status) => {
        const error = normalizeAppError({ status, message: "标题不能为空" });
        expect(error.kind).toBe("validation");
        expect(error.status).toBe(status);
        expect(error.userMessage).toBe("标题不能为空");
        expect(error.detail).toBeUndefined();
    });

    it("replaces generic validation messages with the localized validation message", () => {
        const error = normalizeAppError({ status: 400, message: "Bad Request" });
        expect(error.kind).toBe("validation");
        expect(error.userMessage).toBe(t("errors.messages.validation"));
    });

    it("maps other 4xx statuses to the generic client message but keeps server detail", () => {
        const error = normalizeAppError({ status: 418, message: "I am a teapot" });
        expect(error.kind).toBe("client");
        expect(error.userMessage).toBe("I am a teapot");
        expect(error.retryable).toBe(false);
    });

    it("extracts nested api error payloads", () => {
        const error = normalizeAppError({
            response: {
                status: 503,
                data: { error: { code: 503, message: "服务维护中", detail: "maintenance" } },
            },
        });
        expect(error.kind).toBe("server");
        expect(error.status).toBe(503);
        expect(error.userMessage).toBe(t("errors.messages.server"));
        expect(error.detail).toBe("maintenance");
    });

    it("keeps readable messages for unknown errors and falls back for empty errors", () => {
        expect(normalizeAppError(new Error("boom"))).toMatchObject({ kind: "unknown", userMessage: "boom" });
        expect(normalizeAppError("boom")).toMatchObject({ kind: "unknown", userMessage: "boom" });
        expect(normalizeAppError(null)).toMatchObject({ kind: "unknown", userMessage: t("errors.messages.unknown") });
        expect(normalizeAppError(undefined).userMessage).toBe(t("errors.messages.unknown"));
    });

    it("returns the same AppError instance and only fills a missing context", () => {
        const original = normalizeAppError(new Error("boom"), { context: "first" });
        expect(normalizeAppError(original, { context: "second" })).toBe(original);
        const withoutContext = new AppError({ kind: "network", userMessage: "net" });
        const withContext = normalizeAppError(withoutContext, { context: "api" });
        expect(withContext.context).toBe("api");
        expect(withContext.kind).toBe("network");
    });

    it("getErrorMessage falls back only for unknown generic errors", () => {
        expect(getErrorMessage(null, "兜底文案")).toBe("兜底文案");
        expect(getErrorMessage(new Error("具体错误"), "兜底文案")).toBe("具体错误");
        expect(getErrorMessage({ status: 401 }, "兜底文案")).toBe(t("errors.messages.unauthorized"));
        expect(errorKindMessage("network")).toBe(t("errors.messages.network"));
    });

    it("localizes messages in English when the language switches", async () => {
        await i18n.changeLanguage("en-US");
        expect(normalizeAppError({ status: 500 }).userMessage).toBe(i18n.t("errors.messages.server"));
        expect(normalizeAppError(new TypeError("Failed to fetch")).userMessage).toBe(i18n.t("errors.messages.network"));
        await i18n.changeLanguage("zh-CN");
    });
});
