export const site = {
  name: "Propi",
  tagline: "Say thanks. Make it count.",
  description:
    "Open-source peer recognition for Slack. Give props with an emoji, keep them in an append-only ledger, and redeem them in your team's shop. Hosted or self-hosted, AGPL-3.0.",
  // Set NEXT_PUBLIC_SITE_URL to the public origin in production.
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  github: "https://github.com/stivenrosales/propi",
  license: "https://github.com/stivenrosales/propi/blob/main/LICENSE",
  installHref: "/slack/install",
  signInHref: "/signin",
  appHref: "/app",
  hostedDomain: "propihq.com",
  // Plan facts, matching the FAQ, why-propi and the terms page.
  // flat-pricing S1 S2: one price per workspace, any number of members; the trial runs in Polar.
  pricing: { monthlyUsd: 9, yearlyUsd: 79, trialMonths: 2, billedBy: "Polar" },
  privacy: "/privacy",
  terms: "/terms",
  contactEmail: "hola@propihq.com",
} as const;

/** flat-pricing S1: what the yearly price saves against twelve monthly payments, rounded down. */
export function yearlySavingPercent(p: { readonly monthlyUsd: number; readonly yearlyUsd: number } = site.pricing): number {
  return Math.floor((1 - p.yearlyUsd / (p.monthlyUsd * 12)) * 100);
}
