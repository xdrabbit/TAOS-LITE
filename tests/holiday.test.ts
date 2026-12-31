// The 12 Days of TAOS (Tom, 2026-12-22), pinned.
//
//   1. THE WINDOW    2026-12-24 00:00 → 2027-01-06 00:00 in Taos (America/
//                    Denver) = 07:00Z → 07:00Z, on and off by itself.
//   2. KILL SWITCH   NEXT_PUBLIC_TAOS_HOLIDAY=off (both halves) or
//                    TAOS_HOLIDAY=off (server); "on" never works in production.
//   3. FREE = PREMIUM  getTier (browser) and tierFromProfile (server) treat a
//                    free profile as Premium inside the window — never comp,
//                    never a missing profile, never the BILLING tier.
//   4. ALLOWANCE     translations made inside the window never count toward
//                    the free 25 afterwards.
//   5. TAOKIE        opens to every signed-in account inside the window even
//                    with TAOS_WALKIE_ENABLED unset; the sweep keeps running
//                    after it.
//
// vitest.config.ts runs the whole suite with NEXT_PUBLIC_TAOS_HOLIDAY=off so
// nothing else changes on the days CI runs inside the window. This file
// clears it to exercise the automatic rule, and injects every date.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  allowanceExclusionFilter,
  countsTowardAllowance,
  denverDay,
  HOLIDAY_END,
  HOLIDAY_START,
  holidayActive,
  holidayInWindow,
  holidaySwitch
} from "@/lib/holiday";
import { billingTier, getTier, isSubscriber, type Profile } from "@/lib/supabase";
import { tierFromProfile } from "@/lib/tutor/meter";
import { walkieGateState, walkieOpen, walkieSweepAllowed, walkieVisibleTo } from "@/lib/walkie/flag";

const at = (iso: string): Date => new Date(iso);
const BEFORE = at("2026-12-24T06:59:59.999Z"); // 23:59:59 on the 23rd in Taos
const FIRST = at("2026-12-24T07:00:00.000Z"); //  00:00 on the 24th in Taos
const INSIDE = at("2026-12-28T20:00:00.000Z");
const LAST = at("2027-01-06T06:59:59.999Z"); //   23:59:59 on Jan 5 in Taos
const AFTER = at("2027-01-06T07:00:00.000Z"); //  00:00 on Jan 6 in Taos

const FREE = { subscription_status: null, tier: null } as unknown as Profile;
const CANCELED = { subscription_status: "canceled", tier: "premium" } as unknown as Profile;
const BASIC = { subscription_status: "active", tier: "basic" } as unknown as Profile;
const COMP = { subscription_status: "comp", tier: null } as unknown as Profile;

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_TAOS_HOLIDAY", "");
  vi.stubEnv("TAOS_HOLIDAY", "");
  vi.stubEnv("VERCEL_ENV", "");
  vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("1. the window", () => {
  it("is Taos midnight to Taos midnight, Dec 24 through the end of Jan 5", () => {
    expect(HOLIDAY_START.toISOString()).toBe("2026-12-24T07:00:00.000Z");
    expect(HOLIDAY_END.toISOString()).toBe("2027-01-06T07:00:00.000Z");
    expect(denverDay(FIRST)).toBe("2026-12-24");
    expect(denverDay(BEFORE)).toBe("2026-12-23");
    expect(denverDay(LAST)).toBe("2027-01-05");
    expect(denverDay(AFTER)).toBe("2027-01-06");
  });

  it("switches on and off by itself at the edges", () => {
    expect(holidayActive(BEFORE)).toBe(false);
    expect(holidayActive(FIRST)).toBe(true);
    expect(holidayActive(INSIDE)).toBe(true);
    expect(holidayActive(LAST)).toBe(true);
    expect(holidayActive(AFTER)).toBe(false);
    expect(holidayActive(at("2026-12-22T12:00:00Z"))).toBe(false); // the day this was built
    expect(holidayActive(at("2027-12-25T12:00:00Z"))).toBe(false); // next Christmas
  });
});

describe("2. the kill switch", () => {
  it("off turns it off inside the window, from either variable", () => {
    vi.stubEnv("NEXT_PUBLIC_TAOS_HOLIDAY", "off");
    expect(holidayActive(INSIDE)).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_TAOS_HOLIDAY", "");
    vi.stubEnv("TAOS_HOLIDAY", " OFF ");
    expect(holidayActive(INSIDE)).toBe(false);
  });

  it("anything unrecognised is the date rule — a typo neither kills nor forces it", () => {
    vi.stubEnv("NEXT_PUBLIC_TAOS_HOLIDAY", "offf");
    expect(holidaySwitch()).toBe("auto");
    expect(holidayActive(INSIDE)).toBe(true);
    expect(holidayActive(AFTER)).toBe(false);
  });

  it("on forces it for a preview, and is ignored in production", () => {
    vi.stubEnv("NEXT_PUBLIC_TAOS_HOLIDAY", "on");
    expect(holidayActive(at("2026-12-22T12:00:00Z"))).toBe(true);
    vi.stubEnv("VERCEL_ENV", "production");
    expect(holidayActive(at("2026-12-22T12:00:00Z"))).toBe(false);
    expect(holidayActive(AFTER)).toBe(false);
    expect(holidayActive(INSIDE)).toBe(true); // production still gets the real window
  });

  it("off beats on", () => {
    expect(holidaySwitch({ NEXT_PUBLIC_TAOS_HOLIDAY: "on", TAOS_HOLIDAY: "off" }, false)).toBe("off");
  });
});

