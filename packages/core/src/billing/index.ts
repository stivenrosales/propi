// S6, flat-pricing S1-S3: plans and entitlement. Pure: the subscription record comes from a port.
//
// One flat price per workspace (monthly or yearly), with a 2-month trial that Polar runs on the product.
// Plans: none (no live subscription: the workspace is locked), Pro (trialing or paid), Comped (never
// billed). Recognition is never limited by the plan; a locked workspace only takes no new reward shop
// redemptions or contributions (see planLimitReject). The active member count is informational.
import type { Instant, WorkspaceId } from "../shared/types.ts";

export type PlanName = "none" | "pro" | "comped";

/** The provider's subscription statuses (Polar uses Stripe's set). */
export type SubscriptionStatus = "incomplete" | "incomplete_expired" | "trialing" | "active" | "past_due" | "canceled" | "unpaid";

/** One workspace's paid subscription, as last reported by the billing provider. */
export interface SubscriptionRecord {
  readonly workspaceId: WorkspaceId;
  readonly provider: "polar";
  readonly subscriptionId: string;
  readonly customerId: string | null;
  readonly status: SubscriptionStatus | (string & {});
  readonly currentPeriodEnd: Instant | null;
  readonly cancelAtPeriodEnd: boolean;
  /** Seats as the provider reports them; null for the flat price (stored, never synced). */
  readonly seats: number | null;
  /** The provider's modification time: an older report never overwrites a newer one. */
  readonly sourceUpdatedAt: Instant;
}

export interface BillingAccount {
  readonly subscription: SubscriptionRecord | null;
  readonly comped: boolean;
}

export interface PlanState {
  readonly plan: PlanName;
  readonly activeMembers: number;
  /** True when there is no live subscription and the workspace is not comped. */
  readonly locked: boolean;
}

/** Statuses that keep Pro while the provider still collects (past_due retries the payment). */
const PAID: readonly string[] = ["active", "trialing", "past_due"];

/** Pro while paid, or canceled but still inside the period already paid for. */
export function isProSubscription(s: SubscriptionRecord, now: Instant): boolean {
  if (PAID.includes(s.status)) return true;
  return s.status === "canceled" && s.currentPeriodEnd !== null && s.currentPeriodEnd > now;
}

/** flat-pricing S3: the plan a workspace is on; locked when not comped and with no live subscription. */
export function planState(account: BillingAccount, activeMembers: number, now: Instant): PlanState {
  if (account.comped) return { plan: "comped", activeMembers, locked: false };
  if (account.subscription !== null && isProSubscription(account.subscription, now)) return { plan: "pro", activeMembers, locked: false };
  return { plan: "none", activeMembers, locked: true };
}

export function activeMemberCount(members: readonly { readonly active: boolean }[]): number {
  return members.filter((m) => m.active).length;
}

/** S12a: a workspace with a live subscription (Pro by isProSubscription) cannot start a second checkout. */
export function canStartCheckout(account: BillingAccount, now: Instant): boolean {
  return account.subscription === null || !isProSubscription(account.subscription, now);
}

/**
 * "foreign" (S12a): the event is for another subscription id while the stored one is still live; it is
 * recorded (idempotency) but does not replace the stored subscription.
 */
export type ApplyBillingResult = "applied" | "duplicate" | "stale" | "foreign" | "unknown_workspace";

/** S6: subscription records and comped flags, kept per workspace. */
export interface BillingStore {
  account(ws: WorkspaceId): Promise<BillingAccount>;
  /**
   * Record one provider event and upsert its subscription in one transaction. Idempotent by
   * (provider, eventId): a replay returns "duplicate" and changes nothing; an event older than the
   * stored record is recorded but does not overwrite it ("stale"). S12a: an event for a different
   * subscription id than the stored one applies only when the stored one is no longer live
   * (isProSubscription at receivedAt), otherwise "foreign".
   */
  applySubscriptionEvent(e: { readonly eventId: string; readonly type: string; readonly receivedAt: Instant; readonly subscription: SubscriptionRecord }): Promise<ApplyBillingResult>;
  /** Comped workspaces are treated as Pro and never billed. */
  setComped(ws: WorkspaceId, comped: boolean): Promise<void>;
}
