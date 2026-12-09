import type { CSSProperties } from "react";
import { Timeline } from "antd";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

import { Dialog, DialogContent, DialogHeader, DialogTitle, UIButton, UITag, type UITagTone } from "@/components/ui";
import { useVersionCheck } from "@/hooks/use-version-check";
import { APP_VERSION } from "@/constant/env";
import { cn } from "@/lib/utils";

function getTagTone(type: string): UITagTone {
    if (type === "新增" || type === "Added") return "ok";
    if (type === "修复" || type === "Fixed") return "danger";
    if (type === "调整" || type === "Changed") return "accent";
    if (type === "文档" || type === "Docs") return "purple";
    return "default";
}

function releaseTypeLabel(type: string, t: TFunction) {
    const key = ({ 新增: "added", 修复: "fixed", 调整: "changed", 优化: "optimized", 文档: "docs" } as Record<string, string>)[type];
    return key ? t(`version.types.${key}`) : type;
}

type VersionReleaseModalProps = {
    className?: string;
    style?: CSSProperties;
};

export function VersionReleaseModal({ className, style }: VersionReleaseModalProps) {
    const { t } = useTranslation();
    const { open, setOpen, openReleaseModal, latestVersion, releases, checking, hasNewVersion, checkLatestRelease } = useVersionCheck();

    return (
        <>
            <UIButton
                type="button"
                variant="ghost"
                className={cn(className || "shrink-0 cursor-pointer text-xs font-medium text-muted-foreground transition hover:text-foreground dark:text-muted-foreground dark:hover:text-white", "h-auto p-0 hover:bg-transparent")}
                style={style}
                onClick={openReleaseModal}
                title={t("version.viewUpdates")}
            >
                <span className="relative inline-flex">
                    {APP_VERSION}
                    {hasNewVersion ? <span className="absolute -right-1.5 -top-1 size-1.5 rounded-full bg-green-500" /> : null}
                </span>
            </UIButton>
            <Dialog open={open} onOpenChange={(next) => !next && setOpen(false)}>
                <DialogContent className="max-w-[680px]" aria-describedby={undefined}>
                    <DialogHeader>
                        <DialogTitle>{t("version.title")}</DialogTitle>
                    </DialogHeader>
                    <div className="mb-5 grid grid-cols-2 gap-3">
                        <div className="rounded-lg border border-border p-3 dark:border-border">
                            <div className="text-xs text-muted-foreground dark:text-muted-foreground">{t("version.currentVersion")}</div>
                            <div className="mt-1 text-base font-semibold text-foreground dark:text-foreground">{APP_VERSION}</div>
                        </div>
                        <div className="rounded-lg border border-border p-3 dark:border-border">
                            <div className="flex items-center justify-between gap-3">
                                <div className="text-xs text-muted-foreground dark:text-muted-foreground">{t("version.latestVersion")}</div>
                                <UIButton
                                    type="button"
                                    variant="ghost"
                                    className="cursor-pointer bg-transparent p-0 text-[11px] font-normal text-muted-foreground underline-offset-2 transition hover:text-foreground hover:underline hover:bg-transparent dark:text-muted-foreground dark:hover:text-muted-foreground h-auto"
                                    onClick={() => void checkLatestRelease(true)}
                                >
                                    {t(checking ? "version.checking" : "version.checkUpdates")}
                                </UIButton>
                            </div>
                            <div className="mt-1 text-base font-semibold text-foreground dark:text-foreground">{latestVersion}</div>
                        </div>
                    </div>
                    <div className="max-h-[56vh] overflow-y-auto pr-2">
                        <Timeline
                            items={releases.map((release) => ({
                                content: (
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-semibold text-foreground dark:text-foreground">{release.version === "Unreleased" ? t("version.unreleased") : release.version}</span>
                                            <span className="text-xs text-muted-foreground dark:text-muted-foreground">{release.date}</span>
                                            <div className="flex min-w-0 items-center gap-1.5">
                                                {release.version === latestVersion ? <UITag tone="ok">{t("version.latest")}</UITag> : null}
                                                {release.version === APP_VERSION ? <UITag>{t("version.current")}</UITag> : null}
                                            </div>
                                        </div>
                                        <div className="mt-2 space-y-1.5">
                                            {release.items.map((item, index) => (
                                                <div key={`${release.version}-${index}`} className="flex items-start gap-2 text-sm leading-6 text-foreground">
                                                    <UITag tone={getTagTone(item.type)} className="m-0 mt-0.5 shrink-0 whitespace-nowrap">
                                                        {releaseTypeLabel(item.type, t)}
                                                    </UITag>
                                                    <span className="min-w-0 flex-1">{item.content}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ),
                            }))}
                        />
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
