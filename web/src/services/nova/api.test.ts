import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "@/i18n";

import { chatCompletionStream, exportPsd, getBillingStatus, login, NovaApiError, parseRetouchIntent, uploadMedia } from "./api";

function jsonResponse(status: number, body: unknown): Response {
    return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => body,
    } as unknown as Response;
}

describe("nova api error normalization", () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
        localStorage.clear();
        fetchMock.mockReset();
        vi.stubGlobal("fetch", fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("returns parsed JSON on success", async () => {
        fetchMock.mockResolvedValue(jsonResponse(200, { user: { id: "u1" }, token: "t" }));
        await expect(login("a@b.com", "secret")).resolves.toEqual({ user: { id: "u1" }, token: "t" });
    });

    it("turns HTTP 500 into a friendly localized message while keeping the status code", async () => {
        fetchMock.mockResolvedValue(jsonResponse(500, { error: { code: 500, message: "panic: runtime error" } }));
        const error = await login("a@b.com", "secret").catch((reason: unknown) => reason);
        expect(error).toBeInstanceOf(NovaApiError);
        expect(error).toMatchObject({ name: "NovaApiError", code: 500, message: i18n.t("errors.messages.server") });
    });

    it.each([
        [401, "errors.messages.unauthorized"],
        [403, "errors.messages.forbidden"],
        [404, "errors.messages.notFound"],
        [429, "errors.messages.rateLimited"],
        [503, "errors.messages.server"],
    ])("maps HTTP %i to %s", async (status, key) => {
        fetchMock.mockResolvedValue(jsonResponse(status, { error: { code: status, message: "raw server error" } }));
        await expect(login("a@b.com", "secret")).rejects.toMatchObject({
            code: status,
            message: i18n.t(key),
        });
    });

    it.each([400, 409, 422])("keeps the explicit server message for validation status %i", async (status) => {
        fetchMock.mockResolvedValue(jsonResponse(status, { error: { code: status, message: "邮箱格式不正确", detail: "email" } }));
        await expect(login("bad", "secret")).rejects.toMatchObject({
            code: status,
            message: "邮箱格式不正确",
            detail: "email",
        });
    });

    it("normalizes network failures into a friendly NovaApiError with code 0", async () => {
        fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
        const error = await login("a@b.com", "secret").catch((reason: unknown) => reason);
        expect(error).toBeInstanceOf(NovaApiError);
        expect(error).toMatchObject({ code: 0, message: i18n.t("errors.messages.network") });
    });

    it("falls back to the localized server message when the error body is not JSON", async () => {
        fetchMock.mockResolvedValue({
            ok: false,
            status: 502,
            json: async () => {
                throw new SyntaxError("Unexpected token <");
            },
        } as unknown as Response);
        await expect(login("a@b.com", "secret")).rejects.toMatchObject({
            code: 502,
            message: i18n.t("errors.messages.server"),
        });
    });

    it("uses the shared error payload reader for retouch, billing, upload and export requests", async () => {
        fetchMock.mockResolvedValueOnce(jsonResponse(503, { detail: "retouch overloaded" }));
        await expect(parseRetouchIntent("x")).rejects.toMatchObject({ code: 503, message: i18n.t("errors.messages.server") });

        fetchMock.mockResolvedValueOnce(jsonResponse(429, { detail: "billing rate limited" }));
        await expect(getBillingStatus()).rejects.toMatchObject({ code: 429, message: i18n.t("errors.messages.rateLimited") });

        fetchMock.mockResolvedValueOnce(jsonResponse(400, { detail: "unsupported image format" }));
        await expect(uploadMedia(new File(["x"], "a.png", { type: "image/png" }))).rejects.toMatchObject({
            code: 400,
            message: "unsupported image format",
        });

        fetchMock.mockResolvedValueOnce(jsonResponse(500, { detail: "psd renderer crashed" }));
        await expect(exportPsd(10, 10, [])).rejects.toMatchObject({ code: 500, message: i18n.t("errors.messages.server") });
    });

    it("normalizes stream fetch failures and error responses", async () => {
        fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
        await expect(chatCompletionStream([{ role: "user", content: "hi" }], "chat", {})).rejects.toMatchObject({
            code: 0,
            message: i18n.t("errors.messages.network"),
        });

        fetchMock.mockResolvedValueOnce(jsonResponse(500, { error: { code: 500, message: "stream crashed" } }));
        await expect(chatCompletionStream([{ role: "user", content: "hi" }], "chat", {})).rejects.toMatchObject({
            code: 500,
            message: i18n.t("errors.messages.server"),
        });
    });
});
