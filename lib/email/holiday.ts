// The Three Ghosts of TAOS — the 12 Days announcement emails (Tom,
// 2026-12-22). Four emails, to every account holder, once each:
//
//   past     2026-12-24   the year: Tom and Liz, two languages, what it became
//   present  2026-12-25   the gift: everything free through Jan 5, Day 1
//   future   2026-12-26   the leak: native apps coming; the Mac app is here
//   last     2027-01-05   last day of the gift, and how to subscribe
//
// Called by GET /api/email/holiday (Vercel Cron, CRON_SECRET). The route works
// out WHICH email is due from the Taos date (holidayEmailDue), so the cron
// firing on any other day sends nothing.
//
// This is the one BROADCAST TAOS has — the daily email (lib/email/daily.ts) is
// opt-in. It reuses that email's pieces: Resend (provider.ts), the readiness
// check and the shared-account exclusion (config.ts), the signed unsubscribe
// link (token.ts) and the one-click headers.
//
// ── Who gets it ────────────────────────────────────────────────────────────
// Every auth user (paged from supabaseAdmin.auth.admin.listUsers), minus the
// shared-passcode account, narrowed by TAOS_HOLIDAY_EMAIL:
//     off  (default, and anything unrecognised) → nobody
//     test                                      → founders only
//     all                                       → everyone
// Separate from TAOS_DAILY_EMAIL on purpose: widening one must not widen the
// other.
//
// ── Unsubscribe ────────────────────────────────────────────────────────────
// The link is signed over the person's daily_email_prefs.unsubscribe_token,
// so everyone needs a row. A missing row is created with opted_in = false
// (ON CONFLICT DO NOTHING) — an existing row, and its opt-in, is never
// touched. Anyone whose row has unsubscribed_at set, or bounced = true, is
// skipped. One unsubscribe means no more email from TAOS at all — the daily
// reminder included. That is the honest reading of an unsubscribe link.
//
// ── Never twice ────────────────────────────────────────────────────────────
// 1. Resend idempotency key `taos-holiday-<kind>-<uid>` (24 h).
// 2. holiday_email_sends (supabase/migrations/20261222_holiday_email_sends.sql),
//    claimed BEFORE the send, released on a failed one. OPTIONAL: with the
//    table missing the run says `ledger=0` and leans on (1), which is enough
//    for a cron that fires on one day.
//
// ── Logs ───────────────────────────────────────────────────────────────────
// Fields only: a uuid, an outcome, counts. Never an address or a subject.

import type { HolidayEmailKind } from "@/content/holiday/emails";
import { HOLIDAY_EMAILS } from "@/content/holiday/emails";
import { denverDay, holidaySwitch, type HolidaySwitch } from "@/lib/holiday";
import { hasServiceRoleKey, supabaseAdmin } from "@/lib/supabaseAdmin";
import { audienceAllows, emailSettings, missingEmailEnv } from "./config";
import { renderHolidayEmail } from "./holidayRender";
import { resendProvider, type EmailProvider } from "./provider";
import { PREFS_TABLE } from "./store";
import { unsubscribeUrl } from "./token";

export type { HolidayEmailKind };
export const HOLIDAY_EMAIL_KINDS: HolidayEmailKind[] = ["past", "present", "future", "last"];
export const LOG = "[taos-holiday-email]";
export const LEDGER_TABLE = "holiday_email_sends";

/** Most accounts one run will look at. Past this the log says `more=1`. */
export const USER_LIMIT = 20000;
/** Resend's default ceiling is a couple of requests a second: stay under it. */
export const DEFAULT_PAUSE_MS = 600;
/** Stop starting sends after this long; the next cron pass picks up the rest. */
export const DEFAULT_BUDGET_MS = 270_000;

export function isHolidayEmailKind(value: unknown): value is HolidayEmailKind {
  return typeof value === "string" && (HOLIDAY_EMAIL_KINDS as string[]).includes(value);
}

/** Which email is due on this Taos day, or null (the cron then does nothing). */
export function holidayEmailDue(now: Date = new Date()): HolidayEmailKind | null {
  const today = denverDay(now);
  return HOLIDAY_EMAIL_KINDS.find((k) => HOLIDAY_EMAILS[k].day === today) ?? null;
}

export type HolidayEmailAudience = "off" | "test" | "all";

