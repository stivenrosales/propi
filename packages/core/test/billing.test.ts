// S6, flat-pricing S3: plan entitlement from the subscription record.
import { describe, expect, test } from "vitest";
import { activeMemberCount, canStartCheckout, planState, type Instant, type SubscriptionRecord, type WorkspaceId } from "../src/index.ts";

const NOW = Date.UTC(2026, 10, 25) as Instant;
const DAY = 86_400_000;
const sub = (over: Partial<SubscriptionRecord> = {}): SubscriptionRecord => ({
  workspaceId: "ws-1" as WorkspaceId,
  provider: "polar",
  subscriptionId: "sub_1",
  customerId: "cus_1",
  status: "active",
  currentPeriodEnd: (NOW + 10 * DAY) as Instant,
  cancelAtPeriodEnd: false,
  seats: 12,
  sourceUpdatedAt: NOW,
  ...over,
});

describe("flat-pricing S3 entitlement", () => {
  test("with no subscription the workspace is locked, whatever its size", () => {
    expect(planState({ subscription: null, comped: false }, 1, NOW)).toEqual({ plan: "none", activeMembers: 1, locked: true });
    expect(planState({ subscription: null, comped: false }, 500, NOW)).toEqual({ plan: "none", activeMembers: 500, locked: true });
  });

  test("a trialing subscription (the 2-month trial) unlocks the workspace", () => {
    expect(planState({ subscription: sub({ status: "trialing" }), comped: false }, 30, NOW)).toEqual({ plan: "pro", activeMembers: 30, locked: false });
  });

  test("an active subscription unlocks it, at any member count", () => {
    expect(planState({ subscription: sub(), comped: false }, 500, NOW)).toEqual({ plan: "pro", activeMembers: 500, locked: false });
  });

  test("a subscription canceled at period end stays paid until the period ends", () => {
    expect(planState({ subscription: sub({ cancelAtPeriodEnd: true }), comped: false }, 30, NOW).plan).toBe("pro");
    // Polar may also report status "canceled" before the period ends.
    expect(planState({ subscription: sub({ status: "canceled", cancelAtPeriodEnd: true }), comped: false }, 30, NOW).plan).toBe("pro");
  });

  test("a revoked, unpaid or incomplete subscription locks the workspace", () => {
    const revoked = sub({ status: "canceled", currentPeriodEnd: (NOW - DAY) as Instant });
    expect(planState({ subscription: revoked, comped: false }, 30, NOW)).toEqual({ plan: "none", activeMembers: 30, locked: true });
    expect(planState({ subscription: sub({ status: "unpaid" }), comped: false }, 30, NOW).locked).toBe(true);
    expect(planState({ subscription: sub({ status: "incomplete" }), comped: false }, 30, NOW).locked).toBe(true);
  });

  test("a comped workspace is never locked", () => {
    expect(planState({ subscription: null, comped: true }, 300, NOW)).toEqual({ plan: "comped", activeMembers: 300, locked: false });
  });

  test("active members are the members not deactivated", () => {
    expect(activeMemberCount([{ active: true }, { active: false }, { active: true }])).toBe(2);
  });
});

describe("S12a one live subscription per workspace", () => {
  test("checkout is refused while a subscription is live (active, trialing, past_due, canceled with period left)", () => {
    for (const s of [sub(), sub({ status: "trialing" }), sub({ status: "past_due" }), sub({ status: "canceled" })]) expect(canStartCheckout({ subscription: s, comped: false }, NOW)).toBe(false);
  });

  test("checkout is allowed with no subscription or one that is no longer live", () => {
    expect(canStartCheckout({ subscription: null, comped: false }, NOW)).toBe(true);
    expect(canStartCheckout({ subscription: sub({ status: "canceled", currentPeriodEnd: (NOW - DAY) as Instant }), comped: false }, NOW)).toBe(true);
    expect(canStartCheckout({ subscription: sub({ status: "incomplete_expired" }), comped: false }, NOW)).toBe(true);
  });
});
