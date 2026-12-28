import { create } from "zustand";

/**
 * 工作台通知中心（内存态）：聚合工作台内的任务完成/失败等事件。
 * titleKey 存 i18n 键（渲染时翻译），detail 存原文摘要（prompt/错误信息）。
 */
export type WorkbenchNotificationKind = "success" | "error" | "info";

export type WorkbenchNotification = {
    id: string;
    kind: WorkbenchNotificationKind;
    titleKey: string;
    detail?: string;
    createdAt: string;
    read: boolean;
};

const MAX_NOTIFICATIONS = 50;

type NotificationStore = {
    notifications: WorkbenchNotification[];
    push: (kind: WorkbenchNotificationKind, titleKey: string, detail?: string) => void;
    markAllRead: () => void;
    clearAll: () => void;
};

let sequence = 0;

export const useNotificationStore = create<NotificationStore>()((set) => ({
    notifications: [],
    push: (kind, titleKey, detail) =>
        set((state) => {
            sequence += 1;
            const notification: WorkbenchNotification = {
                id: `n-${Date.now()}-${sequence}`,
                kind,
                titleKey,
                detail,
                createdAt: new Date().toISOString(),
                read: false,
            };
            return { notifications: [notification, ...state.notifications].slice(0, MAX_NOTIFICATIONS) };
        }),
    markAllRead: () => set((state) => ({ notifications: state.notifications.map((item) => ({ ...item, read: true })) })),
    clearAll: () => set({ notifications: [] }),
}));

export function countUnread(notifications: WorkbenchNotification[]): number {
    return notifications.filter((item) => !item.read).length;
}
