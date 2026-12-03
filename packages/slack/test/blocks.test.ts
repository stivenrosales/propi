// Block Kit rendering (S1, S13, S28, S29, S48, S54, S83, S86): pure data → Slack JSON.
import { describe, expect, test } from "vitest";
import type { MemberId, PosInt, Reward } from "@propi/app";
import { errorText, homeView, notificationMessage, redemptionApprovalMessage, redemptionMessage, shopBlocks, type RenderContext } from "../src/index.ts";
import { settings } from "./lookup.ts";

const ctx: RenderContext = { currency: settings().currency, who: (m) => (m === "ana" ? "<@U0ANA00001>" : "a teammate"), appUrl: "https://propi.example", locale: "en" };
const m = (s: string) => s as MemberId;
const reward = (over: Partial<Reward> = {}): Reward => ({
  id: "reward-mug",
  title: "Mug",
  description: "A <b> mug",
  image: null,
  cost: 3 as PosInt,
  stock: 2,
  variants: [],
  categories: [],
  internalCost: null,
  instructions: "",
  status: "active",
  autoApprove: null,
  giftCard: false,
  createdAt: 0 as never,
  ...over,
});

describe("notifications", () => {
  test("S29: the giver's confirmation carries the remaining allowance in the workspace currency (S1)", () => {
    expect(notificationMessage({ type: "gift_confirmation", to: m("giver"), giftId: "g1" as never, totalCost: 4, remainingAllowance: 1 }, ctx).text).toBe(
      "You gave :taco: 4 tacos. You have 1 taco left to give today.",
    );
    const pesos: RenderContext = { ...ctx, currency: { primaryEmoji: ":star:", singular: "star", plural: "stars", extraEmojis: new Map() } };
    expect(notificationMessage({ type: "gift_confirmation", to: m("giver"), giftId: "g1" as never, totalCost: 1, remainingAllowance: 0 }, pesos).text).toBe(
      "You gave :star: 1 star. You have 0 stars left to give today.",
    );
  });

  test("S13: over allowance explains cost, what is left and how to fix it", () => {
    expect(errorText({ code: "over_allowance", cost: 6, remaining: 2 }, ctx)).toBe(
      "That would cost 6 tacos, but you have 2 tacos left to give today. Mention fewer people or use fewer tacos; your allowance resets at midnight.",
    );
  });

  test("S83: the receiver's DM names the giver and quotes the escaped message", () => {
    const n = notificationMessage({ type: "gift_received", to: m("bob"), giftId: "g1" as never, giver: m("ana"), amount: 2, channelId: "C1", text: "a <b> & c" }, ctx);
    expect(n.text).toBe("<@U0ANA00001> gave you :taco: 2 tacos in <#C1>.");
    expect(n.blocks[1]).toEqual({ type: "context", elements: [{ type: "mrkdwn", text: "> a &lt;b&gt; &amp; c" }] });
  });

  test("S86: the nudge counts unused allowance", () => {
    expect(notificationMessage({ type: "nudge", to: m("bob"), week: "2026-W48", unused: 7 }, ctx).text).toMatch(/^You still have 7 tacos to give this week\./);
  });
});

describe("shop and App Home", () => {
  test("S48: an affordable reward has a Redeem button with a confirm dialog", () => {
    const blocks = shopBlocks([reward()], 5, ctx);
    expect(blocks[1]).toMatchObject({ type: "actions", elements: [{ type: "button", action_id: "propi_redeem", value: "reward-mug", confirm: { title: { type: "plain_text" } } }] });
    expect(JSON.stringify(blocks[0])).toContain("A &lt;b&gt; mug");
  });

  test("S46 S50: unaffordable or out-of-stock rewards show why instead of a button", () => {
    expect(shopBlocks([reward()], 1, ctx)[1]).toEqual({ type: "context", elements: [{ type: "mrkdwn", text: "You need 2 tacos more" }] });
    expect(shopBlocks([reward({ stock: 0 })], 9, ctx)[1]).toEqual({ type: "context", elements: [{ type: "mrkdwn", text: "Out of stock" }] });
    expect(shopBlocks([reward({ status: "draft" })], 9, ctx)).toEqual([{ type: "section", text: { type: "mrkdwn", text: "The shop is empty for now." } }]);
  });

  test("S48: variants get one button each", () => {
    const blocks = shopBlocks([reward({ variants: [{ id: "s", name: "S", stock: 1 }, { id: "l", name: "L", stock: 0 }] })], 9, ctx);
    expect((blocks[1] as unknown as { elements: { value: string }[] }).elements.map((e) => e.value)).toEqual(["reward-mug|s"]);
  });

  test("S28 S81: the home shows balance and allowance; a hidden leaderboard is left out", () => {
    const view = homeView(
      { balances: { received: 4, given: 1, redeemable: 3 }, allowance: { day: "2026-11-25" as never, limit: 5, used: 1, remaining: 4 }, leaderboard: null, rewards: [], level: null },
      ctx,
    );
    expect(view.type).toBe("home");
    const json = JSON.stringify(view.blocks);
    expect(json).toContain("*You can spend*\\n:taco: 3");
    expect(json).toContain("*Left to give today*\\n4 of 5");
    expect(json).not.toContain("Leaderboard");
  });

  test("S80: the App Home shows this month's and all-time leaderboards with medals", () => {
    const row = (id: string, rank: number, score: number) => ({ memberId: m(id), rank, score }) as never;
    const view = homeView(
      {
        balances: { received: 4, given: 1, redeemable: 3 },
        allowance: { day: "2026-11-25" as never, limit: 5, used: 1, remaining: 4 },
        leaderboard: { month: [row("ana", 1, 12)], allTime: [row("ana", 1, 1111), row("bo", 2, 811)] },
        rewards: [],
        level: null,
      },
      ctx,
    );
    const json = JSON.stringify(view.blocks);
    expect(json).toContain("*This month*\\n:first_place_medal: <@U0ANA00001> · *12*");
    expect(json).toContain("*All time*\\n:first_place_medal: <@U0ANA00001> · *1,111*\\n:second_place_medal: a teammate · *811*");
  });

  test("S6: an approval request has Approve and Reject buttons bound to the redemption", () => {
    const msg = redemptionApprovalMessage({ redemptionId: "r-1", member: m("ana"), rewardTitle: "Mug", cost: 3 }, ctx);
    expect(msg.text).toBe("<@U0ANA00001> redeemed *Mug* for :taco: 3 tacos.");
    expect(msg.blocks[1]).toMatchObject({ type: "actions", elements: [{ action_id: "propi_redemption_approve", value: "r-1" }, { action_id: "propi_redemption_reject", value: "r-1" }] });
  });
});

