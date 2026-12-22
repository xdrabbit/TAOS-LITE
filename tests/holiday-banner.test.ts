// The 12 Days banner on the home screen: the right spotlight on the right
// Taos day, hidden for the day when dismissed, nothing outside the window,
// and every link a screen everyone can open during the window.

import { existsSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPOTLIGHTS, spotlightFor } from "@/content/holiday/spotlights";
import { denverDay, HOLIDAY_END, HOLIDAY_START } from "@/lib/holiday";
import { bannerSpotlight, spotlightLang } from "@/lib/holidayBanner";

const at = (iso: string): Date => new Date(iso);

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_TAOS_HOLIDAY", "");
  vi.stubEnv("TAOS_HOLIDAY", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("the schedule", () => {
  it("has exactly one entry for every Taos day of the window, Dec 24 through Jan 5", () => {
    const days: string[] = [];
    for (let t = HOLIDAY_START.getTime() + 12 * 3600e3; t < HOLIDAY_END.getTime(); t += 24 * 3600e3) {
      days.push(denverDay(new Date(t)));
    }
    expect(days).toHaveLength(13);
    expect(SPOTLIGHTS.map((s) => s.day)).toEqual(days);
  });

  it("every entry has a title, a line and one or two links, in English and Spanish", () => {
    for (const s of SPOTLIGHTS) {
      for (const lang of ["en", "es"] as const) {
        expect(s.title[lang].trim(), s.day).not.toBe("");
        expect(s.line[lang].trim(), s.day).not.toBe("");
        for (const l of s.links) expect(l.label[lang].trim(), s.day).not.toBe("");
      }
      expect(s.links.length, s.day).toBeGreaterThanOrEqual(1);
      expect(s.links.length, s.day).toBeLessThanOrEqual(2);
    }
  });

  it("every link is a real screen that every signed-in account can open during the window", () => {
    // Founder-only screens (tests/nav-completeness.test.ts GATED) may not be
    // spotlighted — except Taokie, which the window itself opens to everyone.
    // /voz is public by its own flag; /dictate on the web is founders-only, so
    // Dictate is shown through /mac.
    const founderOnly = ["fast", "dictate", "call", "video", "demo", "review"];
    for (const s of SPOTLIGHTS) {
      for (const l of s.links) {
        const segment = l.href.split(/[?#]/)[0].replace(/^\//, "").split("/")[0];
        if (segment) expect(existsSync(`app/${segment}/page.tsx`), l.href).toBe(true);
        expect(founderOnly, l.href).not.toContain(segment);
      }
    }
  });

  it("every Spanish line is marked for Liz's review", () => {
    const src = readFileSync("content/holiday/spotlights.ts", "utf8");
    for (const line of src.split("\n").filter((l) => /\bes: "/.test(l))) {
      expect(line).toContain("pendiente de revisión por Liz");
    }
  });
});

describe("which spotlight shows", () => {
  it("Dec 24 is the welcome, Dec 25 is Day 1, Jan 5 is the last day — by TAOS's clock", () => {
    expect(bannerSpotlight({ now: at("2026-12-24T07:00:00Z") })?.day).toBe("2026-12-24");
    // 11 pm on Christmas Eve in Taos is already the 25th in UTC: still the 24th.
    expect(bannerSpotlight({ now: at("2026-12-25T06:00:00Z") })?.day).toBe("2026-12-24");
    expect(bannerSpotlight({ now: at("2026-12-25T07:00:00Z") })?.day).toBe("2026-12-25");
    expect(bannerSpotlight({ now: at("2027-01-06T06:59:00Z") })?.day).toBe("2027-01-05");
  });

  it("shows nothing outside the window, and nothing with the switch off", () => {
    expect(bannerSpotlight({ now: at("2026-12-24T06:59:59Z") })).toBeNull();
    expect(bannerSpotlight({ now: at("2027-01-06T07:00:00Z") })).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_TAOS_HOLIDAY", "off");
    expect(bannerSpotlight({ now: at("2026-12-27T12:00:00Z") })).toBeNull();
  });

  it("'Hide for today' hides it for that Taos day only", () => {
    const now = at("2026-12-27T18:00:00Z");
    expect(bannerSpotlight({ now, hiddenDay: "2026-12-27" })).toBeNull();
    expect(bannerSpotlight({ now, hiddenDay: "2026-12-26" })?.day).toBe("2026-12-27");
  });

  it("a founder can preview any day with ?holiday=; a customer cannot", () => {
    const before = at("2026-12-22T18:00:00Z");
    expect(bannerSpotlight({ now: before, founder: true, preview: "2027-01-01" })?.day).toBe("2027-01-01");
    expect(bannerSpotlight({ now: before, founder: false, preview: "2027-01-01" })).toBeNull();
    expect(bannerSpotlight({ now: before, founder: true, preview: "nonsense" })).toBeNull();
  });

  it("Spanish for a Spanish screen, English otherwise", () => {
    expect(spotlightLang("es")).toBe("es");
    expect(spotlightLang("en")).toBe("en");
    expect(spotlightLang("zh")).toBe("en");
    expect(spotlightFor("2026-12-25")?.links.map((l) => l.href)).toEqual(["/live", "/vision"]);
  });
});

describe("on the home screen", () => {
  it("TranslatorShell draws the banner for the screen's own language", () => {
    const src = readFileSync("components/TranslatorShell.tsx", "utf8");
    expect(src).toContain("<HolidayBanner copy={s} lang={mine} founder={founder} />");
  });

  it("the Paywall is told the BILLING tier, so a free account can still subscribe during the window", () => {
    const shell = readFileSync("components/TranslatorShell.tsx", "utf8");
    const tutor = readFileSync("components/TutorShell.tsx", "utf8");
    expect(shell).toContain("currentTier={billingTier(profile)}");
    expect(tutor).toContain("const tier = billingTier(profile);");
  });

  it("?subscribe=1 opens the plans (the emails' subscribe link)", () => {
    const src = readFileSync("components/TranslatorShell.tsx", "utf8");
    expect(src).toContain('url.searchParams.get("subscribe") !== "1"');
  });
});
