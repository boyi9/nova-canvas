import { beforeEach, describe, expect, it } from "vitest";

import { MAX_ERROR_NOTICES, useErrorStore } from "./error-store";

describe("error store", () => {
    beforeEach(() => {
        useErrorStore.setState({ notices: [] });
    });

    it("pushes notices with unique ids and keeps only the latest four", () => {
        const store = useErrorStore.getState();
        const ids = Array.from({ length: MAX_ERROR_NOTICES + 2 }, (_, index) => store.push({ source: "api", message: `失败 ${index}`, retryable: true }));
        const notices = useErrorStore.getState().notices;
        expect(notices).toHaveLength(MAX_ERROR_NOTICES);
        expect(new Set(ids).size).toBe(ids.length);
        expect(notices.map((notice) => notice.message)).toEqual(["失败 2", "失败 3", "失败 4", "失败 5"]);
        expect(notices[0].createdAt).toBeGreaterThan(0);
    });

    it("dismisses a single notice and clears all notices", () => {
        const store = useErrorStore.getState();
        const first = store.push({ source: "global", message: "A", retryable: false });
        store.push({ source: "boundary", message: "B", retryable: false });
        useErrorStore.getState().dismiss(first);
        expect(useErrorStore.getState().notices.map((notice) => notice.message)).toEqual(["B"]);
        useErrorStore.getState().clear();
        expect(useErrorStore.getState().notices).toEqual([]);
    });
});
