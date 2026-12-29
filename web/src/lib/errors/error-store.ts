import { create } from "zustand";

/** 错误提示来源：全局捕获 / 接口失败 / 错误边界 / 可回滚操作。 */
export type ErrorNoticeSource = "global" | "api" | "boundary" | "operation";

export type ErrorNotice = {
    id: string;
    source: ErrorNoticeSource;
    /** 已本地化的用户可读文案（由 normalizeAppError 产出） */
    message: string;
    detail?: string;
    /** 附加提示（如回滚成功/失败） */
    hint?: string;
    retryable: boolean;
    createdAt: number;
};

type ErrorNoticeInput = Omit<ErrorNotice, "id" | "createdAt">;

type ErrorStore = {
    notices: ErrorNotice[];
    push: (notice: ErrorNoticeInput) => string;
    dismiss: (id: string) => void;
    clear: () => void;
};

export const MAX_ERROR_NOTICES = 4;

let sequence = 0;

/** 全局错误提示队列（最多保留最近 4 条，防止刷屏）。 */
export const useErrorStore = create<ErrorStore>()((set) => ({
    notices: [],
    push: (notice) => {
        sequence += 1;
        const id = `err-${Date.now()}-${sequence}`;
        set((state) => ({ notices: [...state.notices, { ...notice, id, createdAt: Date.now() }].slice(-MAX_ERROR_NOTICES) }));
        return id;
    },
    dismiss: (id) => set((state) => ({ notices: state.notices.filter((notice) => notice.id !== id) })),
    clear: () => set({ notices: [] }),
}));
