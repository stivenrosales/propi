import { Badge, Button, Card, CardTitle, Flash, PageHeader, Stat } from "@/components/app/ui";
import { formatDate } from "@propi/core/i18n";
import { billingPage } from "@/i18n/admin-billing.messages";
import { getLocale } from "@/i18n/locale";
import { requireViewer } from "@/server/auth";
import { billingView } from "@/server/billing";
import { manageBillingAction, startTrialAction } from "@/server/billing-actions";
import { site } from "@/content/site";

export async function generateMetadata() {
  return { title: billingPage.t(await getLocale())("title") };
}

// S6, flat-pricing S1-S3: the workspace plan, the trial and the flat price, start and manage through Polar.
export default async function Billing({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const viewer = await requireViewer("admin");
  const sp = await searchParams;
  const { configured, plan, subscription } = await billingView(viewer.ws);
  const sub = subscription;
  const L = await getLocale();
  const t = billingPage.t(L);
  const trial = site.pricing.trialMonths;
  const trialing = sub !== null && sub.status === "trialing" && plan.plan === "pro";
  const date = (ms: number) => formatDate(L, ms, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

  return (
    <>
      <PageHeader title={t("title")} eyebrow={t("eyebrow")} />
      <Flash ok={sp.ok} error={sp.error} />
      {!configured ? (
        <Card>
          <CardTitle>{t("notConfigured")}</CardTitle>
          <p className="text-sm text-ink-soft">{t("notConfiguredBody")}</p>
        </Card>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardTitle action={<Badge tone={plan.locked ? "muted" : "mint"}>{t(trialing ? "plan.trial" : `plan.${plan.plan}`)}</Badge>}>{t("yourPlan")}</CardTitle>
            <div className={sub !== null && plan.plan === "pro" ? "grid gap-3 sm:grid-cols-2" : "grid gap-3"}>
              <Stat label={t("activeMembers")} value={plan.activeMembers} sub={t("noLimit")} tone={plan.locked ? "coral" : "white"} />
              {sub !== null && plan.plan === "pro" ? (
                <Stat label={trialing ? t("trialEndsOn") : sub.cancelAtPeriodEnd ? t("endsOn") : t("renewsOn")} value={sub.currentPeriodEnd === null ? "—" : date(sub.currentPeriodEnd)} />
              ) : null}
            </div>
            {plan.locked ? <p className="mt-4 text-sm font-semibold text-coral-ink">{t("locked", { count: trial })}</p> : null}
            <p className="mt-4 text-sm text-ink-soft">{t("explain", { monthly: site.pricing.monthlyUsd, yearly: site.pricing.yearlyUsd, count: trial })}</p>
          </Card>

          <Card>
            <CardTitle>{t("manage")}</CardTitle>
            <div className="flex flex-wrap gap-3">
              {plan.plan === "none" ? (
                <form action={startTrialAction}>
                  <Button>{t("startTrial", { count: trial })}</Button>
                </form>
              ) : null}
              {sub !== null ? (
                <form action={manageBillingAction}>
                  <Button tone="cream">{t("manageBilling")}</Button>
                </form>
              ) : null}
              {plan.plan === "comped" ? <p className="text-sm text-ink-soft">{t("comped")}</p> : null}
            </div>
            <p className="mt-4 text-sm text-ink-soft">{t("polar")}</p>
          </Card>
        </div>
      )}
    </>
  );
}
