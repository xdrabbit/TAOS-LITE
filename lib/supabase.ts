import { createClient } from "@supabase/supabase-js";
import type { StudyLesson } from "@/lib/study/types";
import { allowanceExclusionFilter, holidayActive } from "@/lib/holiday";

// The publishable key is PUBLIC by design — it ships in the browser bundle of
// every Supabase app. Security comes from Row-Level Security on the table, not
// from hiding this key. The service_role key is the secret one and is NEVER
// used in the client.
// Dedicated TAOS-LITE Supabase project (isolated from other apps).
const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://duqkmuaceklnfgvoufrz.supabase.co";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "sb_publishable_LBhw7XTAhPWjNhbmjcf3uA_r_tbaALD";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Needed to complete the Google OAuth redirect (PKCE) back into the app.
    detectSessionInUrl: true,
    flowType: "pkce"
  }
});

const TABLE = "taos_lite_translations";

export interface HistoryRow {
  id: string;
  created_at: string;
  source_lang: string;
  target_lang: string;
  tone: string;
  original_text: string;
  translation_text: string;
  engine: string | null;
  /** Shared by every turn of one conversation on one phone; null before 2026-10-01. */
  session_id: string | null;
}

export interface NewTranslation {
  source_lang: string;
  target_lang: string;
  tone: string;
  original_text: string;
  translation_text: string;
  engine?: string | null;
  /** From lib/translate/session.ts — the conversation this turn belongs to. */
  session_id?: string | null;
}

// user_id is filled server-side by the column default auth.uid(); RLS guarantees
// the row can only belong to the signed-in user. session_id is the client's
// call — the server has no way to know when a conversation went quiet.
export async function saveTranslation(input: NewTranslation): Promise<void> {
  const { error } = await supabase.from(TABLE).insert(input);
  if (error) throw error;
}

export async function listHistory(limit = 200): Promise<HistoryRow[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as HistoryRow[];
}

export async function deleteHistoryItem(id: string): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) throw error;
}

export async function clearHistory(): Promise<void> {
  // RLS scopes this to the signed-in user's rows only. The neq sentinel matches
  // every real row (no row has the all-zero UUID).
  const { error } = await supabase
    .from(TABLE)
    .delete()
    .neq("id", "00000000-0000-0000-0000-000000000000");
  if (error) throw error;
}

export interface Profile {
  id: string;
  email: string | null;
  plan: string;
  subscription_status: string;
  stripe_customer_id: string | null;
  trial_ends_at: string;
  current_period_end: string | null;
  tier: string | null; // 'basic' | 'premium' | null (set by the Stripe webhook)
  /**
   * Persistent add-on tutor-minute pack balance, in seconds.
   *
   * PERSISTENT is the whole point: a pack is a one-time purchase, so it rolls
   * over month to month while the plan's minutes reset. Credited by the Stripe
   * webhook, spent only after the month's plan minutes are gone
   * (lib/tutor/meter.ts). Read here for display; the balance the tutor
   * actually enforces comes from GET /api/tutor/balance, which can also see
   * open reservations and the founder bypass.
   */
  pack_seconds: number | null;
  /** @deprecated 2026-08-28 — month-scoped predecessor of pack_seconds. */
  bonus_seconds: number | null;
  /** @deprecated 2026-08-28 — see bonus_seconds. */
  bonus_period: string | null;
}

// ── Study: lessons from your own conversations ───────────────────────────
// Read, annotated and deleted here under RLS (study_own_*); never inserted —
// generation costs money and happens in /api/study/lesson with the service
// role, after the study flag and the spend guard (lib/study/lessonStore.ts).
const STUDY_TABLE = "taos_lite_study_lessons";

export interface StudyLessonRow {
  id: string;
  lesson_key: string;
  session_id: string | null;
  source_ids: string[];
  selection: string;
  target_lang: string;
  explain_lang: string;
  model: string | null;
  lesson: StudyLesson;
  note: string;
  created_at: string;
  updated_at: string;
}

