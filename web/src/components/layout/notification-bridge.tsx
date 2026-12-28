import { useEffect } from "react";

import { useNotificationStore } from "@/stores/use-notification-store";
import { useWorkbenchAgentStore } from "@/stores/use-workbench-agent-store";

/**
 * 全局通知桥（无 UI）：订阅工作台生成任务 store，
 * 任务 succeeded/failed 状态变化时推入通知中心。挂在 AppProviders，SPA 全程存活。
 */
export function NotificationBridge() {
    useEffect(() => {
        let previous = useWorkbenchAgentStore.getState().tasks;
        return useWorkbenchAgentStore.subscribe((state) => {
            const store = useNotificationStore.getState();
            for (const task of state.tasks) {
                const before = previous.find((item) => item.id === task.id);
                if (!before || before.status === task.status) continue;
                if (task.status === "succeeded") store.push("success", "topNav.notifications.taskSucceeded", task.prompt?.slice(0, 80));
                if (task.status === "failed") store.push("error", "topNav.notifications.taskFailed", task.error || task.prompt?.slice(0, 80));
            }
            previous = state.tasks;
        });
    }, []);
    return null;
}
