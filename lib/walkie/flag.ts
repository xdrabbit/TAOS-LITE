// Taokie — the push-to-talk translation walkie (Tom, 2026-11-01). The gate,
// the knobs, and the retention arithmetic, in one isomorphic module: no
// node: imports, no browser globals, so the page, the routes, the shell and
// the tests all read one definition.
//
// ── The gate ───────────────────────────────────────────────────────────────
// FOUNDERS ONLY, behind a SERVER-ONLY flag, on the TAOS_TABLETOP_AUTO_ENABLED
// / TAOS_DEMO_ENABLED pattern (lib/release.ts, lib/demo/server.ts): the page
// reads the flag on the server and hands the shell a boolean; every
// /api/walkie route reads it before anything else and answers 404 with it
// unset. Nothing about it ships in a bundle. Flipping it is a Vercel env edit
// + redeploy:
//
//     TAOS_WALKIE_ENABLED=1
//
// Founder-ness is asked on top, server-side, against a validated session —
// the nav tile and the page gate run in the browser and only HIDE the screen.

//
// ── The 12 Days of TAOS (2026-12-24 → 2027-01-05, lib/holiday.ts) ─────────
// Inside the window Taokie opens to EVERY signed-in account, by itself:
// walkieOpen() is the flag OR the holiday, so it works even on a deployment
// where TAOS_WALKIE_ENABLED is unset, and walkieVisibleTo() / the gate admit
// anyone signed in. The holiday's kill switch closes it again. Sign-in
// (guardSpend) is never skipped.

import { isFounder } from "@/lib/release";
import { HOLIDAY_START, holidayActive } from "@/lib/holiday";

export function walkieEnabled(raw: string | undefined = process.env.TAOS_WALKIE_ENABLED): boolean {
  const flag = (raw ?? "").trim().toLowerCase();
  return flag === "1" || flag === "true";
}

/** Is Taokie switched on at all right now: the flag, or the 12 Days. */
export function walkieOpen(now: Date = new Date(), raw: string | undefined = process.env.TAOS_WALKIE_ENABLED): boolean {
  return walkieEnabled(raw) || holidayActive(now);
}

/**
 * May the retention sweep run? Whenever Taokie is on — and, once the 12 Days
 * have begun, always: messages made during the window must still be deleted
 * on their 30-day promise after the window (and any flag) has closed. A sweep
 * only ever deletes what has expired, so running it with Taokie off is safe.
 */
export function walkieSweepAllowed(now: Date = new Date(), raw: string | undefined = process.env.TAOS_WALKIE_ENABLED): boolean {
  return walkieEnabled(raw) || now.getTime() >= HOLIDAY_START.getTime();
}

/** May this person reach Taokie at all? Both halves, always: on, and a founder (or the 12 Days). */
export function walkieVisibleTo(email: string | null | undefined, enabled: boolean, now: Date = new Date()): boolean {
  if (!enabled || !email) return false;
  return isFounder(email) || holidayActive(now);
}

/**
 * Does the home screen's launcher show the Taokie tile? A founder always;
 * everyone else only during the 12 Days. tests/nav-completeness.test.ts
 * strips the `walkieTile` block for the "customer with flags off" nav and
 * checks this function by date, so the holiday cannot leak the tile outside
 * its window.
 */
export function walkieTileVisible(founder: boolean, now: Date = new Date()): boolean {
  return founder || holidayActive(now);
}

// ── What the screen shows, in one pure function ────────────────────────────
// Same four answers as /demo's gate (lib/demo/gate.ts), for the same reason:
// a founder whose phone dropped its session must be one tap from the screen,
// not stranded on "not enabled".
export type WalkieGateState = "disabled" | "loading" | "sign-in" | "denied" | "open";

export function walkieGateState(input: {
  enabled: boolean;
  ready: boolean;
  email: string | null | undefined;
  signedIn: boolean;
  now?: Date;
}): WalkieGateState {
  if (!input.enabled) return "disabled";
  if (!input.ready) return "loading";
  if (!input.signedIn) return "sign-in";
  return walkieVisibleTo(input.email, true, input.now) ? "open" : "denied";
}

// ── The turn cap ───────────────────────────────────────────────────────────
// Hold the button longer than this and the turn sends itself. 30 seconds:
// a walkie turn is a sentence or two, and the whole bet is that it feels
// faster than a voice note. The home screen's five minutes would let a
// person deliver a speech into a channel the other phone has locked itself
// out of for the duration. Server-side knob, handed to the shell as a prop.
export const WALKIE_DEFAULT_MAX_TURN_MS = 30_000;
const WALKIE_MIN_CAP_MS = 5_000;
const WALKIE_MAX_CAP_MS = 300_000; // /api/walkie/turn's maxDuration, like /api/translate

export function walkieMaxTurnMs(
  raw: string | undefined = process.env.TAOS_WALKIE_MAX_TURN_MS
): number {
  const n = Number.parseInt((raw ?? "").trim(), 10);
  if (!Number.isFinite(n) || n <= 0) return WALKIE_DEFAULT_MAX_TURN_MS;
  return Math.min(WALKIE_MAX_CAP_MS, Math.max(WALKIE_MIN_CAP_MS, n));
}

// ── Retention ──────────────────────────────────────────────────────────────
// Audio and text are product data for 30 days (Tom, 2026-11-01), then gone.
// The number is stamped on every row as `expires_at` at insert time, so a
// later change to the knob never reaches back into what was already promised,
// and the sweep (lib/walkie/store.ts, /api/walkie/sweep) only ever asks
// "is expires_at in the past?".
export const WALKIE_DEFAULT_RETENTION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export function walkieRetentionDays(
  raw: string | undefined = process.env.TAOS_WALKIE_RETENTION_DAYS
): number {
  const n = Number.parseInt((raw ?? "").trim(), 10);
  if (!Number.isFinite(n) || n <= 0) return WALKIE_DEFAULT_RETENTION_DAYS;
  return Math.min(365, n);
}

/** When a message created at `createdAtMs` stops existing. */
export function walkieExpiresAt(createdAtMs: number, retentionDays: number): Date {
  return new Date(createdAtMs + retentionDays * DAY_MS);
}

/** Has this row's promise run out? Unparseable counts as expired. */
export function walkieExpired(expiresAt: string, nowMs: number): boolean {
  const at = Date.parse(expiresAt);
  return !Number.isFinite(at) || at <= nowMs;
}
