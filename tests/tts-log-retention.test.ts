import { describe, expect, it, vi, beforeEach } from "vitest";

const calls: { lt?: [string, string]; count?: unknown } = {};
let result: { error: { code?: string } | null; count: number | null } = { error: null, count: 0 };
vi.mock("@/lib/supabaseAdmin", () => ({
  hasServiceRoleKey: true,
  supabaseAdmin: {
    from: () => ({
      delete: (opts: unknown) => {
        calls.count = opts;
        return { lt: async (col: string, v: string) => ((calls.lt = [col, v]), result) };
      }
    })
  }
}));

import { sweepTtsLog, ttsLogCutoff, ttsLogRetentionDays } from "@/lib/tts/retention";
import { GET } from "@/app/api/retention/sweep/route";

describe("read-aloud log retention", () => {
  beforeEach(() => {
    delete process.env.TAOS_TTS_LOG_RETENTION_DAYS;
    result = { error: null, count: 0 };
  });

  it("keeps 90 days by default, clamps the knob to 1–365", () => {
    expect(ttsLogRetentionDays(undefined)).toBe(90);
    expect(ttsLogRetentionDays("abc")).toBe(90);
    expect(ttsLogRetentionDays("0")).toBe(90);
    expect(ttsLogRetentionDays("30")).toBe(30);
    expect(ttsLogRetentionDays("9999")).toBe(365);
  });

  it("cuts off exactly N days back", () => {
    const now = Date.UTC(2026, 11, 4);
    expect(ttsLogCutoff(now, 90).toISOString()).toBe("2026-09-05T00:00:00.000Z");
  });

  it("deletes only rows older than the cutoff and reports the count", async () => {
    result = { error: null, count: 7 };
    const r = await sweepTtsLog(Date.UTC(2026, 11, 4));
    expect(calls.lt).toEqual(["ts", "2026-09-05T00:00:00.000Z"]);
    expect(calls.count).toEqual({ count: "exact" });
    expect(r).toMatchObject({ days: 90, rowsDeleted: 7, error: null });
  });

  it("reports a database error instead of claiming success", async () => {
    result = { error: { code: "42501" }, count: null };
    expect((await sweepTtsLog()).error).toBe("delete_42501");
  });

  it("the cron route refuses without the secret, and when no secret is set", async () => {
    const req = (auth?: string) =>
      new Request("https://x/api/retention/sweep", { headers: auth ? { authorization: auth } : {} }) as never;
    delete process.env.CRON_SECRET;
    expect((await GET(req("Bearer anything"))).status).toBe(401);
    process.env.CRON_SECRET = "s3cret";
    expect((await GET(req())).status).toBe(401);
    expect((await GET(req("Bearer wrong"))).status).toBe(401);
    expect((await GET(req("Bearer s3cret"))).status).toBe(200);
    delete process.env.CRON_SECRET;
  });
});