/** TAOS_HOLIDAY_EMAIL. Off unless it says exactly `test` or `all`. */
export function holidayEmailAudience(raw: string | undefined = process.env.TAOS_HOLIDAY_EMAIL): HolidayEmailAudience {
  const value = (raw ?? "").trim().toLowerCase();
  if (value === "test" || value === "all") return value;
  return "off";
}

/** May this address get the holiday email under this audience? */
export function holidayAudienceAllows(audience: HolidayEmailAudience, email: string | null | undefined): boolean {
  if (audience === "off") return false;
  // audienceAllows (config.ts) carries the shared-account rule.
  return audienceAllows(audience === "test" ? "founders" : "all", email);
}

// ── The store ──────────────────────────────────────────────────────────────

export interface HolidayUser {
  id: string;
  email: string | null;
}

export interface HolidayPrefs {
  user_id: string;
  unsubscribed_at: string | null;
  bounced: boolean;
  unsubscribe_token: string;
}

export type ClaimResult = "claimed" | "taken" | "no_ledger";

export interface HolidayStore {
  /** Every account, paged. Null email = no address on the account. */
  listUsers(limit: number): Promise<HolidayUser[] | "unavailable">;
  readPrefs(ids: string[]): Promise<Map<string, HolidayPrefs> | "unavailable">;
  /** Insert `opted_in: false` rows for these ids; existing rows untouched. */
  createPrefs(ids: string[]): Promise<boolean>;
  /** Who already has this email, per the ledger — for the dry run's counts. */
  alreadySent(ids: string[], kind: HolidayEmailKind): Promise<Set<string> | "no_ledger">;
  claim(userId: string, kind: HolidayEmailKind): Promise<ClaimResult>;
  release(userId: string, kind: HolidayEmailKind): Promise<void>;
  recordSent(userId: string, kind: HolidayEmailKind, messageId: string | null): Promise<void>;
}

const CHUNK = 200;
function chunks<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += CHUNK) out.push(items.slice(i, i + CHUNK));
  return out;
}

export const supabaseHolidayStore: HolidayStore = {
  async listUsers(limit) {
    if (!hasServiceRoleKey) return "unavailable";
    const users: HolidayUser[] = [];
    try {
      for (let page = 1; users.length < limit; page += 1) {
        const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) return "unavailable";
        const batch = data?.users ?? [];
        users.push(...batch.map((u) => ({ id: u.id, email: u.email ?? null })));
        if (batch.length < 1000) break;
      }
    } catch {
      return "unavailable";
    }
    return users.slice(0, limit);
  },

  async readPrefs(ids) {
    if (!hasServiceRoleKey) return "unavailable";
    const found = new Map<string, HolidayPrefs>();
    try {
      for (const part of chunks(ids)) {
        const { data, error } = await supabaseAdmin
          .from(PREFS_TABLE)
          .select("user_id, unsubscribed_at, bounced, unsubscribe_token")
          .in("user_id", part);
        if (error) return "unavailable";
        for (const row of (data ?? []) as HolidayPrefs[]) found.set(row.user_id, row);
      }
    } catch {
      return "unavailable";
    }
    return found;
  },

  async createPrefs(ids) {
    try {
      for (const part of chunks(ids)) {
        const { error } = await supabaseAdmin
          .from(PREFS_TABLE)
          // ignoreDuplicates = ON CONFLICT DO NOTHING: an existing row, and
          // whatever its owner chose, is never rewritten.
          .upsert(part.map((user_id) => ({ user_id, opted_in: false })), { onConflict: "user_id", ignoreDuplicates: true });
        if (error) return false;
      }
      return true;
    } catch {
      return false;
    }
  },

  async alreadySent(ids, kind) {
    const sent = new Set<string>();
    try {
      for (const part of chunks(ids)) {
        const { data, error } = await supabaseAdmin.from(LEDGER_TABLE).select("user_id").eq("kind", kind).in("user_id", part);
        if (error) return "no_ledger";
        for (const row of (data ?? []) as Array<{ user_id: string }>) sent.add(row.user_id);
      }
    } catch {
      return "no_ledger";
    }
    return sent;
  },

  async claim(userId, kind) {
    try {
      const { error } = await supabaseAdmin.from(LEDGER_TABLE).insert({ user_id: userId, kind });
      if (!error) return "claimed";
      // 23505 = unique violation: this person already has this email.
      return error.code === "23505" ? "taken" : "no_ledger";
    } catch {
      return "no_ledger";
    }
  },

  async release(userId, kind) {
    try {
      await supabaseAdmin.from(LEDGER_TABLE).delete().eq("user_id", userId).eq("kind", kind);
    } catch {
      /* the claim stands: one email fewer, never one more */
    }
  },

  async recordSent(userId, kind, messageId) {
    if (!messageId) return;
    try {
      await supabaseAdmin.from(LEDGER_TABLE).update({ message_id: messageId }).eq("user_id", userId).eq("kind", kind);
    } catch {
      /* bookkeeping only */
    }
  }
};

