// The 12 Days of TAOS (Tom, 2026-12-22): every signed-in account gets the
// paid features free from Thu 2026-12-24 00:00 to the end of Tue 2027-01-05,
// in Taos time (America/Denver).
//
// ONE module holds the dates and the one question everything else asks,
// holidayActive(). It switches itself on and off from the dates — nobody has
// to remember to flip anything on the 24th or back on the 6th.
//
// Isomorphic on purpose: no node: imports, no browser globals. The home
// screen (getTier, the banner, the Taokie tile) asks it in the browser; the
// tutor meter, voz, Live save, the share sign-off and the Taokie routes ask
// it on the server. Both read the same clock rule, so the screen and the
// server agree to the minute.
//
// ── The kill switch ────────────────────────────────────────────────────────
//     NEXT_PUBLIC_TAOS_HOLIDAY=off   → off everywhere (browser AND server).
//     TAOS_HOLIDAY=off               → off on the server only.
// Set the NEXT_PUBLIC_ one: it is inlined into the browser bundle AND read by
// the server, so it is the only single switch that turns both halves off
// together (a redeploy is needed either way — every env change on Vercel is).
// "on" forces it on for a preview before the 24th, and is IGNORED in
// production: a forgotten "on" must not keep everything free in February.
// Anything else (unset, blank, a typo) is the automatic date rule.
//
// tests/holiday.test.ts pins the edges. vitest.config.ts sets
// NEXT_PUBLIC_TAOS_HOLIDAY=off for the whole suite, so no other test changes
// behaviour on the day CI happens to run inside the window; the holiday tests
// clear it themselves.

/** First instant of the window: 2026-12-24 00:00 in Taos (MST, UTC−7). */
export const HOLIDAY_START = new Date("2026-12-24T07:00:00.000Z");
/** First instant AFTER the window: 2027-01-06 00:00 in Taos. Exclusive. */
export const HOLIDAY_END = new Date("2027-01-06T07:00:00.000Z");
export const HOLIDAY_TIME_ZONE = "America/Denver";

export type HolidaySwitch = "auto" | "off" | "on";

function parseSwitch(raw: string | undefined): HolidaySwitch {
  const value = (raw ?? "").trim().toLowerCase();
  if (value === "off" || value === "0" || value === "false") return "off";
  if (value === "on" || value === "1" || value === "true") return "on";
  return "auto";
}

function inProduction(): boolean {
  // Literal expressions: Next inlines NEXT_PUBLIC_ ones into the browser
  // bundle only when written out like this.
  return process.env.VERCEL_ENV === "production" || process.env.NEXT_PUBLIC_VERCEL_ENV === "production";
}

/** What the env says. Off wins over on; "on" is dropped in production. */
export function holidaySwitch(
  env: { NEXT_PUBLIC_TAOS_HOLIDAY?: string; TAOS_HOLIDAY?: string } = {
    NEXT_PUBLIC_TAOS_HOLIDAY: process.env.NEXT_PUBLIC_TAOS_HOLIDAY,
    TAOS_HOLIDAY: process.env.TAOS_HOLIDAY
  },
  production: boolean = inProduction()
): HolidaySwitch {
  const both = [parseSwitch(env.NEXT_PUBLIC_TAOS_HOLIDAY), parseSwitch(env.TAOS_HOLIDAY)];
  if (both.includes("off")) return "off";
  if (both.includes("on") && !production) return "on";
  return "auto";
}

/** Is `now` inside the dates? The calendar alone, no switch. */
export function holidayInWindow(now: Date = new Date()): boolean {
  const t = now.getTime();
  return t >= HOLIDAY_START.getTime() && t < HOLIDAY_END.getTime();
}

/** THE question: are the paid features free for everyone right now? */
export function holidayActive(now: Date = new Date(), sw: HolidaySwitch = holidaySwitch()): boolean {
  if (sw === "off") return false;
  if (sw === "on") return true;
  return holidayInWindow(now);
}

/** The calendar day in Taos, YYYY-MM-DD. The banner and the emails key on it. */
export function denverDay(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: HOLIDAY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
}

// ── The monthly free allowance ─────────────────────────────────────────────
// A free account's 25 translations a month are counted from
// taos_lite_translations since the 1st (lib/supabase.ts getMonthlyUsage).
// Rows made INSIDE the window were a gift and must not be spent afterwards —
// otherwise a free user who translated 40 times during the 12 Days would
// find January's allowance already gone on January 6th (and, were the switch
// ever flipped off mid-window, December's too). So window rows never count.
//
// Unless the switch is OFF: then nobody got the gift (or it was withdrawn),
// and the window is counted like any other days — the conservative answer.

/** Does a translation made at `createdAt` count toward the free 25? */
export function countsTowardAllowance(createdAt: Date | string, sw: HolidaySwitch = holidaySwitch()): boolean {
  if (sw === "off") return true;
  const at = typeof createdAt === "string" ? new Date(createdAt) : createdAt;
  return !holidayInWindow(at);
}

/**
 * The PostgREST `or` filter that leaves window rows out of the count, or null
 * when nothing should be left out. Values are double-quoted because ISO
 * timestamps carry `:` and `.`, which the filter grammar reserves.
 */
export function allowanceExclusionFilter(sw: HolidaySwitch = holidaySwitch()): string | null {
  if (sw === "off") return null;
  return `created_at.lt."${HOLIDAY_START.toISOString()}",created_at.gte."${HOLIDAY_END.toISOString()}"`;
}
