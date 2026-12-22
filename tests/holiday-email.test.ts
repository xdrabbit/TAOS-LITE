// The Three Ghosts of TAOS — the 12 Days emails (lib/email/holiday.ts), pinned:
//
//   1. WHO          every account, minus the shared account; TAOS_HOLIDAY_EMAIL
//                   off (default) | test (founders) | all.
//   2. SKIPPED      unsubscribed or bounced rows are never mailed.
//   3. PREFS ROW    a missing row is created opted_in:false so the unsubscribe
//                   link works; an existing row's opt-in is never flipped.
//   4. ONCE         ledger + idempotency key; a re-run sends nothing new.
//   5. THE ROUTE    CRON_SECRET or 404; the Taos date picks the email; other
//                   days do nothing; ?dry=1 counts and touches nothing.
//   6. THE EMAILS   bilingual, the one-click unsubscribe, no addresses in logs,
//                   the Scrooge offer only where Tom put it.

import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOLIDAY_EMAILS, SCROOGE, SUBSCRIBE_PATH } from "@/content/holiday/emails";
import { SHARED_ACCOUNT_EMAIL } from "@/lib/email/config";
import {
  holidayAudienceAllows,
  holidayEmailAudience,
  holidayEmailDue,
  runHolidayEmail,
  type ClaimResult,
  type HolidayEmailKind,
  type HolidayPrefs,
  type HolidayStore,
  type HolidayUser
} from "@/lib/email/holiday";
import { renderHolidayEmail } from "@/lib/email/holidayRender";
import type { EmailProvider, OutgoingEmail, SendResult } from "@/lib/email/provider";
import { verifyUnsubscribe } from "@/lib/email/token";
import { CUSTOMER, ENV as DAILY_ENV, LIZ, TOM } from "./helpers/dailyEmailFakes";

const ORIGIN = "https://taoslite.com";
const SHARED = { id: "44444444-4444-4444-8444-444444444444", email: SHARED_ACCOUNT_EMAIL };
const UNSUB = { id: "55555555-5555-4555-8555-555555555555", email: "gone@example.test" };
const BOUNCED = { id: "66666666-6666-4666-8666-666666666666", email: "bounce@example.test" };
const NO_ADDRESS = { id: "77777777-7777-4777-8777-777777777777", email: null };
const ENV = { ...DAILY_ENV, TAOS_HOLIDAY_EMAIL: "all" };

interface PrefsRecord extends HolidayPrefs {
  opted_in: boolean;
}

function fakeStore(users: HolidayUser[], prefs: PrefsRecord[] = [], ledger = true) {
  const rows = new Map(prefs.map((p) => [p.user_id, { ...p }]));
  const sent = new Set<string>();
  const store: HolidayStore & { rows: Map<string, PrefsRecord>; sent: Set<string>; writes: number } = {
    rows,
    sent,
    writes: 0,
    async listUsers() {
      return users;
    },
    async readPrefs(ids) {
      return new Map(ids.filter((id) => rows.has(id)).map((id) => [id, { ...rows.get(id)! }]));
    },
    async createPrefs(ids) {
      store.writes += 1;
      for (const id of ids) {
        // ON CONFLICT DO NOTHING
        if (!rows.has(id)) rows.set(id, { user_id: id, opted_in: false, unsubscribed_at: null, bounced: false, unsubscribe_token: `tok-${id.slice(0, 4)}` });
      }
      return true;
    },
    async alreadySent(ids, kind) {
      if (!ledger) return "no_ledger";
      return new Set(ids.filter((id) => sent.has(`${kind}:${id}`)));
    },
    async claim(userId, kind): Promise<ClaimResult> {
      store.writes += 1;
      if (!ledger) return "no_ledger";
      const key = `${kind}:${userId}`;
      if (sent.has(key)) return "taken";
      sent.add(key);
      return "claimed";
    },
    async release(userId, kind) {
      sent.delete(`${kind}:${userId}`);
    },
    async recordSent() {}
  };
  return store;
}

function fakeProvider(fail: (e: OutgoingEmail) => SendResult | null = () => null) {
  const sentMail: OutgoingEmail[] = [];
  const keys = new Set<string>();
  const provider: EmailProvider & { sentMail: OutgoingEmail[] } = {
    name: "fake",
    sentMail,
    async send(email) {
      const failure = fail(email);
      if (failure) return failure;
      if (keys.has(email.idempotencyKey)) return { ok: false, status: 409, retryable: false };
      keys.add(email.idempotencyKey);
      sentMail.push(email);
      return { ok: true, id: `msg-${sentMail.length}` };
    }
  };
  return provider;
}