export async function listStudyLessons(limit = 200): Promise<StudyLessonRow[]> {
  const { data, error } = await supabase
    .from(STUDY_TABLE)
    .select("id, lesson_key, session_id, source_ids, selection, target_lang, explain_lang, model, lesson, note, created_at, updated_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as StudyLessonRow[];
}

/** Read the selected owned lesson before a tutor session starts. RLS still applies. */
export async function getStudyLesson(userId: string, key: string): Promise<StudyLessonRow | null> {
  const { data, error } = await supabase.from(STUDY_TABLE).select("*")
    .eq("user_id", userId).eq("lesson_key", key).maybeSingle();
  if (error) throw error;
  return data as StudyLessonRow | null;
}

export async function deleteStudyLesson(id: string): Promise<void> {
  const { error } = await supabase.from(STUDY_TABLE).delete().eq("id", id);
  if (error) throw error;
}

/** A learner's scored attempts on one Study lesson — written by SayIt via
 *  saveTutorAttempt with course "study", read back here for "best N". */
export interface StudyAttemptRow {
  target_phrase: string;
  pron_score: number | null;
}

export async function listStudyAttempts(lessonKey: string): Promise<StudyAttemptRow[]> {
  const { data, error } = await supabase
    .from("tutor_attempts")
    .select("target_phrase, pron_score")
    .eq("course", "study")
    .eq("lesson_id", lessonKey)
    .limit(1000);
  if (error) throw error;
  return (data ?? []) as StudyAttemptRow[];
}

export async function updateStudyLessonNote(id: string, note: string): Promise<void> {
  const { error } = await supabase
    .from(STUDY_TABLE)
    .update({ note: note.slice(0, 5000), updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function getProfile(): Promise<Profile | null> {
  // RLS returns only the signed-in user's own profile row.
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id, email, plan, subscription_status, stripe_customer_id, trial_ends_at, current_period_end, tier, pack_seconds, bonus_seconds, bonus_period"
    )
    .maybeSingle();
  if (error) return null;
  return (data as Profile | null) ?? null;
}

// ── Tiered plans with monthly-resetting quotas ───────────────────────────
// Free: a small monthly allowance. Basic/Premium: unlimited translation, more
// tutor minutes. Comp: unlimited everything. Quotas reset on the calendar month.
export type Tier = "free" | "basic" | "premium" | "comp";

export interface TierQuota {
  translations: number; // per month (Infinity = unlimited)
  tutorSeconds: number; // per month (Infinity = unlimited)
}

export const QUOTAS: Record<Tier, TierQuota> = {
  free: { translations: 25, tutorSeconds: 15 * 60 },
  basic: { translations: Infinity, tutorSeconds: 45 * 60 },
  premium: { translations: Infinity, tutorSeconds: 200 * 60 },
  comp: { translations: Infinity, tutorSeconds: Infinity }
};

export const TIER_LABEL: Record<Tier, string> = {
  free: "Free",
  basic: "Basic",
  premium: "Premium",
  comp: "Comp"
};

export interface MonthlyUsage {
  translations: number;
  tutorSeconds: number;
}

// What this person PAYS for — the Stripe-written fields and nothing else.
// Canceled/expired subscribers fall back to Free (they keep the free monthly
// allowance rather than being locked out). The Paywall and the pack buttons
// read this one: during the 12 Days a free account must still be able to
// subscribe, and must never be told "You're on Premium" or sent to a billing
// portal it has no customer for.
export function billingTier(p: Profile | null): Tier {
  if (!p) return "free";
  if (p.subscription_status === "comp") return "comp";
  if (p.subscription_status === "active") {
    return p.tier === "premium" ? "premium" : "basic";
  }
  return "free";
}

// A user's EFFECTIVE tier — what they may use right now. The same as
// billingTier, except during the 12 Days of TAOS (lib/holiday.ts), when a
// free account with a profile is treated as Premium: unlimited translation,
// the ten-minute home turn, the ElevenLabs default. Premium, not comp: the
// tutor stays metered (200 min), it is just the top paid plan's allowance.
// A missing profile stays free — a failed load is never a grant.
export function getTier(p: Profile | null, now: Date = new Date()): Tier {
  const paid = billingTier(p);
  if (paid === "free" && p && holidayActive(now)) return "premium";
  return paid;
}

// Paid or comped → unlimited translation, no banners.
export function isSubscriber(p: Profile | null): boolean {
  const t = getTier(p);
  return t === "basic" || t === "premium" || t === "comp";
}

// Every signed-in user with a profile has access (at least the free tier).
export function hasAccess(p: Profile | null): boolean {
  return !!p;
}

function startOfMonthISO(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export function monthKey(d = new Date()): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

// The persistent add-on pack balance. Rolls over: no period to check any more.
export function packSeconds(p: Profile | null): number {
  return typeof p?.pack_seconds === "number" ? Math.max(0, p.pack_seconds) : 0;
}

// Usage within the current calendar month (RLS scopes to the signed-in user).
//
// Tutor seconds come from the LEDGER (`tutor_usage`) rather than by summing
// `tutor_sessions`, which is what this did before phase 2. The ledger is the
// number the server enforces against, it already excludes founder sessions,
// and summing the session rows would double-count a period the reaper has
// since settled. Note this figure still cannot see open reservations — for
// anything that gates a session, ask GET /api/tutor/balance.
export async function getMonthlyUsage(): Promise<MonthlyUsage> {
  const since = startOfMonthISO();
  // Translations made during the 12 Days never count toward the free 25
  // (lib/holiday.ts says why): one `or` that leaves the window out.
  const exclude = allowanceExclusionFilter();
  let txQuery = supabase.from(TABLE).select("id", { count: "exact", head: true }).gte("created_at", since);
  if (exclude) txQuery = txQuery.or(exclude);
  const [tx, ts] = await Promise.all([
    txQuery,
    supabase.from("tutor_usage").select("seconds_used").eq("period", monthKey()).maybeSingle()
  ]);
  const translations = tx.count ?? 0;
  const tutorSeconds = (ts.data as { seconds_used?: number } | null)?.seconds_used ?? 0;
  return { translations, tutorSeconds };
}

// Back-compat alias (callers may still import getTrialUsage / TrialUsage).
export const getTrialUsage = getMonthlyUsage;
export type TrialUsage = MonthlyUsage;

export function translationsLeft(p: Profile | null, u: MonthlyUsage | null): number {
  const cap = QUOTAS[getTier(p)].translations;
  if (!Number.isFinite(cap)) return Infinity;
  return Math.max(0, cap - (u?.translations ?? 0));
}

/**
 * An APPROXIMATION of the tutor minutes left, for display only.
 *
 * The authoritative answer is GET /api/tutor/balance (lib/tutor/balanceClient.ts),
 * because only the server can see open reservations from another tab and the
 * founder bypass — and because the number shown has to be the number the mint
 * enforces, or the UI cheerfully offers a session the server then refuses.
 *
 * This one survives for the places that already hold a profile and a usage
 * count and just want a figure on screen before the balance call returns.
 */
export function tutorSecondsLeft(p: Profile | null, u: MonthlyUsage | null): number {
  const cap = QUOTAS[getTier(p)].tutorSeconds;
  if (!Number.isFinite(cap)) return Infinity;
  // Plan minutes for the month, plus the persistent pack balance.
  return Math.max(0, cap + packSeconds(p) - (u?.tutorSeconds ?? 0));
}

// Launch Stripe Checkout for a chosen plan; redirects the browser on success.
// `interval` is "monthly" unless the paywall's Yearly toggle is on; the route
// refuses "yearly" while the yearly prices are not configured.
export async function startCheckout(
  plan: "basic" | "premium" = "basic",
  interval: "monthly" | "yearly" = "monthly"
): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Please sign in again.");
  const res = await fetch("/api/stripe/checkout", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ plan, interval })
  });
  const payload = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !payload.url) throw new Error(payload.error || "Could not start checkout.");
  window.location.href = payload.url;
}