test("Slack confirmation dialogs carry no type field, or views.publish answers invalid_arguments", () => {
  const blocks = shopBlocks([reward({ stock: 4 }), reward({ variants: [{ id: "s", name: "S", stock: 2 }] })], 9, ctx);
  const confirms: Record<string, unknown>[] = [];
  JSON.stringify(blocks, (k, v) => (k === "confirm" && typeof v === "object" && "title" in v ? (confirms.push(v), v) : v));
  expect(confirms.length).toBeGreaterThan(0);
  for (const c of confirms) expect(c).not.toHaveProperty("type");
});

describe("S2 batch redemption in Slack", () => {
  test("S2: an affordable reward with room for more units gets a quantity picker with the total per option", () => {
    const blocks = shopBlocks([reward({ stock: 4 })], 9, ctx);
    const actions = blocks[1] as unknown as { elements: Record<string, unknown>[] };
    expect(actions.elements[0]).toMatchObject({ type: "button", action_id: "propi_redeem", value: "reward-mug" });
    expect(actions.elements[1]).toMatchObject({
      type: "static_select",
      action_id: "propi_redeem_quantity",
      placeholder: { type: "plain_text", text: "Redeem more" },
      options: [
        { text: { type: "plain_text", text: "2 × Mug · 6 tacos" }, value: "reward-mug#2" },
        { text: { type: "plain_text", text: "3 × Mug · 9 tacos" }, value: "reward-mug#3" },
      ],
      confirm: { title: { type: "plain_text" } },
    });
  });

  test("S2: the picker caps at stock and at 10 units; variants get their own options", () => {
    const cap = shopBlocks([reward({ stock: null, cost: 1 as PosInt })], 50, ctx)[1] as unknown as { elements: { options?: { value: string }[] }[] };
    expect(cap.elements[1]?.options?.map((o) => o.value).at(-1)).toBe("reward-mug#10");
    const v = shopBlocks([reward({ variants: [{ id: "s", name: "S", stock: 2 }, { id: "l", name: "L", stock: 1 }] })], 9, ctx)[1] as unknown as { elements: { options?: { value: string; text: { text: string } }[] }[] };
    expect(v.elements.at(-1)?.options?.map((o) => [o.value, o.text.text])).toEqual([["reward-mug|s#2", "2 × Mug (S) · 6 tacos"]]);
  });

  test("S2: notices and approval requests show the quantity; one unit reads as before", () => {
    expect(redemptionMessage({ type: "redemption.created", cost: 9, quantity: 3, rewardTitle: "Mug" }, ctx).text).toBe("You redeemed *3 × Mug* for :taco: 9 tacos. We'll let you know when it's approved.");
    expect(redemptionMessage({ type: "redemption.created", cost: 3, quantity: 1, rewardTitle: "Mug" }, ctx).text).toBe("You redeemed *Mug* for :taco: 3 tacos. We'll let you know when it's approved.");
    expect(redemptionApprovalMessage({ redemptionId: "r-1", member: m("ana"), rewardTitle: "Mug", cost: 9, quantity: 3 }, ctx).text).toBe("<@U0ANA00001> redeemed *3 × Mug* for :taco: 9 tacos.");
  });
});

