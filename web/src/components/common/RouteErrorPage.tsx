import { useEffect } from "react";
import { Result } from "antd";
import { isRouteErrorResponse, useNavigate, useRouteError } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { UIButton } from "@/components/ui";
import { reportError } from "@/lib/errors/global-error-handler";
import { ROUTES } from "@/router/routes";

/**
 * 路由级错误边界（createBrowserRouter 的 errorElement）。
 *
 * 与组件级 ErrorBoundary 的分工：
 * - 组件级边界捕获子树渲染异常，保留布局；
 * - 路由级边界兜住 loader/懒加载/布局本身的异常，仍可导航回首页。
 */
export function RouteErrorPage() {
    const error = useRouteError();
    const navigate = useNavigate();
    const { t } = useTranslation();

    const status = isRouteErrorResponse(error) ? error.status : 500;
    const subTitle = isRouteErrorResponse(error) ? String(error.data ?? error.statusText ?? "") : error instanceof Error ? error.message : "";

    // 路由级异常统一上报到全局错误提示与通知中心；404 属于预期内导航结果，不弹错误提示
    useEffect(() => {
        if (status === 404) return;
        const routeError = isRouteErrorResponse(error) ? new Error(subTitle || error.statusText || `Route error ${status}`) : error instanceof Error ? error : new Error(String(error ?? "Route error"));
        reportError(routeError, { source: "boundary", context: "route" });
    }, [error, status, subTitle]);

    return (
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
            <Result
                status={status === 404 ? "404" : "error"}
                title={status === 404 ? t("routeError.notFound") : t("routeError.title")}
                subTitle={subTitle || t("routeError.subtitle")}
                extra={[
                    <UIButton key="home" onClick={() => navigate(ROUTES.nova)}>
                        {t("routeError.goHome")}
                    </UIButton>,
                    <UIButton key="reload" variant="soft" onClick={() => window.location.reload()}>
                        {t("routeError.reload")}
                    </UIButton>,
                ]}
            />
        </div>
    );
}
