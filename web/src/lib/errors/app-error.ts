import i18n from "@/i18n";

/**
 * 统一错误模型：把网络异常、HTTP 状态码、业务错误与未知异常归一为
 * 用户可读的 AppError，供错误边界 / 全局错误处理器 / 接口层共用。
 */

export type AppErrorKind = "network" | "timeout" | "aborted" | "unauthorized" | "forbidden" | "not_found" | "rate_limited" | "validation" | "server" | "client" | "unknown";

export type AppErrorParams = {
    kind: AppErrorKind;
    userMessage: string;
    status?: number;
    code?: number | string;
    detail?: string;
    context?: string;
    retryable?: boolean;
    cause?: unknown;
};

export class AppError extends Error {
    readonly kind: AppErrorKind;
    readonly userMessage: string;
    readonly status?: number;
    readonly code?: number | string;
    readonly detail?: string;
    readonly context?: string;
    readonly retryable: boolean;

    constructor(params: AppErrorParams) {
        super(params.userMessage);
        this.name = "AppError";
        this.kind = params.kind;
        this.userMessage = params.userMessage;
        this.status = params.status;
        this.code = params.code;
        this.detail = params.detail;
        this.context = params.context;
        this.retryable = params.retryable ?? RETRYABLE_KINDS.has(params.kind);
    }
}

const RETRYABLE_KINDS = new Set<AppErrorKind>(["network", "timeout", "rate_limited", "server"]);

const KIND_MESSAGE_KEYS: Record<AppErrorKind, string> = {
    network: "errors.messages.network",
    timeout: "errors.messages.timeout",
    aborted: "errors.messages.aborted",
    unauthorized: "errors.messages.unauthorized",
    forbidden: "errors.messages.forbidden",
    not_found: "errors.messages.notFound",
    rate_limited: "errors.messages.rateLimited",
    validation: "errors.messages.validation",
    server: "errors.messages.server",
    client: "errors.messages.client",
    unknown: "errors.messages.unknown",
};

const GENERIC_MESSAGES = new Set(
    [
        "",
        "unknown error",
        "failed to fetch",
        "fetch failed",
        "load failed",
        "networkerror",
        "networkerror when attempting to fetch resource.",
        "network request failed",
        "network error",
        "request failed",
        "http error",
        "internal server error",
        "bad request",
        "unauthorized",
        "forbidden",
        "not found",
        "too many requests",
        "timeout",
        "timed out",
        "request timeout",
        "err_network",
        "econnaborted",
    ].map((item) => item.toLowerCase()),
);

function kindMessage(kind: AppErrorKind): string {
    return i18n.t(KIND_MESSAGE_KEYS[kind]);
}