// ── One run ────────────────────────────────────────────────────────────────

export interface HolidayRunOptions {
  kind: HolidayEmailKind;
  /** Counts only: no prefs rows created, no ledger rows, nothing sent. */
  dry?: boolean;
  origin: string;
  env?: Record<string, string | undefined>;
  store?: HolidayStore;
  provider?: EmailProvider;
  /** The holiday's kill switch. Off = these emails would lie, so none go. */
  sw?: HolidaySwitch;
  pauseMs?: number;
  budgetMs?: number;
  clock?: () => number;
  sleep?: (ms: number) => Promise<void>;
  log?: (line: string) => void;
}

export interface HolidayRunResult {
  state: "off" | "holiday_off" | "inert" | "no_users" | "no_table" | "ran";
  kind: HolidayEmailKind;
  dry: boolean;
  audience: HolidayEmailAudience;
  users: number;
  eligible: number;
  /** Dry run: how many would be sent now. */
  wouldSend: number;
  sent: number;
  failed: number;
  prefsCreated: number;
  /** Dry run: rows a real run would create. */
  prefsToCreate: number;
  skipped: { audience: number; unsubscribed: number; bounced: number; noPrefs: number; already: number };
  ledger: boolean;
  /** True when the run stopped early (user limit or time budget). */
  more: boolean;
}

