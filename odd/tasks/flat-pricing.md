# Flat pricing: $9/month or $79/year, 2-month trial with card

Objective: replace Free (5 active members) + Pro ($2 per active member) with one flat price per workspace and a Polar trial.
Branch: feat/flat-pricing. Delivery: ask-on-risk. Tests: Vitest (`npx vitest run`), typecheck `npx tsc -b`.

## Specs

- S1 Flat price per workspace, any number of members: "tarifa plana de 9$ al mes y al aõn cobre 79$" / "esta bien 79". Monthly $9, yearly $79. No per-seat price.
- S2 Trial is 1 month (L6 "mejor 1 mes gratis amigo, cmaibes esotambien en codigo y todo", replacing "el plan gratis seria prueba gratuita de 2 meses"), option chosen "B": the admin enters a card at Polar checkout, is not charged for 2 months, then Polar charges automatically. Trial is configured on the Polar products (trial_interval month, count 1, trial_payment_setup_required true). Checkout offers both products (monthly and yearly) so the admin picks one.
- S3 No free plan. Assumption (keeps the existing S7 rule): a workspace that is not comped and has no live subscription (active, trialing, past_due, or canceled until period end) keeps gifting, but the reward shop refuses new redemptions and Contribute with `plan_limit`; admins see a "start your 2-month free trial" prompt in the web admin and the App Home. Comped (Pearson) is unchanged. Self-host (no POLAR_* env) has no limit, unchanged.
- S4 Seats are gone: checkout sends no seats, the hourly seat sync (old cloud S11) is removed. The S12 guards (no second checkout while live, no overwrite by a foreign subscription) stay.
- S5 Every user-facing price text follows S1-S3 in EN and ES: landing (hero, pricing, why-propi, FAQ), terms, admin billing page, Slack App Home prompt and plan_limit errors.
- S6 Polar live: create the two products with the trial; env POLAR_MONTHLY_PRODUCT_ID and POLAR_YEARLY_PRODUCT_ID replace POLAR_PRO_PRODUCT_ID; deploy.

## Tasks

- T1 S3 S4: core/app/db/server plan model (no free limit, no seat sync). Route: inline. Status: done, ab9f1d5.
- T2 S1 S2 S4 S5: web checkout with two products, admin billing, landing, terms, Slack texts EN/ES. Route: inline. Status: done, 1310bb4.
- T3 S2 S6: Polar live products, env, deploy. Route: inline. Status: done, deployed propi@1310bb4.
- T4 S2 S5: trial 2 -> 1 month in code, copy (plural one/other on {count}), Polar products, deploy. Route: inline. Status: done, ada8c21, deployed propi@ada8c21.

## Log

- L1 (2026-12-03) user: "Otra cosa, cambiamos modelo de negocio, tarifa plana de 9$ al mes y al aõn cobre 79$, te aprece bien? porque mas usuariosn no nos suman mucho y es otro modleo de negocio la verdad, camovs competitivos"
- L2 (2026-12-03) user: "esta bein 79 amigo, y si toca polar y todo el plan gratis seria prueba gratuita de 2 meses"
- L3 (2026-12-03) user chose "B" (card at checkout, Polar-managed trial). Polar docs confirm product fields trial_interval, trial_interval_count, trial_payment_setup_required. Current free limit in code is 5 (launch-polish L6), not 10.
- L4 (2026-12-03) T1+T2: 908/908 tests green with Postgres (dev compose on 55433), typecheck clean (root tsc -b and apps/web). Yearly saving shown as 26% (floor of 26.85%).
- L5 (2026-12-03) T3: live token lacks products scope, so products were created in the Polar dashboard: Propi Monthly 7dde49c1-6324-4e31-a371-7ca3a9b54666 ($9/month), Propi Yearly 818e2403-a87c-4c94-8cb2-a498f5bd7a3f ($79/year), both trial 2 months with card required. /opt/propi/propi.env backed up to propi.env.bak-pre-flat-pricing, POLAR_PRO_PRODUCT_ID replaced. main fast-forwarded and deployed propi@1310bb4; a test checkout via API lists both products with trial month x2. Old "Propi Pro" seat product left active in Polar (unused). Workspace 01a2150c (2 members, no subscription) is now locked by design; Pearson stays comped.
- L6 (2026-12-03) user: "ok, esta bien amigo, pero mejor 1 mes gratis amigo, cmaibes esotambien en codigo y todo". site.pricing.trialMonths 1; trial copy fed by site.pricing became plurals on {count} so "1 mes" / "2 meses" both read right; hardcoded "2-month" copy in Slack Home, plan_limit errors and the admin banner now says "the free trial" with no length. RED 11 tests, GREEN 908/908, typecheck clean.
- L7 (2026-12-03) T4: Polar Propi Monthly and Propi Yearly edited in dashboard to trial 1 month (API checkout confirms trial 1 month on both). Deployed propi@ada8c21, web and server 1/1, landing and terms show "1-month free trial". Pearson infographic and proposal page updated to 1 mes.