describe("3. free means Premium while it lasts — browser and server agree", () => {
  it("getTier: a free or canceled profile is Premium inside, free outside", () => {
    for (const p of [FREE, CANCELED]) {
      expect(getTier(p, BEFORE)).toBe("free");
      expect(getTier(p, FIRST)).toBe("premium");
      expect(getTier(p, LAST)).toBe("premium");
      expect(getTier(p, AFTER)).toBe("free");
    }
  });

  it("tierFromProfile mirrors it exactly", () => {
    for (const p of [FREE, CANCELED, BASIC, COMP, null]) {
      for (const when of [BEFORE, FIRST, INSIDE, LAST, AFTER]) {
        expect(tierFromProfile(p, when), `${JSON.stringify(p)} @ ${when.toISOString()}`).toBe(getTier(p, when));
      }
    }
  });

  it("paying and comped accounts keep their own tier; a missing profile is never a grant", () => {
    expect(getTier(BASIC, INSIDE)).toBe("basic");
    expect(getTier(COMP, INSIDE)).toBe("comp");
    expect(getTier(null, INSIDE)).toBe("free");
    expect(tierFromProfile(null, INSIDE)).toBe("free");
  });

  it("isSubscriber follows (the ten-minute turn, ElevenLabs, no allowance banner)", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(INSIDE);
      expect(isSubscriber(FREE)).toBe(true);
      vi.setSystemTime(AFTER);
      expect(isSubscriber(FREE)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("the BILLING tier never moves — the Paywall can still sell a plan, and never says Premium to a free account", () => {
    expect(billingTier(FREE)).toBe("free");
    expect(billingTier(CANCELED)).toBe("free");
    expect(billingTier(BASIC)).toBe("basic");
  });

  it("is off inside the window when the switch says off", () => {
    vi.stubEnv("NEXT_PUBLIC_TAOS_HOLIDAY", "off");
    expect(getTier(FREE, INSIDE)).toBe("free");
    expect(tierFromProfile(FREE, INSIDE)).toBe("free");
  });
});

describe("4. window translations never count toward the free 25", () => {
  it("counts by the row's own time, not by when the count is taken", () => {
    expect(countsTowardAllowance("2026-12-24T06:59:59.000Z")).toBe(true);
    expect(countsTowardAllowance("2026-12-24T07:00:00.000Z")).toBe(false);
    expect(countsTowardAllowance("2026-12-30T12:00:00.000Z")).toBe(false);
    expect(countsTowardAllowance("2027-01-06T06:59:59.000Z")).toBe(false);
    expect(countsTowardAllowance("2027-01-06T07:00:00.000Z")).toBe(true);
  });

  it("is one PostgREST `or` leaving the window out, with the timestamps quoted", () => {
    expect(allowanceExclusionFilter()).toBe(
      'created_at.lt."2026-12-24T07:00:00.000Z",created_at.gte."2027-01-06T07:00:00.000Z"'
    );
  });

  it("with the switch off nobody had the gift, so the window counts like any days", () => {
    vi.stubEnv("NEXT_PUBLIC_TAOS_HOLIDAY", "off");
    expect(countsTowardAllowance("2026-12-30T12:00:00.000Z")).toBe(true);
    expect(allowanceExclusionFilter()).toBeNull();
  });

  it("the window really is outside the calendar month boundaries it straddles", () => {
    // Dec 28–31 and Jan 1–5 are both inside; Dec 1–23 and Jan 6+ are not.
    expect(holidayInWindow(at("2026-12-31T23:00:00Z"))).toBe(true);
    expect(holidayInWindow(at("2027-01-01T00:30:00Z"))).toBe(true);
    expect(holidayInWindow(at("2026-12-10T12:00:00Z"))).toBe(false);
  });
});

describe("5. Taokie opens to everyone inside the window", () => {
  it("walkieOpen: the flag, or the window — no env change needed", () => {
    expect(walkieOpen(INSIDE, "")).toBe(true);
    expect(walkieOpen(BEFORE, "")).toBe(false);
    expect(walkieOpen(AFTER, "")).toBe(false);
    expect(walkieOpen(AFTER, "1")).toBe(true);
  });

  it("any signed-in account is admitted inside; founders only outside", () => {
    expect(walkieVisibleTo("someone@example.com", true, INSIDE)).toBe(true);
    expect(walkieVisibleTo("someone@example.com", true, AFTER)).toBe(false);
    expect(walkieVisibleTo("xdrabbit@gmail.com", true, AFTER)).toBe(true);
    expect(walkieVisibleTo(null, true, INSIDE)).toBe(false); // signed out is still signed out
    expect(walkieVisibleTo("someone@example.com", false, INSIDE)).toBe(false);
  });

  it("the screen's gate opens for a customer inside the window, still asks a stranger to sign in", () => {
    const base = { enabled: true, ready: true, signedIn: true, email: "someone@example.com" };
    expect(walkieGateState({ ...base, now: INSIDE })).toBe("open");
    expect(walkieGateState({ ...base, now: AFTER })).toBe("denied");
    expect(walkieGateState({ ...base, signedIn: false, email: null, now: INSIDE })).toBe("sign-in");
  });

  it("the kill switch closes it again", () => {
    vi.stubEnv("NEXT_PUBLIC_TAOS_HOLIDAY", "off");
    expect(walkieOpen(INSIDE, "")).toBe(false);
    expect(walkieVisibleTo("someone@example.com", true, INSIDE)).toBe(false);
  });

  it("the retention sweep keeps running after the window, so window messages still expire", () => {
    expect(walkieSweepAllowed(BEFORE, "")).toBe(false);
    expect(walkieSweepAllowed(FIRST, "")).toBe(true);
    expect(walkieSweepAllowed(at("2027-02-10T08:30:00Z"), "")).toBe(true);
  });
});