export async function runHolidayEmail(options: HolidayRunOptions): Promise<HolidayRunResult> {
  const env = options.env ?? process.env;
  const log = options.log ?? ((line: string) => console.log(line));
  const dry = options.dry === true;
  const kind = options.kind;
  const configured = holidayEmailAudience(env.TAOS_HOLIDAY_EMAIL);
  // A dry run answers "who would get it?" even before the knob is turned on:
  // with the knob off it counts as if it were `all`.
  const audience: HolidayEmailAudience = dry && configured === "off" ? "all" : configured;
  const result: HolidayRunResult = {
    state: "ran",
    kind,
    dry,
    audience: configured,
    users: 0,
    eligible: 0,
    wouldSend: 0,
    sent: 0,
    failed: 0,
    prefsCreated: 0,
    prefsToCreate: 0,
    skipped: { audience: 0, unsubscribed: 0, bounced: 0, noPrefs: 0, already: 0 },
    ledger: true,
    more: false
  };

  if (!dry && audience === "off") {
    log(`${LOG} run kind=${kind} state=off`);
    return { ...result, state: "off" };
  }
  if (!dry && (options.sw ?? holidaySwitch()) === "off") {
    log(`${LOG} run kind=${kind} state=holiday_off`);
    return { ...result, state: "holiday_off" };
  }
  const settings = emailSettings(env);
  if (!dry && !settings) {
    log(`${LOG} run kind=${kind} state=inert missing=${missingEmailEnv(env).join(",")}`);
    return { ...result, state: "inert" };
  }

  const store = options.store ?? supabaseHolidayStore;
  const users = await store.listUsers(USER_LIMIT + 1);
  if (users === "unavailable") {
    log(`${LOG} run kind=${kind} state=no_users`);
    return { ...result, state: "no_users" };
  }
  result.more = users.length > USER_LIMIT;
  const all = users.slice(0, USER_LIMIT);
  result.users = all.length;

  const eligible = all.filter((u) => holidayAudienceAllows(audience, u.email));
  result.skipped.audience = all.length - eligible.length;
  result.eligible = eligible.length;

  let prefs = await store.readPrefs(eligible.map((u) => u.id));
  if (prefs === "unavailable") {
    log(`${LOG} run kind=${kind} state=no_table`);
    return { ...result, state: "no_table" };
  }
  const missing = eligible.filter((u) => !(prefs as Map<string, HolidayPrefs>).has(u.id)).map((u) => u.id);
  if (dry) {
    result.prefsToCreate = missing.length;
  } else if (missing.length) {
    const before = prefs.size;
    if (await store.createPrefs(missing)) {
      const reread = await store.readPrefs(eligible.map((u) => u.id));
      if (reread !== "unavailable") prefs = reread;
    }
    result.prefsCreated = Math.max(0, prefs.size - before);
  }

  const sendable: Array<{ user: HolidayUser; row: HolidayPrefs | null }> = [];
  for (const user of eligible) {
    const row = prefs.get(user.id) ?? null;
    if (!row && !dry) {
      result.skipped.noPrefs += 1;
      log(`${LOG} send user=${user.id} kind=${kind} outcome=skipped_no_prefs`);
      continue;
    }
    if (row?.bounced) {
      result.skipped.bounced += 1;
      continue;
    }
    if (row?.unsubscribed_at) {
      result.skipped.unsubscribed += 1;
      continue;
    }
    sendable.push({ user, row });
  }

  if (dry) {
    const sent = await store.alreadySent(sendable.map((s) => s.user.id), kind);
    result.ledger = sent !== "no_ledger";
    const already = sent === "no_ledger" ? 0 : sendable.filter((s) => sent.has(s.user.id)).length;
    result.skipped.already = already;
    result.wouldSend = sendable.length - already;
    log(summary(result));
    return result;
  }

  const provider = options.provider ?? resendProvider(settings!.apiKey);
  const clock = options.clock ?? (() => Date.now());
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const pauseMs = options.pauseMs ?? DEFAULT_PAUSE_MS;
  const deadline = clock() + (options.budgetMs ?? DEFAULT_BUDGET_MS);
  let first = true;

  for (const { user, row } of sendable) {
    if (clock() >= deadline) {
      result.more = true;
      break;
    }
    const claim = await store.claim(user.id, kind);
    if (claim === "taken") {
      result.skipped.already += 1;
      continue;
    }
    if (claim === "no_ledger") result.ledger = false;

    if (!first && pauseMs > 0) await sleep(pauseMs);
    first = false;

    const unsubscribe = unsubscribeUrl(options.origin, user.id, row!.unsubscribe_token, settings!.linkSecret);
    const email = renderHolidayEmail({ kind, origin: options.origin, unsubscribeUrl: unsubscribe, footerAddress: settings!.footerAddress });
    const sent = await provider.send({
      from: settings!.from,
      to: user.email!,
      subject: email.subject,
      html: email.html,
      text: email.text,
      headers: {
        "List-Unsubscribe": `<${unsubscribe}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"
      },
      tags: { uid: user.id, kind: `holiday_${kind}` },
      idempotencyKey: `taos-holiday-${kind}-${user.id}`
    });

    if (!sent.ok && sent.status === 409) {
      result.skipped.already += 1;
      log(`${LOG} send user=${user.id} kind=${kind} outcome=already_sent`);
      continue;
    }
    if (!sent.ok) {
      result.failed += 1;
      if (claim === "claimed") await store.release(user.id, kind);
      log(`${LOG} send user=${user.id} kind=${kind} outcome=failed status=${sent.status} retryable=${sent.retryable ? 1 : 0}`);
      continue;
    }
    if (claim === "claimed") await store.recordSent(user.id, kind, sent.id);
    result.sent += 1;
    log(`${LOG} send user=${user.id} kind=${kind} outcome=sent`);
  }

  log(summary(result));
  return result;
}

function summary(r: HolidayRunResult): string {
  return (
    `${LOG} run kind=${r.kind} state=${r.state} dry=${r.dry ? 1 : 0} audience=${r.audience} users=${r.users}` +
    ` eligible=${r.eligible} would_send=${r.wouldSend} sent=${r.sent} failed=${r.failed}` +
    ` prefs_created=${r.prefsCreated} prefs_to_create=${r.prefsToCreate}` +
    ` skip_audience=${r.skipped.audience} skip_unsub=${r.skipped.unsubscribed} skip_bounced=${r.skipped.bounced}` +
    ` skip_no_prefs=${r.skipped.noPrefs} skip_already=${r.skipped.already} ledger=${r.ledger ? 1 : 0} more=${r.more ? 1 : 0}`
  );
}