const pref = (u: { id: string }, over: Partial<PrefsRecord> = {}): PrefsRecord => ({
  user_id: u.id,
  opted_in: true,
  unsubscribed_at: null,
  bounced: false,
  unsubscribe_token: `tok-${u.id.slice(0, 4)}`,
  ...over
});

const EVERYONE: HolidayUser[] = [TOM, LIZ, CUSTOMER, SHARED, UNSUB, BOUNCED, NO_ADDRESS];
const PREFS = [pref(TOM), pref(UNSUB, { opted_in: false, unsubscribed_at: "2026-12-01T00:00:00Z" }), pref(BOUNCED, { opted_in: false, bounced: true })];

async function run(
  kind: HolidayEmailKind,
  store: ReturnType<typeof fakeStore>,
  provider = fakeProvider(),
  over: Partial<Parameters<typeof runHolidayEmail>[0]> = {}
) {
  const lines: string[] = [];
  const result = await runHolidayEmail({
    kind,
    origin: ORIGIN,
    env: ENV,
    store,
    provider,
    sw: "auto",
    pauseMs: 0,
    log: (l) => lines.push(l),
    ...over
  });
  return { result, lines, provider };
}

describe("1. who", () => {
  it("TAOS_HOLIDAY_EMAIL is off unless it says exactly test or all", () => {
    expect(holidayEmailAudience(undefined)).toBe("off");
    expect(holidayEmailAudience("")).toBe("off");
    expect(holidayEmailAudience("founders")).toBe("off");
    expect(holidayEmailAudience("yes")).toBe("off");
    expect(holidayEmailAudience(" TEST ")).toBe("test");
    expect(holidayEmailAudience("all")).toBe("all");
  });

  it("test = founders; all = everyone; the shared account never, under any setting", () => {
    expect(holidayAudienceAllows("test", TOM.email)).toBe(true);
    expect(holidayAudienceAllows("test", CUSTOMER.email)).toBe(false);
    expect(holidayAudienceAllows("all", CUSTOMER.email)).toBe(true);
    expect(holidayAudienceAllows("off", TOM.email)).toBe(false);
    for (const a of ["test", "all"] as const) expect(holidayAudienceAllows(a, SHARED_ACCOUNT_EMAIL)).toBe(false);
  });

  it("all: mails every account with an address, except the shared one", async () => {
    const { result, provider } = await run("present", fakeStore(EVERYONE, PREFS));
    expect(provider.sentMail.map((m) => m.to).sort()).toEqual([CUSTOMER.email, LIZ.email, TOM.email].sort());
    expect(result.sent).toBe(3);
    expect(result.skipped.audience).toBe(2); // shared + no address
  });

  it("test: founders only", async () => {
    const { provider } = await run("past", fakeStore(EVERYONE, PREFS), fakeProvider(), { env: { ...ENV, TAOS_HOLIDAY_EMAIL: "test" } });
    expect(provider.sentMail.map((m) => m.to).sort()).toEqual([LIZ.email, TOM.email].sort());
  });

  it("off: sends nothing and touches nothing", async () => {
    const store = fakeStore(EVERYONE, PREFS);
    const { result, provider } = await run("past", store, fakeProvider(), { env: { ...ENV, TAOS_HOLIDAY_EMAIL: "" } });
    expect(result.state).toBe("off");
    expect(provider.sentMail).toHaveLength(0);
    expect(store.writes).toBe(0);
  });

  it("the holiday's kill switch stops the emails too — they would announce a gift that is off", async () => {
    const { result, provider } = await run("present", fakeStore(EVERYONE, PREFS), fakeProvider(), { sw: "off" });
    expect(result.state).toBe("holiday_off");
    expect(provider.sentMail).toHaveLength(0);
  });

  it("is inert without the email env vars, like the daily email", async () => {
    const { result, lines } = await run("past", fakeStore(EVERYONE, PREFS), fakeProvider(), { env: { TAOS_HOLIDAY_EMAIL: "all" } });
    expect(result.state).toBe("inert");
    expect(lines.join("\n")).toContain("missing=RESEND_API_KEY");
  });
});

