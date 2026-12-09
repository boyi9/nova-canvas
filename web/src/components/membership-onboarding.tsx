import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Loader2 } from "lucide-react";
import { message } from "antd";

import { Dialog, DialogContent, DialogTitle, UIButton } from "@/components/ui";

import { createProjectSmart } from "@/services/nova/api";
import { getBillingPlans, getBillingStatus, payOrder, subscribePlan, type BillingPlan, type BillingStatus } from "@/services/nova/api";
import { membershipPlans } from "@/lib/membership";
import { onboardingSteps, starterTemplates, markOnboardingSeen, type StarterTemplate } from "@/lib/onboarding";

interface Props {
    open: boolean;
    onClose: () => void;
}

export function OnboardingModal({ open, onClose }: Props) {
    const { t } = useTranslation();
    const [step, setStep] = useState(0);
    const [creating, setCreating] = useState<string | null>(null);
    const total = onboardingSteps.length;
    const current = onboardingSteps[step];
    const Icon = current.icon;

    const finish = () => {
        markOnboardingSeen();
        onClose();
    };

    const startTemplate = async (tmpl: StarterTemplate) => {
        setCreating(tmpl.id);
        try {
            await createProjectSmart(t(tmpl.titleKey), tmpl.scene);
        } finally {
            setCreating(null);
            finish();
        }
    };

    return (
        <Dialog open={open} onOpenChange={(next) => !next && finish()}>
            <DialogContent className="max-w-[640px]" aria-describedby={undefined}>
                <div className="flex flex-col items-center gap-4 p-2 text-center">
                    <div className="grid size-16 place-items-center rounded-2xl bg-muted">
                        <Icon className="size-8" />
                    </div>
                    <div>
                        <DialogTitle className="text-lg font-semibold">{t(current.titleKey)}</DialogTitle>
                        <p className="mt-1 text-sm text-muted-foreground">{t(current.descKey)}</p>
                    </div>

                    <div className="flex w-full gap-2">
                        {starterTemplates.map((tmpl) => (
                            <UIButton
                                variant="ghost"
                                key={tmpl.id}
                                type="button"
                                disabled={creating !== null}
                                onClick={() => startTemplate(tmpl)}
                                className="flex-1 rounded-xl border border-border p-3 text-left text-xs transition hover:border-[var(--nova-line-strong)] disabled:opacity-50 block h-auto whitespace-normal"
                            >
                                <div className="font-medium">{t(tmpl.titleKey)}</div>
                                <div className="mt-0.5 text-muted-foreground">{t(tmpl.descKey)}</div>
                            </UIButton>
                        ))}
                    </div>

                    <div className="flex w-full items-center justify-between pt-2">
                        <div className="flex gap-1">
                            {onboardingSteps.map((s, i) => (
                                <span key={s.id} className={`h-1.5 rounded-full transition ${i === step ? "w-5 bg-primary" : "w-1.5 bg-muted"}`} />
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <UIButton variant="soft" onClick={finish}>
                                {t("onboarding.skip")}
                            </UIButton>
                            {step < total - 1 ? <UIButton onClick={() => setStep((s) => s + 1)}>{t("onboarding.next")}</UIButton> : <UIButton onClick={finish}>{t("onboarding.start")}</UIButton>}
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

export function MembershipModal({ open, onClose }: { open: boolean; onClose: () => void }) {
    const { t, i18n } = useTranslation();
    const isZh = i18n.language?.startsWith("zh");
    const [status, setStatus] = useState<BillingStatus | null>(null);
    const [plans, setPlans] = useState<BillingPlan[]>([]);
    const [loading, setLoading] = useState(false);
    const [subscribing, setSubscribing] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const refresh = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [st, pl] = await Promise.all([getBillingStatus().catch(() => null), getBillingPlans().catch(() => [])]);
            setStatus(st);
            setPlans(pl);
        } catch (e) {
            setError(e instanceof Error ? e.message : "加载失败");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (open) void refresh();
    }, [open, refresh]);

    const handleSubscribe = async (planId: string) => {
        setSubscribing(planId);
        try {
            const { order, pay_url } = await subscribePlan(planId, "monthly");
            if (order.status === "paid") {
                message.success(t("membership.subscribeSuccess"));
            } else if (pay_url) {
                // 演示：直接调 webhook 标记支付成功
                await payOrder(order.order_id, "paid");
                message.success(t("membership.subscribeSuccess"));
            }
            await refresh();
        } catch (e) {
            message.error(e instanceof Error ? e.message : t("membership.subscribeFailed"));
        } finally {
            setSubscribing(null);
        }
    };

    const currentPlanId = status?.plan_id;

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-w-[760px]" aria-describedby={undefined}>
                <div className="mb-3 flex items-center justify-between px-1">
                    <DialogTitle className="text-base font-semibold">{t("membership.title")}</DialogTitle>
                    {status && (
                        <span className="text-xs text-muted-foreground">
                            {t("membership.currentPlan")}: {isZh ? status.plan_name_cn : status.plan_id}
                        </span>
                    )}
                </div>
                {loading ? (
                    <div className="flex items-center justify-center py-16 text-muted-foreground">
                        <Loader2 className="mr-2 size-5 animate-spin" />
                        {t("membership.loading")}
                    </div>
                ) : error ? (
                    <div className="py-12 text-center text-sm text-destructive">
                        {error}
                        <UIButton size="sm" variant="soft" className="ml-3" onClick={refresh}>
                            {t("membership.retry")}
                        </UIButton>
                    </div>
                ) : (
                    <div className="grid gap-3 p-1 sm:grid-cols-3">
                        {(plans.length > 0
                            ? plans
                            : membershipPlans.map((p) => ({
                                  id: p.id,
                                  name_cn: t(p.nameKey),
                                  name_en: t(p.nameKey),
                                  price_cny_month: p.id === "pro" ? 9900 : p.id === "team" ? 29900 : 0,
                                  price_cny_year: 0,
                                  features_cn: p.featuresKey.map((k) => t(k)),
                                  features_en: p.featuresKey.map((k) => t(k)),
                                  highlight: p.highlight,
                              }))
                        ).map((plan) => {
                            const isCurrent = plan.id === currentPlanId;
                            const priceLabel = plan.price_cny_month === 0 ? t("membership.plan.free.price") : `¥${(plan.price_cny_month / 100).toFixed(0)} / ${t("membership.perMonth")}`;
                            return (
                                <div key={plan.id} className={`rounded-2xl border p-4 ${plan.highlight ? "border-[var(--nova-primary)]/60" : "border-border"}`}>
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-base font-semibold">{isZh ? plan.name_cn : plan.name_en}</h3>
                                        {isCurrent && <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary">{t("membership.current")}</span>}
                                    </div>
                                    <p className="mt-1 text-sm text-muted-foreground">{priceLabel}</p>
                                    <ul className="mt-3 space-y-1.5 text-xs">
                                        {(isZh ? plan.features_cn : plan.features_en).map((f, i) => (
                                            <li key={i} className="flex items-start gap-1.5">
                                                <Check className="mt-0.5 size-3.5 shrink-0 text-[var(--nova-ok)]" />
                                                <span>{f}</span>
                                            </li>
                                        ))}
                                    </ul>
                                    <UIButton variant={plan.highlight ? "primary" : "soft"} block className="mt-4" disabled={isCurrent || subscribing !== null} loading={subscribing === plan.id} onClick={() => handleSubscribe(plan.id)}>
                                        {isCurrent ? t("membership.currentCta") : t("membership.cta")}
                                    </UIButton>
                                </div>
                            );
                        })}
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
