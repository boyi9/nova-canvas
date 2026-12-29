import i18n from "@/i18n";

import { normalizeAppError, type AppError } from "./app-error";
import { reportError } from "./global-error-handler";

export type RollbackPlan<T> = {
    /** 取操作前快照（同步，轻量）。 */
    snapshot: () => T;
    /** 用快照恢复操作前状态；可以是异步的（例如写回 store / 存储）。 */
    restore: (snapshot: T) => void | Promise<void>;
    context?: string;
};

export type RollbackResult<R> = { ok: true; value: R } | { ok: false; error: AppError; rolledBack: boolean };

export type RollbackRunOptions = {
    /** 失败时是否上报全局错误提示，默认 true（调用方自行提示时可设为 false）。 */
    report?: boolean;
};

/**
 * 带回滚的操作执行器：
 * 1. 执行前 snapshot() 保存快照；
 * 2. 执行异步操作；
 * 3. 失败时 restore(snapshot) 恢复状态，并上报可读错误；
 * 4. 无论回滚是否成功都返回结构化结果（不向调用方抛出未捕获异常）。
 */
export async function runWithRollback<T, R>(plan: RollbackPlan<T>, operation: () => Promise<R>, options: RollbackRunOptions = {}): Promise<RollbackResult<R>> {
    const snapshot = plan.snapshot();
    try {
        const value = await operation();
        return { ok: true, value };
    } catch (error) {
        const appError = normalizeAppError(error, { context: plan.context });
        let rolledBack = false;
        try {
            await plan.restore(snapshot);
            rolledBack = true;
        } catch (restoreError) {
            console.error("[rollback] restore failed", restoreError);
        }
        if (options.report !== false) {
            reportError(appError, {
                source: "operation",
                context: plan.context,
                hint: i18n.t(rolledBack ? "errors.rollback" : "errors.rollbackFailed"),
            });
        }
        return { ok: false, error: appError, rolledBack };
    }
}