describe("2. unsubscribed and bounced are skipped", () => {
  it("never mails a row with unsubscribed_at, or bounced", async () => {
    const { result, provider } = await run("past", fakeStore(EVERYONE, PREFS));
    const to = provider.sentMail.map((m) => m.to);
    expect(to).not.toContain(UNSUB.email);
    expect(to).not.toContain(BOUNCED.email);
    expect(result.skipped.unsubscribed).toBe(1);
    expect(result.skipped.bounced).toBe(1);
  });
});

describe("3. the prefs row", () => {
  it("creates a missing row with opted_in:false, and never flips an existing one", async () => {
    const store = fakeStore(EVERYONE, PREFS);
    const { result } = await run("past", store);
    expect(store.rows.get(LIZ.id)?.opted_in).toBe(false);
    expect(store.rows.get(CUSTOMER.id)?.opted_in).toBe(false);
    expect(store.rows.get(TOM.id)?.opted_in).toBe(true); // he opted in to the daily email; still is
    expect(store.rows.get(UNSUB.id)?.unsubscribed_at).toBe("2026-12-01T00:00:00Z");
    expect(store.rows.has(SHARED.id)).toBe(false); // never mailed, so never given a row
    expect(result.prefsCreated).toBe(2);
  });

  it("the unsubscribe link in each email is signed over that person's own row token", async () => {
    const store = fakeStore(EVERYONE, PREFS);
    const { provider } = await run("past", store);
    const liz = provider.sentMail.find((m) => m.to === LIZ.email)!;
    const url = new URL(liz.headers["List-Unsubscribe"].slice(1, -1));
    expect(url.origin + url.pathname).toBe(`${ORIGIN}/api/email/unsubscribe`);
    expect(url.searchParams.get("u")).toBe(LIZ.id);
    expect(verifyUnsubscribe(LIZ.id, store.rows.get(LIZ.id)!.unsubscribe_token, ENV.TAOS_EMAIL_LINK_SECRET, url.searchParams.get("s"))).toBe(true);
    expect(liz.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(liz.html).toContain(url.searchParams.get("s")!);
  });
});

describe("4. once", () => {
  it("uses the idempotency key taos-holiday-<kind>-<uid>", async () => {
    const { provider } = await run("future", fakeStore(EVERYONE, PREFS));
    expect(provider.sentMail.find((m) => m.to === TOM.email)?.idempotencyKey).toBe(`taos-holiday-future-${TOM.id}`);
  });

  it("a second run of the same email sends nothing new (ledger)", async () => {
    const store = fakeStore(EVERYONE, PREFS);
    const provider = fakeProvider();
    await run("present", store, provider);
    const again = await run("present", store, provider);
    expect(provider.sentMail).toHaveLength(3);
    expect(again.result.sent).toBe(0);
    expect(again.result.skipped.already).toBe(3);
  });

  it("without the ledger table, the provider's idempotency key still stops the double", async () => {
    const store = fakeStore(EVERYONE, PREFS, false);
    const provider = fakeProvider();
    await run("present", store, provider);
    const again = await run("present", store, provider);
    expect(provider.sentMail).toHaveLength(3);
    expect(again.result.ledger).toBe(false);
    expect(again.result.skipped.already).toBe(3);
  });

  it("a different email is a different send", async () => {
    const store = fakeStore(EVERYONE, PREFS);
    const provider = fakeProvider();
    await run("past", store, provider);
    await run("present", store, provider);
    expect(provider.sentMail).toHaveLength(6);
  });

  it("a failed send lets go of the claim, so the next pass tries again", async () => {
    const store = fakeStore(EVERYONE, PREFS);
    let failing = true;
    const provider = fakeProvider((e) => (failing && e.to === LIZ.email ? { ok: false, status: 500, retryable: true } : null));
    const first = await run("past", store, provider);
    expect(first.result.failed).toBe(1);
    failing = false;
    const second = await run("past", store, provider);
    expect(second.result.sent).toBe(1);
    expect(provider.sentMail.filter((m) => m.to === LIZ.email)).toHaveLength(1);
  });

  it("stops starting sends when its time budget runs out, and says there is more", async () => {
    let t = 0;
    const { result } = await run("past", fakeStore(EVERYONE, PREFS), fakeProvider(), { budgetMs: 10, clock: () => (t += 6) });
    expect(result.sent).toBeLessThan(3);
    expect(result.more).toBe(true);
  });
});

describe("5. dry run and the route", () => {
  it("dry: counts only — no rows created, no claims, nothing sent", async () => {
    const store = fakeStore(EVERYONE, PREFS);
    const provider = fakeProvider();
    const { result } = await run("past", store, provider, { dry: true });
    expect(provider.sentMail).toHaveLength(0);
    expect(store.writes).toBe(0);
    expect(result).toMatchObject({ dry: true, users: 7, eligible: 5, wouldSend: 3, prefsToCreate: 2 });
    expect(result.skipped).toMatchObject({ audience: 2, unsubscribed: 1, bounced: 1 });
  });

  it("dry works before the knob is on, counting as if it were all", async () => {
    const { result } = await run("past", fakeStore(EVERYONE, PREFS), fakeProvider(), { dry: true, env: { TAOS_HOLIDAY_EMAIL: "" } });
    expect(result.state).toBe("ran");
    expect(result.audience).toBe("off");
    expect(result.wouldSend).toBe(3);
  });

  it("the Taos date picks the email; every other day is nothing", () => {
    expect(holidayEmailDue(new Date("2026-12-24T16:00:00Z"))).toBe("past");
    expect(holidayEmailDue(new Date("2026-12-25T16:00:00Z"))).toBe("present");
    expect(holidayEmailDue(new Date("2026-12-26T16:00:00Z"))).toBe("future");
    expect(holidayEmailDue(new Date("2027-01-05T16:00:00Z"))).toBe("last");
    expect(holidayEmailDue(new Date("2026-12-27T16:00:00Z"))).toBeNull();
    expect(holidayEmailDue(new Date("2026-12-24T06:00:00Z"))).toBeNull(); // still the 23rd in Taos
    expect(holidayEmailDue(new Date("2027-12-24T16:00:00Z"))).toBeNull(); // next year's cron
  });

  describe("GET /api/email/holiday", () => {
    beforeEach(() => {
      vi.resetModules();
      vi.stubEnv("CRON_SECRET", "cron-secret");
    });
    afterEach(() => {
      vi.unstubAllEnvs();
      vi.useRealTimers();
      vi.doUnmock("@/lib/email/holiday");
    });

    async function route(runner = vi.fn(async (o: { kind: string; dry?: boolean }) => ({ state: "ran", kind: o.kind, dry: !!o.dry }))) {
      vi.doMock("@/lib/email/holiday", async (orig) => ({ ...(await orig<typeof import("@/lib/email/holiday")>()), runHolidayEmail: runner }));
      const mod = await import("@/app/api/email/holiday/route");
      return { GET: mod.GET, runner };
    }
    const req = (q = "", auth: string | null = "Bearer cron-secret") =>
      new Request(`https://taos-lite-abc.vercel.app/api/email/holiday${q}`, { headers: auth ? { authorization: auth } : {} }) as never;

    it("404 without the cron secret, or with no secret configured", async () => {
      const { GET, runner } = await route();
      expect((await GET(req("", null))).status).toBe(404);
      expect((await GET(req("", "Bearer wrong"))).status).toBe(404);
      vi.stubEnv("CRON_SECRET", "");
      expect((await GET(req("", ""))).status).toBe(404);
      expect(runner).not.toHaveBeenCalled();
    });

    it("on a day nothing is due it answers not_due and runs nothing", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-28T16:00:00Z"));
      const { GET, runner } = await route();
      const res = await GET(req());
      expect(await res.json()).toEqual({ state: "not_due" });
      expect(runner).not.toHaveBeenCalled();
    });

    it("on a send day it runs that day's email, with links on taoslite.com — never the cron's host", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-26T16:00:00Z"));
      const { GET, runner } = await route();
      await GET(req());
      expect(runner).toHaveBeenCalledWith(expect.objectContaining({ kind: "future", dry: false, origin: "https://taoslite.com" }));
    });

    it("?dry=1 is passed through; ?kind= is honoured for a dry run", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-22T16:00:00Z"));
      const { GET, runner } = await route();
      await GET(req("?dry=1&kind=last"));
      expect(runner).toHaveBeenCalledWith(expect.objectContaining({ kind: "last", dry: true }));
    });

    it("?kind= sends early only in test mode (founders); with `all` it is ignored", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-22T16:00:00Z"));
      vi.stubEnv("TAOS_HOLIDAY_EMAIL", "all");
      let r = await route();
      expect(await (await r.GET(req("?kind=past"))).json()).toEqual({ state: "not_due" });
      vi.resetModules();
      vi.stubEnv("TAOS_HOLIDAY_EMAIL", "test");
      r = await route();
      await r.GET(req("?kind=past"));
      expect(r.runner).toHaveBeenCalledWith(expect.objectContaining({ kind: "past", dry: false }));
    });

    it("vercel.json fires it on the four send days, ~9 am in Taos, with a catch-up pass", () => {
      const { crons } = JSON.parse(readFileSync("vercel.json", "utf8")) as { crons: Array<{ path: string; schedule: string }> };
      const mine = crons.filter((c) => c.path === "/api/email/holiday").map((c) => c.schedule);
      expect(mine).toEqual(["0 16,18 24,25,26 12 *", "0 16,18 5 1 *"]);
    });
  });
});

