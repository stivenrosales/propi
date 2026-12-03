// flat-pricing S3: the server only needs to know whether billing is on (the locked shop and the App
// Home prompt). Checkout, portal and webhooks live in apps/web; seats are no longer synced (S4).

/** Same switch as the web app: billing is on only when every POLAR_* var it needs is set. */
export function polarBillingEnabled(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return ["POLAR_ACCESS_TOKEN", "POLAR_WEBHOOK_SECRET", "POLAR_MONTHLY_PRODUCT_ID", "POLAR_YEARLY_PRODUCT_ID"].every((k) => (env[k]?.trim() ?? "") !== "");
}
