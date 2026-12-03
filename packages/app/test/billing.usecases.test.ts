// flat-pricing S3: a workspace with no live subscription keeps gifting but takes no new reward shop redemptions.
import { describe, expect, test } from "vitest";
import { type Directory, type Instant, type MemberRecord, type SubscriptionRecord, type WorkspaceId } from "@propi/core";
import { createApp, workspacePlan } from "../src/index.ts";
import { createMemoryBillingStore } from "../src/testing/index.ts";
import { T0, WS, activeReward, contribute, createCollab, redeem, shopSetup } from "./shop.setup.ts";
import { giveCmd, mention, msg } from "./setup.ts";

// shopSetup has 6 active members (ana, bob, diana, lind, boss, rita) and one deactivated (gone).
const team = {};
const tiny = { inactive: ["lind", "bob", "diana", "boss", "rita"] };

const proSub = (over: Partial<SubscriptionRecord> = {}): SubscriptionRecord => ({
  workspaceId: WS,
  provider: "polar",
  subscriptionId: "sub_1",
  customerId: "cus_1",
  status: "active",
  currentPeriodEnd: (T0 + 86_400_000) as Instant,
  cancelAtPeriodEnd: false,
  seats: null,
  sourceUpdatedAt: T0,
  ...over,
});

function billed(setup: { members?: string[]; inactive?: string[] }, account: { subscription?: SubscriptionRecord; comped?: boolean } = {}) {
  const s = shopSetup(setup);
  const billing = createMemoryBillingStore();
  if (account.subscription) billing.put(account.subscription);
  if (account.comped) void billing.setComped(WS, true);
  const app = createApp(s.mem.ports, { billing });
  return { ...s, app, billing, run: (cmd: Parameters<typeof s.app.executeAny>[0]) => app.executeAny(cmd) };
}

describe("flat-pricing S3 locked shop on redemptions", () => {
  test("a workspace with no subscription cannot create a redemption", async () => {
    const { run, fund, redeemable } = billed(team);
    const rw = await activeReward(run as never);
    await fund("ana", 20);
    const r = await run(redeem("ana", rw));
    expect(r).toEqual({ ok: false, replayed: false, error: { code: "plan_limit" } });
    expect(await redeemable("ana")).toBe(20);
  });

  test("there is no free size: a 1-member workspace with no subscription is locked too", async () => {
    const { run, fund } = billed(tiny);
    const rw = await activeReward(run as never);
    await fund("ana", 20);
    expect(await run(redeem("ana", rw))).toEqual({ ok: false, replayed: false, error: { code: "plan_limit" } });
  });

  test("a trialing or active subscription, or a comped workspace, redeems", async () => {
    for (const account of [{ subscription: proSub({ status: "trialing" }) }, { subscription: proSub() }, { comped: true }]) {
      const { run, fund } = billed(team, account);
      const rw = await activeReward(run as never);
      await fund("ana", 20);
      expect((await run(redeem("ana", rw))).ok).toBe(true);
    }
  });

  test("gifts are never blocked by the plan", async () => {
    const { app } = billed(team);
    const r = await app.execute(giveCmd("ana", msg("@Bob thanks :taco:", [mention("bob")], 1)));
    expect(r.ok).toBe(true);
  });

  test("without a billing store (self-host, billing not configured) redemptions work as before", async () => {
    const { run, fund } = shopSetup(team);
    const rw = await activeReward(run);
    await fund("ana", 20);
    expect((await run(redeem("ana", rw))).ok).toBe(true);
  });

  test("workspacePlan reads the plan state admins see", async () => {
    const { mem, billing } = billed(team);
    expect(await workspacePlan({ billing, directory: mem.ports.directory, clock: mem.ports.clock }, WS)).toEqual({ plan: "none", activeMembers: 6, locked: true });
  });
});

describe("S12b locked shop on group reward contributions", () => {
  async function collab(members: { members?: string[]; inactive?: string[] }, account: { subscription?: SubscriptionRecord } = {}) {
    const s = billed(members, account);
    const c = await s.run(createCollab(12));
    if (!c.ok) throw new Error("createCollab failed");
    await s.fund("ana", 20);
    return { ...s, collabId: (c.value as { collabId: string }).collabId };
  }

  test("a workspace with no subscription cannot contribute; nothing is spent", async () => {
    const { run, collabId, redeemable } = await collab(team);
    expect(await run(contribute("ana", collabId, 4))).toEqual({ ok: false, replayed: false, error: { code: "plan_limit" } });
    expect(await redeemable("ana")).toBe(20);
  });

  test("with a trialing or active subscription, contributions work as before", async () => {
    for (const [members, account] of [[team, { subscription: proSub({ status: "trialing" }) }], [team, { subscription: proSub() }]] as const) {
      const { run, collabId } = await collab(members, account);
      expect((await run(contribute("ana", collabId, 4))).ok).toBe(true);
    }
  });
});