// Buy a one-time add-on minute pack (paid users only). Redirects to Stripe.
export async function startPackCheckout(pack: "100" | "200" = "100"): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Please sign in again.");
  const res = await fetch("/api/stripe/pack", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ pack })
  });
  const payload = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !payload.url) throw new Error(payload.error || "Could not start checkout.");
  window.location.href = payload.url;
}

export interface TutorAttemptInput {
  course?: string;
  lesson_id: string;
  target_phrase: string;
  transcript?: string | null;
  target_lang?: string;
  accuracy_score?: number | null;
  fluency_score?: number | null;
  completeness_score?: number | null;
  prosody_score?: number | null;
  pron_score?: number | null;
  word_scores?: unknown;
}

// RLS + the user_id default(auth.uid()) keep each attempt private to its user.
export async function saveTutorAttempt(input: TutorAttemptInput): Promise<void> {
  const { error } = await supabase.from("tutor_attempts").insert(input);
  if (error) throw error;
}

// ── Where the tutor-session writes went ─────────────────────────────────────
//
// `startTutorSession` and `endTutorSession` used to live here: the browser
// inserted a `tutor_sessions` row when a conversation began and stamped a
// duration on it when it ended, under RLS. That is the open question phase 1
// wrote down in lib/tutor/meter.ts — "the duration currently comes from a
// number the client chose" — and phase 2 answered it by moving the whole
// lifecycle server-side.
//
// The row is now written by POST /api/tutor/realtime with the service role and
// closed by POST /api/tutor/session against the SERVER's clock. The table's
// insert and update RLS policies were dropped in the same migration
// (supabase/migrations/20260828_tutor_metering.sql), so these functions could
// not work any more even if something still called them — which is the point:
// a quota the metered party can write is not a quota.
