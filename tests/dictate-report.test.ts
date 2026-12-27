import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { parseReport, REPORT_MAX_CHARS, REPORT_REASONS, REPORT_SCREENS, REPORTS_PER_DAY } from "@/lib/dictate/report";

const good = { screen: "speak", reason: "wrong", text: "  hello  " };

describe("parseReport", () => {
  it("keeps the three fields and trims the text", () => {
    expect(parseReport({ ...good, extra: 1 })).toEqual({ screen: "speak", reason: "wrong", text: "hello" });
  });
  it("refuses anything missing or unknown", () => {
    for (const bad of [null, "x", {}, { ...good, screen: "chat" }, { ...good, reason: "" }, { ...good, text: "  " }, { ...good, text: 5 }]) {
      expect(parseReport(bad)).toBeNull();
    }
  });
  it("cuts long text to what the table takes, without splitting an emoji", () => {
    const t = parseReport({ ...good, text: "😘".repeat(REPORT_MAX_CHARS + 5) })!.text;
    expect(Array.from(t).length).toBe(REPORT_MAX_CHARS);
    expect(t.endsWith("😘")).toBe(true);
  });
  it("matches the table's own checks", () => {
    const sql = readFileSync("supabase/migrations/20261226_dictate_reports.sql", "utf8");
    for (const v of [...REPORT_SCREENS, ...REPORT_REASONS]) expect(sql).toContain(`'${v}'`);
    expect(sql).toContain(`between 1 and ${REPORT_MAX_CHARS}`);
    expect(sql).toContain("on delete cascade");
    expect(sql).toContain("enable row level security");
  });
});

let user: { id: string; email: string } | null = null;
let count = 0;
let insertError: { code: string } | null = null;
const rows: unknown[] = [];
const mails: { to: string; text: string; html: string; subject: string }[] = [];
let mailOk = true;
vi.mock("@/lib/authServer", () => ({ getUserFromRequest: async () => user }));
vi.mock("@/lib/email/config", () => ({ emailSettings: () => ({ apiKey: "k", from: "TAOS <x@y.z>" }) }));
vi.mock("@/lib/email/provider", () => ({
  resendProvider: () => ({ send: async (m: never) => (mails.push(m), mailOk ? { ok: true, id: "m" } : { ok: false, status: 500 }) })
}));
vi.mock("@/lib/supabaseAdmin", () => ({
  hasServiceRoleKey: true,
  supabaseAdmin: {
    from: () => ({
      select: () => ({ eq: () => ({ gte: async () => ({ count, error: null }) }) }),
      insert: (row: unknown) => ({
        select: () => ({ single: async () => (insertError ? { data: null, error: insertError } : (rows.push(row), { data: { id: "r1" }, error: null })) })
      })
    })
  }
}));

describe("POST /api/dictate/report", () => {
  beforeEach(() => {
    user = { id: "u1", email: "someone@example.com" };
    count = 0; insertError = null; mailOk = true; rows.length = 0; mails.length = 0;
  });
  const call = async (body: unknown) => {
    const { POST } = await import("@/app/api/dictate/report/route");
    return POST(new Request("https://x/api/dictate/report", { method: "POST", body: JSON.stringify(body) }) as never);
  };

  it("saves the report for the signed-in person and tells support, without the words or the sender", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    expect((await call({ ...good, text: "secret words" })).status).toBe(200);
    expect(rows).toEqual([{ user_id: "u1", screen: "speak", reason: "wrong", body: "secret words" }]);
    expect(mails).toHaveLength(1);
    expect(JSON.stringify([mails, log.mock.calls])).not.toMatch(/secret words|someone@example\.com|"u1"/);
    log.mockRestore();
  });
  it("401 signed out, 400 malformed, and neither saves anything", async () => {
    expect((await call({ screen: "speak" })).status).toBe(400);
    user = null;
    expect((await call(good)).status).toBe(401);
    expect(rows).toEqual([]);
  });
  it("429 once the day's reports are used up", async () => {
    count = REPORTS_PER_DAY;
    expect((await call(good)).status).toBe(429);
    expect(rows).toEqual([]);
  });
  it("says so when it couldn't be saved, and doesn't email", async () => {
    insertError = { code: "42P01" };
    expect((await call(good)).status).toBe(502);
    expect(mails).toEqual([]);
  });
  it("still succeeds when only the email fails", async () => {
    mailOk = false;
    expect((await call(good)).status).toBe(200);
  });
});
