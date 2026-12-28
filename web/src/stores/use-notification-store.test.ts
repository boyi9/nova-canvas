import { beforeEach, describe, expect, it } from "vitest";

import { countUnread, useNotificationStore } from "./use-notification-store";

describe("useNotificationStore", () => {
    beforeEach(() => {
        useNotificationStore.getState().clearAll();
    });

    it("push adds newest-first with unread flag and caps at 50", () => {
        const store = useNotificationStore.getState();
        for (let index = 0; index < 55; index += 1) {
            store.push("info", "topNav.notifications.taskSucceeded", `#${index}`);
        }
        const notifications = useNotificationStore.getState().notifications;
        expect(notifications).toHaveLength(50);
        expect(countUnread(notifications)).toBe(50);
        expect(notifications[0].detail).toBe("#54");
    });

    it("markAllRead clears unread counts without deleting items", () => {
        const store = useNotificationStore.getState();
        store.push("success", "topNav.notifications.taskSucceeded");
        store.push("error", "topNav.notifications.taskFailed", "boom");
        expect(countUnread(useNotificationStore.getState().notifications)).toBe(2);

        store.markAllRead();
        const notifications = useNotificationStore.getState().notifications;
        expect(countUnread(notifications)).toBe(0);
        expect(notifications).toHaveLength(2);
    });

    it("clearAll empties the feed", () => {
        const store = useNotificationStore.getState();
        store.push("info", "topNav.notifications.taskSucceeded");
        store.clearAll();
        expect(useNotificationStore.getState().notifications).toHaveLength(0);
    });
});
