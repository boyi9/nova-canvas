import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** 工作台当前用户（来自后端 sessionResponse 的 user 字段：id/email/name/avatar/plan/credits）。 */
export type LocalUser = {
    id: string;
    email: string;
    name: string;
    avatar: string;
    plan: string;
    credits: number;
};

type UserStore = {
    user: LocalUser | null;
    setUser: (user: LocalUser | null) => void;
    clearSession: () => void;
};

/** 全局用户信息（localStorage 持久化，刷新后仍在；退出登录时 clearSession）。 */
export const useUserStore = create<UserStore>()(
    persist(
        (set) => ({
            user: null,
            setUser: (user) => set({ user }),
            clearSession: () => set({ user: null }),
        }),
        {
            name: "nova-workbench-user",
            storage: createJSONStorage(() => localStorage),
        },
    ),
);
