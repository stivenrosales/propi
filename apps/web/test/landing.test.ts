// S3 (launch polish): the landing presents the hosted Propi as the main path, has a way into the app,
// and a Pricing section whose numbers come from the site constants.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { site, yearlySavingPercent } from "../src/content/site.ts";
import { landing } from "../src/i18n/landing.messages.ts";
import { SIGNIN_ERRORS, signin } from "../src/i18n/signin.messages.ts";

const read = (path: string) => readFileSync(fileURLToPath(new URL(`../src/${path}`, import.meta.url)), "utf8");

describe("landing", () => {
  test("site exposes the sign-in and app entry points and the plan facts", () => {
    expect(site.signInHref).toBe("/signin");
    expect(site.appHref).toBe("/app");
    expect(site.pricing.monthlyUsd).toBe(9);
    expect(site.pricing.yearlyUsd).toBe(79);
    expect(site.pricing.trialMonths).toBe(2);
    expect(site.pricing.billedBy).toBe("Polar");
  });

  test("the header links to sign in, the app and pricing", () => {
    const header = read("components/marketing/site-header.tsx");
    expect(header).toContain("site.signInHref");
    expect(header).toContain("site.appHref");
    expect(header).toContain("#pricing");
  });

  test("the hero says Propi is hosted and offers sign in", () => {
    const hero = read("components/marketing/hero.tsx");
    expect(hero).toContain("site.hostedDomain");
    expect(hero).toContain("site.signInHref");
    expect(hero).toContain("site.installHref");
  });

  test("the pricing section uses the site constants, offers Add to Slack and points to self-host", () => {
    const pricing = read("components/marketing/pricing.tsx");
    for (const ref of ["site.pricing", "monthlyUsd", "yearlyUsd", "trialMonths", "billedBy", "site.installHref", "#self-host"]) {
      expect(pricing, ref).toContain(ref);
    }
    for (const locale of ["en", "es"] as const) expect(landing.t(locale)("pricing.selfHostLink"), locale).toContain("AGPL-3.0");
    expect(pricing).toContain('id="pricing"');
  });

  test("the landing page renders pricing before the FAQ", () => {
    const page = read("app/(marketing)/page.tsx");
    expect(page.indexOf("<Pricing />")).toBeGreaterThan(-1);
    expect(page.indexOf("<Pricing />")).toBeLessThan(page.indexOf("<Faq />"));
  });

  test("the FAQ and why-propi take the plan facts from the site constants", () => {
    for (const file of ["components/marketing/faq.tsx", "components/marketing/why-propi.tsx"]) {
      const code = read(file);
      for (const fact of ["site.pricing.monthlyUsd", "site.pricing.yearlyUsd", "site.pricing.trialMonths"]) expect(code, `${file} ${fact}`).toContain(fact);
    }
  });

  test("the pricing facts match the FAQ and why-propi copy in English and Spanish", () => {
    const facts = { monthly: site.pricing.monthlyUsd, yearly: site.pricing.yearlyUsd, trial: site.pricing.trialMonths };
    const en = landing.t("en");
    expect(en("faq.cost.a", facts)).toContain("$9 a month or $79 a year for the whole workspace");
    expect(en("faq.cost.a", facts)).toContain("2-month free trial");
    expect(en("why.pricing.detail", facts)).toBe("$9 a month or $79 a year for your whole workspace, however many people join. Start with a 2-month free trial.");
    const es = landing.t("es");
    expect(es("faq.cost.a", facts)).toContain("US$9 al mes o US$79 al año por todo el espacio de trabajo");
    expect(es("faq.cost.a", facts)).toContain("2 meses de prueba gratis");
    expect(es("why.pricing.detail", facts)).toContain("sin importar cuántas personas se sumen");
  });

  test("flat-pricing S1: the yearly plan shows its saving against twelve monthly payments", () => {
    expect(yearlySavingPercent()).toBe(26);
    expect(read("components/marketing/pricing.tsx")).toContain("yearlySavingPercent()");
    expect(landing.t("en")("pricing.yearly.summary", { save: 26 })).toBe("Save 26% compared with paying monthly.");
  });
});

describe("i18n S1 landing and sign-in in Spanish", () => {
  test("the hero, pricing and sign-in speak Spanish, with the same plan numbers", () => {
    const es = landing.t("es");
    expect([es("hero.title.1"), es("hero.title.2"), es("hero.title.3")].join(" ")).toBe("Da las gracias. Haz que cuente.");
    expect(es("hero.free", { trial: site.pricing.trialMonths })).toBe("2 meses de prueba gratis");
    expect(es("pricing.title", { trial: site.pricing.trialMonths })).toBe("Un solo precio. Pruébalo gratis 2 meses.");
    expect(es("pricing.point.billing", { billedBy: site.pricing.billedBy })).toBe("Facturado a través de Polar, cancela cuando quieras");
    expect(landing.t("en")("hero.title.1")).toBe("Say thanks.");
    expect(signin.t("es")("title")).toBe("Hola de nuevo");
    expect(signin.t("es")("meta.title")).toBe("Iniciar sesión");
  });

  test("every landing component and the sign-in page translate with the request's locale", () => {
    for (const file of [
      "components/marketing/hero.tsx",
      "components/marketing/how-it-works.tsx",
      "components/marketing/features.tsx",
      "components/marketing/why-propi.tsx",
      "components/marketing/pricing.tsx",
      "components/marketing/self-host.tsx",
      "components/marketing/faq.tsx",
      "components/marketing/site-header.tsx",
      "components/marketing/site-footer.tsx",
      "app/signin/page.tsx",
    ]) {
      expect(read(file), file).toMatch(/getLocale\(\)/);
    }
  });

  test("every sign-in error code has a message in both languages", () => {
    const code = read("app/signin/page.tsx");
    expect(code).not.toContain("const ERRORS");
    for (const code of [...SIGNIN_ERRORS, "unknown"] as const) {
      expect(signin.es[`error.${code}`], code).toBeTruthy();
      expect(signin.es[`error.${code}`], code).not.toBe(signin.en[`error.${code}`]);
    }
  });
});
