import { NovaSDK } from "@/sdk/client";
import { useUserStore, type LocalUser } from "@/stores/use-user-store";

/**
 * 工作台认证会话：登录/注册/登出与用户信息拉取。
 *
 * - 访问令牌存 localStorage（`nova_token`），SDK/协作/画布同步等已有读取方天然生效；
 * - 用户信息持久化在 `use-user-store`（localStorage），刷新后仍在；
 * - `GET /auth/user/profile`（后端已存在）用于"仅有令牌"场景补拉用户信息；
 * - `POST /auth/logout` 仅撤销 refresh 会话，访问令牌由本地清除（后端现状）。
 */

const TOKEN_KEY = "nova_token";
const sdk = new NovaSDK();

export function getSessionToken(): string | null {
    return typeof localStorage === "undefined" ? null : localStorage.getItem(TOKEN_KEY);
}

function toLocalUser(user: Record<string, unknown> | undefined | null): LocalUser {
    const record = user ?? {};
    return {
        id: String(record.id ?? ""),
        email: String(record.email ?? ""),
        name: String(record.name ?? record.username ?? record.email ?? "Nova"),
        avatar: String(record.avatar ?? record.avatarUrl ?? ""),
        plan: String(record.plan ?? "free"),
        credits: typeof record.credits === "number" ? record.credits : Number(record.credits) || 0,
    };
}

/** 登录/注册成功后落地会话（令牌 + 用户信息）。 */
export function applySession(token: string, user: Record<string, unknown> | undefined | null) {
    localStorage.setItem(TOKEN_KEY, token);
    useUserStore.getState().setUser(toLocalUser(user));
}

export async function signIn(email: string, password: string): Promise<LocalUser> {
    const res = await sdk.login(email, password);
    applySession(res.token, res.user as Record<string, unknown>);
    return toLocalUser(res.user as Record<string, unknown>);
}

export async function signUp(email: string, password: string, name: string): Promise<LocalUser> {
    const res = await sdk.register(email, password, name);
    applySession(res.token, res.user as Record<string, unknown>);
    return toLocalUser(res.user as Record<string, unknown>);
}

/** 退出登录：尽力调用后端撤销 refresh 会话，本地清除令牌与用户信息。 */
export async function signOut(): Promise<void> {
    try {
        await sdk.logout();
    } catch {
        // 后端不可达/未接入时同样完成本地登出（令牌本地清除后即失效入口）。
    }
    localStorage.removeItem(TOKEN_KEY);
    useUserStore.getState().clearSession();
}

/** 仅有令牌时补拉用户信息（GET /auth/user/profile）；失败（未接入/401）返回 null。 */
export async function fetchCurrentUser(): Promise<LocalUser | null> {
    try {
        const me = await sdk.me();
        const user = toLocalUser(me);
        if (!user.id) return null;
        useUserStore.getState().setUser(user);
        return user;
    } catch {
        return null;
    }
}
