// /call access a founder grants to one client account, and revokes. SERVER ONLY.
//
// Tom, 2026-12-01: Liz needs to talk to a potential client who has no
// FaceTime. The guest signs up for a free TAOS account like anyone else, a
// founder grants that account /call from inside the app, and revokes it when
// the conversation is over. No anonymous guest links.
//
// ── Where this sits ────────────────────────────────────────────────────────
// callVisibleTo(email) in lib/release.ts is still THE question — public flag,
// founder, env allowlist — and it is synchronous because the nav and the page
// gate ask it in the browser. A grant lives in the database, so it is a
// second, async question that only the SERVER can ask, and every /api/call/*
// gate asks it only after the first one said no:
//
//     if (!callVisibleTo(email) && !(await callGrantAllows(email, "realtime")))
//       return notFound();
//
// Founders and allowlisted pairs therefore never touch the database on the
// way into a call, and are unaffected if the table is missing or Supabase is
// slow.
//
// ── What a grant is NOT ────────────────────────────────────────────────────
// It is not founder-ness. Nothing outside app/api/call/* reads it: no /fast,
// no /video, no /dictate, no metering bypass. A granted client is a free
// account everywhere else in the app.
//
// ── Fails closed ───────────────────────────────────────────────────────────
// Table missing, no service-role key, a query error, a row whose expiry will
// not parse: all "no grant".
//
// ── Logs ───────────────────────────────────────────────────────────────────
// House rule: no email addresses in logs. Every line here names the GRANT ID
// (a random uuid) and, for a grant or a revoke, the founder's opaque user id.
//
//     vercel logs taos-lite --no-branch | grep taos-call-grant

import { callAllowlist } from "@/lib/release";
import { supabaseGrantStore, type GrantRow, type GrantStore } from "./grantStore";

export const GRANT_TAG = "[taos-call-grant]";

/** The durations the founder panel offers, in hours. 24 is the default. */
export const GRANT_HOURS = [2, 24, 168] as const;
export type GrantHours = (typeof GRANT_HOURS)[number];
export const DEFAULT_GRANT_HOURS: GrantHours = 24;
export const GRANT_LABEL_MAX = 80;

export function isGrantHours(value: unknown): value is GrantHours {
  return typeof value === "number" && (GRANT_HOURS as readonly number[]).includes(value);
}

/**
 * One address, trimmed and lowercased — or null.
 *
 * Borrows the env allowlist's parser on purpose, so the two ways into /call
 * agree on what an address is: `*`, `all`, a bare domain and two addresses
 * pasted together are all refused rather than interpreted.
 */
export function normalizeGrantEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length > 320) return null;
  const parsed = callAllowlist(trimmed);
  return parsed.size === 1 && parsed.has(trimmed) ? trimmed : null;
}

/** Live right now: not revoked, and an expiry that parses and is still ahead. */
export function isGrantActive(row: GrantRow, now: number): boolean {
  if (row.revoked_at) return false;
  const expires = Date.parse(row.expires_at);
  return Number.isFinite(expires) && expires > now;
}

export interface GrantDeps {
  store?: GrantStore;
  now?: number;
}

/** The live grant for this address, or null. */
export async function activeCallGrant(
  email: string | null | undefined,
  deps: GrantDeps = {}
): Promise<GrantRow | null> {
  const normalized = normalizeGrantEmail(email);
  if (!normalized) return null;
  const store = deps.store ?? supabaseGrantStore;
  const now = deps.now ?? Date.now();
  const rows = await store.unrevokedFor(normalized);
  // The store filters on the address too; checked again here because this
  // line is the fence and a store is something a test (or a bug) can swap.
  return rows.find((row) => row.email === normalized && isGrantActive(row, now)) ?? null;
}

/** Which gate asked — written on the `use` line, and nothing else. */
export type GrantRoute = "access" | "realtime" | "ice" | "relay-status" | "usage" | "lag";

/**
 * The routes that write a `use` line. Minting an interpreter and minting
 * relay credentials are the two moments a grant is actually SPENT; the page
 * gate re-asks /access every few seconds and /lag posts in batches, and a
 * line for each of those would bury the ones worth reading.
 */
const LOGGED_USES: ReadonlySet<GrantRoute> = new Set(["realtime", "ice"]);

/**
 * May this address into /call on a founder's grant?
 *
 * The second half of every /api/call/* gate — see the top of the file.
 */
export async function callGrantAllows(
  email: string | null | undefined,
  route: GrantRoute,
  deps: GrantDeps = {}
): Promise<boolean> {
  const grant = await activeCallGrant(email, deps);
  if (!grant) return false;
  if (LOGGED_USES.has(route)) {
    console.info(`${GRANT_TAG} use grant=${grant.id} route=${route}`);
  }
  return true;
}

/** What the founder panel is sent. The address goes back only to a founder. */
export interface GrantView {
  id: string;
  email: string;
  label: string | null;
  createdAt: string;
  expiresAt: string;
}

function view(row: GrantRow): GrantView {
  return {
    id: row.id,
    email: row.email,
    label: row.label,
    createdAt: row.created_at,
    expiresAt: row.expires_at
  };
}

/** Live grants, soonest to expire last. Null when the table is not there. */
export async function listActiveGrants(deps: GrantDeps = {}): Promise<GrantView[] | null> {
  const store = deps.store ?? supabaseGrantStore;
  const now = deps.now ?? Date.now();
  const rows = await store.listUnrevoked();
  if (rows === null) return null;
  return rows.filter((row) => isGrantActive(row, now)).map(view);
}

export interface CreateGrantInput {
  email: unknown;
  label?: unknown;
  hours?: unknown;
  /** The founder's auth user id. */
  grantedBy: string;
}

export type CreateGrantResult =
  | { ok: true; grant: GrantView; hasAccount: boolean | null }
  | { ok: false; reason: "bad_email" | "unavailable" };

/**
 * Grant /call to one address.
 *
 * A second grant to the same address REPLACES the first (the old rows are
 * stamped revoked) rather than stacking, so the panel shows one line per
 * person and Revoke means what it says.
 */
export async function createGrant(
  input: CreateGrantInput,
  deps: GrantDeps = {}
): Promise<CreateGrantResult> {
  const email = normalizeGrantEmail(input.email);
  if (!email) return { ok: false, reason: "bad_email" };
  const store = deps.store ?? supabaseGrantStore;
  const now = deps.now ?? Date.now();
  const hours = isGrantHours(input.hours) ? input.hours : DEFAULT_GRANT_HOURS;
  const label =
    typeof input.label === "string" && input.label.trim()
      ? input.label.trim().slice(0, GRANT_LABEL_MAX)
      : null;

  await store.revokeAllFor(email, new Date(now).toISOString());
  const row = await store.create({
    email,
    grantedBy: input.grantedBy,
    label,
    expiresAt: new Date(now + hours * 3_600_000).toISOString()
  });
  if (!row) return { ok: false, reason: "unavailable" };

  console.info(`${GRANT_TAG} grant grant=${row.id} hours=${hours} by=${input.grantedBy}`);
  return { ok: true, grant: view(row), hasAccount: await store.accountExists(email) };
}

/** Revoke one grant. False when there was no unrevoked row with that id. */
export async function revokeGrant(
  id: unknown,
  revokedBy: string,
  deps: GrantDeps = {}
): Promise<boolean> {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return false;
  const store = deps.store ?? supabaseGrantStore;
  const now = deps.now ?? Date.now();
  const row = await store.revoke(id, new Date(now).toISOString());
  if (!row) return false;
  console.info(`${GRANT_TAG} revoke grant=${row.id} by=${revokedBy}`);
  return true;
}
