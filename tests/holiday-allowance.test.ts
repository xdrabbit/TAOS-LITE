// getMonthlyUsage leaves the 12 Days out of the free allowance count
// (lib/holiday.ts, lib/supabase.ts). The Supabase client is faked so the
// test reads the exact query the browser sends.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls: Array<[string, unknown[]]> = [];

vi.mock("@supabase/supabase-js", () => {
  function builder(): Record<string, unknown> {
    const chain: Record<string, unknown> = {};
    for (const name of ["from", "select", "gte", "lt", "or", "eq", "maybeSingle"]) {
      chain[name] = (...args: unknown[]) => {
        calls.push([name, args]);
        return chain;
      };
    }
    chain.then = (resolve: (v: unknown) => void) => resolve({ count: 7, data: { seconds_used: 0 }, error: null });
    return chain;
  }
  return { createClient: () => ({ from: (...args: unknown[]) => (calls.push(["from", args]), builder()), auth: {} }) };
});

beforeEach(() => {
  calls.length = 0;
});
afterEach(() => vi.unstubAllEnvs());

describe("the free allowance count", () => {
  it("adds the window exclusion to the translations count", async () => {
    vi.stubEnv("NEXT_PUBLIC_TAOS_HOLIDAY", "");
    const { getMonthlyUsage } = await import("@/lib/supabase");
    const usage = await getMonthlyUsage();
    expect(usage.translations).toBe(7);
    expect(calls).toContainEqual(["from", ["taos_lite_translations"]]);
    expect(calls).toContainEqual([
      "or",
      ['created_at.lt."2026-12-24T07:00:00.000Z",created_at.gte."2027-01-06T07:00:00.000Z"']
    ]);
  });

  it("with the holiday switched off, counts every row like before", async () => {
    vi.stubEnv("NEXT_PUBLIC_TAOS_HOLIDAY", "off");
    const { getMonthlyUsage } = await import("@/lib/supabase");
    await getMonthlyUsage();
    expect(calls.some(([name]) => name === "or")).toBe(false);
    expect(calls.some(([name]) => name === "gte")).toBe(true);
  });
});