describe("6. the emails", () => {
  const render = (kind: HolidayEmailKind) =>
    renderHolidayEmail({ kind, origin: ORIGIN, unsubscribeUrl: `${ORIGIN}/api/email/unsubscribe?u=x&s=y`, footerAddress: "1 Test Plaza" });

  it("each is English then Spanish, with both subjects and the footer address", () => {
    for (const kind of ["past", "present", "future", "last"] as const) {
      const e = render(kind);
      const c = HOLIDAY_EMAILS[kind];
      expect(e.subject).toBe(`${c.en.subject} · ${c.es.subject}`);
      expect(e.text.indexOf(c.en.paragraphs[0])).toBeLessThan(e.text.indexOf(c.es.paragraphs[0]));
      expect(e.text).toContain("1 Test Plaza");
      expect(e.html).toContain(`${ORIGIN}/api/email/unsubscribe?u=x&amp;s=y`);
    }
  });

  it("the Scrooge offer is in Past and Present, with a subscribe link — not in Future or the last day", () => {
    for (const kind of ["past", "present"] as const) {
      const e = render(kind);
      expect(e.text).toContain(SCROOGE.en.body);
      expect(e.text).toContain(SCROOGE.es.body);
      expect(e.text).toContain(`${ORIGIN}${SUBSCRIBE_PATH}`);
    }
    for (const kind of ["future", "last"] as const) expect(render(kind).text).not.toContain(SCROOGE.en.title);
    // The wrap-up only thanks; it promises no gift card (the five may be taken).
    expect(render("last").text).toContain("Thanks to everyone who subscribed during the 12 Days");
    expect(render("last").text).not.toMatch(/gift card/i);
    expect(SCROOGE.en.body).toContain("gift card");
  });

  it("Present carries Day 1's spotlight; Future says coming soon, gives no date, and links the Mac app", () => {
    expect(render("present").text).toContain("Day 1 · Live and Photo translate");
    const future = render("future").text;
    expect(future).toContain("Coming soon");
    expect(future).toContain(`${ORIGIN}/mac`);
    // Tom's teaser (2026-12-22): a year, no date, no how.
    expect(future).toContain("Coming in 2027: TAOS answers your phone, in your language and theirs.");
    // The yearly plan is not live yet: no email may mention it in this PR.
    for (const kind of ["past", "present", "future", "last"] as const) expect(render(kind).text).not.toMatch(/year(ly)? plan|\/yr|per year|al año/i);
    // No launch date for the native apps: the two "leak" paragraphs name no
    // month and no year (the free-through-January-5 line is about the gift).
    for (const p of HOLIDAY_EMAILS.future.en.paragraphs.slice(1, 3)) {
      expect(p).not.toMatch(/\b(January|February|March|April|May|June|2027)\b/);
    }
  });

  it("logs carry no address and no subject", async () => {
    const { lines } = await run("past", fakeStore(EVERYONE, PREFS));
    const all = lines.join("\n");
    for (const u of [TOM, LIZ, CUSTOMER]) expect(all).not.toContain(u.email);
    expect(all).not.toContain(HOLIDAY_EMAILS.past.en.subject);
    expect(all).toContain(`user=${TOM.id}`);
  });

  it("every Spanish string in the copy is marked for Liz in the file header", () => {
    expect(readFileSync("content/holiday/emails.ts", "utf8")).toContain("EVERY SPANISH STRING: pendiente de revisión por Liz");
  });
});
