# Flat pricing: $9/month or $79/year, 2-month trial with card

Objective: replace Free (5 active members) + Pro ($2 per active member) with one flat price per workspace and a Polar trial.
Branch: feat/flat-pricing. Delivery: ask-on-risk. Tests: Vitest (`npx vitest run`), typecheck `npx tsc -b`.

## Specs

- S1 Flat price per workspace, any number of members: "tarifa plana de 9$ al mes y al aõn cobre 79$" / "esta bien 79". Monthly $9, yearly $79. No per-seat price.
- S2 "el plan gratis seria prueba gratuita de 2 meses", option chosen "B": the admin enters a card at Polar checkout, is not charged for 2 months, then Polar charges automatically. Trial is configured on the Polar products (trial_interval month, count 2, trial_payment_setup_required true). Checkout offers both products (monthly and yearly) so the admin picks one.
- S3 No free plan. Assumption (keeps the existing S7 rule): a workspace that is not comped and has no live subscription (active, trialing, past_due, or canceled until period end) keeps gifting, but the reward shop refuses new redemptions and Contribute with `plan_limit`; admins see a "start your 2-month free trial" prompt in the web admin and the App Home. Comped (Pearson) is unchanged. Self-host (no POLAR_* env) has no limit, unchanged.
- S4 Seats are gone: checkout sends no seats, the hourly seat sync (old cloud S11) is removed. The S12 guards (no second checkout while live, no overwrite by a foreign subscription) stay.
- S5 Every user-facing price text follows S1-S3 in EN and ES: landing (hero, pricing, why-propi, FAQ), terms, admin billing page, Slack App Home prompt and plan_limit errors.
- S6 Polar live: create the two products with the trial; env POLAR_MONTHLY_PRODUCT_ID and POLAR_YEARLY_PRODUCT_ID replace POLAR_PRO_PRODUCT_ID; deploy.

## Tasks

- T1 S3 S4: core/app/db/server plan model (no free limit, no seat sync). Route: inline. Status: pending.
- T2 S1 S2 S4 S5: web checkout with two products, admin billing, landing, terms, Slack texts EN/ES. Route: inline. Status: pending.
- T3 S2 S6: Polar live products, env, deploy. Route: inline. Status: pending.

## Log

- L1 (2026-12-03) user: "Otra cosa, cambiamos modelo de negocio, tarifa plana de 9$ al mes y al aõn cobre 79$, te aprece bien? porque mas usuariosn no nos suman mucho y es otro modleo de negocio la verdad, camovs competitivos"
- L2 (2026-12-03) user: "esta bein 79 amigo, y si toca polar y todo el plan gratis seria prueba gratuita de 2 meses"
- L3 (2026-12-03) user chose "B" (card at checkout, Polar-managed trial). Polar docs confirm product fields trial_interval, trial_interval_count, trial_payment_setup_required. Current free limit in code is 5 (launch-polish L6), not 10.