describe("flat-pricing S3 locked shop in Slack", () => {
  const home = { balances: { received: 4, given: 1, redeemable: 3 }, allowance: { day: "2026-11-25" as never, limit: 5, used: 1, remaining: 4 }, leaderboard: null, rewards: [], level: null };

  test("an admin of a workspace with no subscription sees the trial prompt in App Home", () => {
    const json = JSON.stringify(homeView({ ...home, upgradePrompt: true }, ctx).blocks);
    expect(json).toContain("Your workspace has no active subscription.");
    expect(json).toContain("<https://propi.example/admin/billing|Start your 2-month free trial>");
  });

  test("without the prompt field (or false) the App Home is unchanged", () => {
    expect(homeView({ ...home, upgradePrompt: false }, ctx)).toEqual(homeView(home, ctx));
    expect(JSON.stringify(homeView(home, ctx).blocks)).not.toContain("subscription");
  });

  test("a refused redemption explains that the shop needs a subscription", () => {
    expect(errorText({ code: "plan_limit" }, ctx)).toBe("The reward shop needs an active subscription. Ask an admin to start the 2-month free trial.");
  });
});

describe("i18n S1 S4d Slack texts in Spanish", () => {
  const es: RenderContext = { ...ctx, locale: "es", who: (x) => (x === "ana" ? "<@U0ANA00001>" : "alguien del equipo") };
  const homeData = { balances: { received: 1234, given: 1, redeemable: 3 }, allowance: { day: "2026-11-25" as never, limit: 5, used: 1, remaining: 4 }, leaderboard: null, rewards: [], level: null };

  test("the gift notifications read in Spanish with the workspace currency untouched", () => {
    expect(notificationMessage({ type: "gift_received", to: m("bob"), giftId: "g1" as never, giver: m("ana"), amount: 2, channelId: "C1", text: null }, es).text).toBe(
      "<@U0ANA00001> te dio :taco: 2 tacos en <#C1>.",
    );
    expect(notificationMessage({ type: "gift_confirmation", to: m("giver"), giftId: "g1" as never, totalCost: 1, remainingAllowance: 4 }, es).text).toBe(
      "Diste :taco: 1 taco. Hoy te quedan 4 tacos por dar.",
    );
  });

  test("error texts are translated", () => {
    expect(errorText({ code: "over_allowance", cost: 6, remaining: 2 }, es)).toBe(
      "Eso costaría 6 tacos, pero hoy te quedan 2 tacos por dar. Menciona a menos personas o usa menos tacos; tu cupo se renueva a medianoche.",
    );
    expect(errorText({ code: "illegal_transition", from: "approved" } as never, es)).toBe("Ese canje ya está aprobado.");
    expect(errorText({ code: "plan_limit" }, es)).toBe("La tienda necesita una suscripción activa. Pídele a un admin que empiece la prueba gratis de 2 meses.");
  });

  test("a redemption approval with a quantity, its buttons and the member's notice", () => {
    const approval = redemptionApprovalMessage({ redemptionId: "r-1", member: m("ana"), rewardTitle: "Mug", cost: 9, quantity: 3 }, es);
    expect(approval.text).toBe("<@U0ANA00001> canjeó *3 × Mug* por :taco: 9 tacos.");
    expect(approval.blocks[1]).toMatchObject({ elements: [{ text: { text: "Aprobar" } }, { text: { text: "Rechazar" } }] });
    expect(redemptionMessage({ type: "redemption.rejected", cost: 9, quantity: 3, rewardTitle: "Mug" }, es).text).toBe("Tu canje de *3 × Mug* fue rechazado. Te devolvimos 9 tacos a tu saldo.");
  });

  test("the Redeem more picker and the Redeem button", () => {
    const actions = shopBlocks([reward({ stock: 4 })], 9, es)[1] as unknown as { elements: Record<string, unknown>[] };
    expect(actions.elements[0]).toMatchObject({ text: { text: "Canjear" }, confirm: { title: { text: "¿Canjear?" }, deny: { text: "Cancelar" } } });
    expect(actions.elements[1]).toMatchObject({ placeholder: { text: "Canjear más" }, confirm: { title: { text: "¿Canjear varios?" } } });
    expect(shopBlocks([reward()], 1, es)[1]).toEqual({ type: "context", elements: [{ type: "mrkdwn", text: "Te faltan 2 tacos" }] });
  });

  test("the App Home is in Spanish (es-419 groups thousands with a comma too)", () => {
    const json = JSON.stringify(homeView({ ...homeData, upgradePrompt: true }, es).blocks);
    expect(json).toContain("*Recibidos*\\n:taco: 1,234");
    expect(json).toContain("*Te quedan por dar hoy*\\n4 de 5");
    expect(json).toContain("Tu espacio de trabajo no tiene una suscripción activa.");
    expect(json).toContain("<https://propi.example/admin/billing|Empieza tu prueba gratis de 2 meses>");
    expect(json).toContain(":shopping_bags: Tienda");
    expect(json).not.toMatch(/You can spend|Left to give|Received/);
    expect(JSON.stringify(homeView(homeData, ctx).blocks)).toContain("*Received*\\n:taco: 1,234");
  });
});
