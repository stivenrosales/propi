// flat-pricing S3 S6: billing is on only when the Polar token, webhook secret and both products are set.
import { describe, expect, test } from "vitest";
import { polarBillingEnabled } from "../src/polar.ts";

describe("flat-pricing billing switch", () => {
  const env = { POLAR_ACCESS_TOKEN: "t", POLAR_WEBHOOK_SECRET: "s", POLAR_MONTHLY_PRODUCT_ID: "m", POLAR_YEARLY_PRODUCT_ID: "y" };

  test("all four POLAR_* vars turn billing on", () => {
    expect(polarBillingEnabled(env)).toBe(true);
  });

  test("any missing or blank var leaves billing off (self-host)", () => {
    expect(polarBillingEnabled({})).toBe(false);
    for (const k of Object.keys(env)) expect(polarBillingEnabled({ ...env, [k]: " " })).toBe(false);
    expect(polarBillingEnabled({ POLAR_ACCESS_TOKEN: "t", POLAR_WEBHOOK_SECRET: "s", POLAR_PRO_PRODUCT_ID: "p" })).toBe(false);
  });
});
