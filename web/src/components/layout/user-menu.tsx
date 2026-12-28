import { useEffect } from "react";
import { LogIn, LogOut } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";

import { DropdownMenu, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger, UIButton, UITag } from "@/components/ui";
import { ROUTES } from "@/router/routes";
import { fetchCurrentUser, getSessionToken, signOut } from "@/services/auth-session";
import { useUserStore } from "@/stores/use-user-store";

/** 头像：优先用户头像，其次姓名首字母。 */
function Avatar({ name, avatar }: { name: string; avatar: string }) {
    if (avatar) {
        return <img src={avatar} alt="" className="size-7 shrink-0 rounded-full object-cover" />;
    }
    const initial = name.trim().charAt(0).toUpperCase() || "N";
    return (
        <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {initial}
        </span>
    );
}

/**
 * 顶栏用户菜单：用户信息展示（姓名/邮箱/版本/积分）+ 退出登录。
 * 仅有令牌而无用户信息时自动补拉（GET /auth/user/profile）；无令牌显示登录入口。
 */
export function UserMenu() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const user = useUserStore((state) => state.user);
    const token = getSessionToken();

    useEffect(() => {
        if (!user && token) void fetchCurrentUser();
    }, [user, token]);

    if (!token) {
        return (
            <Link to={ROUTES.login} className="inline-flex shrink-0 items-center" data-testid="user-signin-link">
                <UIButton type="button" variant="ghost" size="sm" leadingIcon={<LogIn className="size-4" />} className="text-muted-foreground transition hover:text-foreground">
                    {t("topNav.userMenu.signIn")}
                </UIButton>
            </Link>
        );
    }

    const displayName = user?.name || t("topNav.userMenu.loading");

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <UIButton type="button" variant="ghost" data-testid="user-menu-trigger" className="gap-2 px-1.5 text-muted-foreground transition hover:text-foreground" aria-label={t("topNav.userMenu.open")} title={user?.name || t("topNav.userMenu.open")}>
                    <Avatar name={displayName} avatar={user?.avatar || ""} />
                </UIButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 p-0" data-testid="user-menu">
                <div className="flex items-start gap-3 px-3 py-3">
                    <Avatar name={displayName} avatar={user?.avatar || ""} />
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground" data-testid="user-menu-name">
                            {user?.name || t("topNav.userMenu.loading")}
                        </p>
                        <p className="truncate text-xs text-muted-foreground" data-testid="user-menu-email">
                            {user?.email || t("topNav.userMenu.loadFailed")}
                        </p>
                        <div className="mt-1.5 flex items-center gap-1.5">
                            <UITag tone="accent">{t(`topNav.userMenu.plan.${user?.plan || "free"}`)}</UITag>
                            <span className="text-xs text-muted-foreground">
                                {t("topNav.userMenu.credits")} {user?.credits ?? 0}
                            </span>
                        </div>
                    </div>
                </div>
                <DropdownMenuSeparator className="m-0" />
                <div className="p-1">
                    <button
                        type="button"
                        data-testid="user-menu-signout"
                        className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground outline-none transition select-none hover:bg-destructive/10 hover:text-destructive"
                        onClick={async () => {
                            await signOut();
                            navigate(ROUTES.login);
                        }}
                    >
                        <LogOut className="size-4 shrink-0" />
                        {t("topNav.userMenu.signOut")}
                    </button>
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