function asRecord(value: unknown): Record<string, unknown> | null {
    return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function readString(record: Record<string, unknown> | null, key: string): string | undefined {
    if (!record) return undefined;
    const value = record[key];
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function extractStatus(value: unknown): number | undefined {
    const record = asRecord(value);
    if (!record) return undefined;
    const response = asRecord(record.response);
    const responseData = asRecord(response?.data);
    const nestedError = asRecord(responseData?.error);
    const candidates = [record.status, record.statusCode, response?.status, nestedError?.code];
    for (const candidate of candidates) {
        if (typeof candidate === "number" && Number.isFinite(candidate) && candidate >= 100 && candidate <= 599) return candidate;
    }
    if (typeof record.code === "number" && Number.isFinite(record.code) && record.code >= 100 && record.code <= 599) return record.code;
    return undefined;
}

function extractMessage(value: unknown): string {
    if (typeof value === "string") return value.trim();
    if (value instanceof Error) return value.message.trim();
    const record = asRecord(value);
    if (!record) return "";
    const response = asRecord(record.response);
    const responseData = asRecord(response?.data);
    const nestedError = asRecord(responseData?.error);
    const candidates = [record.message, responseData?.message, nestedError?.message, responseData?.detail, record.detail];
    for (const candidate of candidates) {
        if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    }
    return "";
}

function extractDetail(value: unknown): string | undefined {
    const record = asRecord(value);
    if (!record) return undefined;
    const response = asRecord(record.response);
    const responseData = asRecord(response?.data);
    const nestedError = asRecord(responseData?.error);
    const candidates = [record.detail, responseData?.detail, nestedError?.detail, responseData?.message, nestedError?.message];
    for (const candidate of candidates) {
        if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    }
    return undefined;
}

function extractCode(value: unknown): number | string | undefined {
    const record = asRecord(value);
    if (!record) return undefined;
    const code = record.code;
    if (typeof code === "string" && code) return code;
    if (typeof code === "number" && Number.isFinite(code) && (code < 100 || code > 599)) return code;
    return undefined;
}

function isMeaningfulMessage(message: string): boolean {
    const normalized = message.trim().toLowerCase();
    if (!normalized) return false;
    if (GENERIC_MESSAGES.has(normalized)) return false;
    if (/^(http|status)\s*\d{3}$/.test(normalized)) return false;
    if (/^<(!doctype|html)/.test(normalized)) return false;
    return true;
}

function kindFromStatus(status: number): AppErrorKind {
    if (status === 401) return "unauthorized";
    if (403 === status) return "forbidden";
    if (status === 404) return "not_found";
    if (status === 408 || status === 504) return "timeout";
    if (status === 429) return "rate_limited";
    if (status >= 500) return "server";
    if (status === 400 || status === 409 || status === 422) return "validation";
    if (status >= 400) return "client";
    return "unknown";
}

function isAbortLike(value: unknown, message: string): boolean {
    const record = asRecord(value);
    const name = value instanceof Error ? value.name : readString(record, "name");
    const code = readString(record, "code");
    return name === "AbortError" || code === "ERR_CANCELED" || /\b(abort(ed)?|cancel(l)?ed)\b/i.test(message);
}

function isTimeoutLike(value: unknown, message: string): boolean {
    const record = asRecord(value);
    const name = value instanceof Error ? value.name : readString(record, "name");
    const code = readString(record, "code");
    return name === "TimeoutError" || code === "ECONNABORTED" || code === "ETIMEDOUT" || /\b(timeout|timed?\s*out)\b/i.test(message);
}

function isNetworkLike(value: unknown, message: string): boolean {
    const record = asRecord(value);
    const code = readString(record, "code");
    if (code === "ERR_NETWORK" || code === "ENOTFOUND" || code === "ECONNREFUSED" || code === "ERR_CONNECTION_REFUSED") return true;
    return /failed to fetch|fetch failed|load failed|networkerror|network request failed|network error|err_network|offline/i.test(message);
}

/**
 * 将任意异常归一为 AppError（含用户可读文案、错误类别、是否可重试）。
 * - 网络/超时/取消：按类别输出本地化提示；
 * - HTTP 状态码：按状态映射类别；校验类错误优先保留服务端明确文案；
 * - 未知异常：保留原始文案（若可读），否则输出通用提示。
 */
export function normalizeAppError(error: unknown, options: { context?: string } = {}): AppError {
    if (error instanceof AppError) {
        if (options.context && !error.context) {
            return new AppError({ kind: error.kind, userMessage: error.userMessage, status: error.status, code: error.code, detail: error.detail, context: options.context, retryable: error.retryable, cause: error });
        }
        return error;
    }

    const rawMessage = extractMessage(error);
    const serverDetail = extractDetail(error);
    const status = extractStatus(error);
    const code = extractCode(error);

    let kind: AppErrorKind;
    if (isAbortLike(error, rawMessage)) kind = "aborted";
    else if (isTimeoutLike(error, rawMessage)) kind = "timeout";
    else if (isNetworkLike(error, rawMessage)) kind = "network";
    else if (status !== undefined) kind = kindFromStatus(status);
    else kind = "unknown";

    const meaningful = isMeaningfulMessage(rawMessage);
    const keepServerMessage = meaningful && (kind === "validation" || kind === "client");
    const userMessage = keepServerMessage ? rawMessage : kind === "unknown" && meaningful ? rawMessage : kindMessage(kind);

    let detail = serverDetail;
    if (detail && detail === userMessage) detail = undefined;
    if (!detail && meaningful && rawMessage !== userMessage && kind !== "unknown") detail = rawMessage;

    return new AppError({
        kind,
        userMessage,
        status,
        code,
        detail,
        context: options.context,
        cause: error,
    });
}

/** 取用户可读文案（任何异常都返回清晰提示）。 */
export function getErrorMessage(error: unknown, fallback?: string): string {
    const appError = normalizeAppError(error);
    if (appError.kind === "unknown" && appError.userMessage === kindMessage("unknown") && fallback) return fallback;
    return appError.userMessage;
}

export { kindMessage as errorKindMessage };
