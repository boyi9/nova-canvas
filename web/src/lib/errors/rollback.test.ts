import { beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "@/i18n";

import { useErrorStore } from "./error-store";
import { runWithRollback } from "./rollback";

describe("runWithRollback", () => {
    beforeEach(() => {
        useErrorStore.setState({ notices: [] });
    });

    it("returns the operation value without restoring when the operation succeeds", async () => {
        const restore = vi.fn();
        const result = await runWithRollback({ snapshot: () => ({ value: 1 }), restore }, async () => "ok");
        expect(result).toEqual({ ok: true, value: "ok" });
        expect(restore).not.toHaveBeenCalled();
        expect(useErrorStore.getState().notices).toHaveLength(0);
    });

    it("restores the snapshot and reports the failure with a rollback hint", async () => {
        let state = { items: ["a"] };
        const result = await runWithRollback(
            {
                snapshot: () => ({ ...state, items: [...state.items] }),
                restore: (snapshot) => {
                    state = snapshot;
                },
                context: "test.operation",
            },
            async () => {
                state = { items: ["a", "b"] };
                throw new Error("保存失败");
            },
        );

        expect(state).toEqual({ items: ["a"] });
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.rolledBack).toBe(true);
            expect(result.error.userMessage).toBe("保存失败");
            expect(result.error.context).toBe("test.operation");
        }

        const notices = useErrorStore.getState().notices;
        expect(notices).toHaveLength(1);
        expect(notices[0]).toMatchObject({
            source: "operation",
            message: "保存失败",
            hint: i18n.t("errors.rollback"),
        });
    });

    it("supports async restore and reports when rollback itself fails", async () => {
        const restore = vi.fn(async () => {
            throw new Error("restore failed");
        });
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        const result = await runWithRollback({ snapshot: () => 1, restore }, async () => {
            throw new Error("tail failed");
        });

        expect(restore).toHaveBeenCalledWith(1);
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.rolledBack).toBe(false);
        expect(useErrorStore.getState().notices[0]).toMatchObject({
            source: "operation",
            hint: i18n.t("errors.rollbackFailed"),
        });
        consoleError.mockRestore();
    });

    it("does not report when reporting is disabled", async () => {
        const restore = vi.fn();
        const result = await runWithRollback(
            { snapshot: () => 0, restore },
            async () => {
                throw new TypeError("Failed to fetch");
            },
            { report: false },
        );
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.rolledBack).toBe(true);
            expect(result.error.kind).toBe("network");
        }
        expect(useErrorStore.getState().notices).toHaveLength(0);
    });
});
