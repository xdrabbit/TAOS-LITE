// Which kept clip, if any, belongs to a History row.
//
// History → Reload (2026-12-05) puts a past home turn back on the card. The
// history row (taos_lite_translations) never had audio; the speaker's
// recording exists only when they are a founder who had "Keep my audio for
// review" on at the time, as a row in taos_lite_review_turns for 14 days
// (lib/review/store.ts). Nothing links the two rows — the review row is
// written by the server off the response, the history row by the phone a
// moment later — so the link is made here, on the three things both carry:
//
//   * the same person (the caller's user id on both, never from the body);
//   * the same words: the transcript, compared over the 16,000 characters the
//     review row keeps (lib/review/capture.ts);
//   * written within ten minutes of each other — seconds, in practice; a ten
//     minute turn's joined copy lands last.
//
// When several match (the same sentence said twice in ten minutes), the one
// nearest in time wins. No match is the ordinary answer: an old turn, a
// non-founder, a mixed turn (saved as one history row per segment), or a
// turn recorded with the setting off. The card then works from the stored
// text.

import { hasServiceRoleKey, supabaseAdmin } from "@/lib/supabaseAdmin";
import { MAX_TEXT_CHARS } from "./capture";
import { REVIEW_TABLE, ReviewStoreError } from "./store";

const HISTORY_TABLE = "taos_lite_translations";

/** How far apart the two rows' timestamps may be. */
export const KEPT_MATCH_WINDOW_MS = 10 * 60 * 1000;

export interface KeptHistoryRow {
  id: string;
  created_at: string;
  original_text: string;
}

export interface KeptCandidate {
  id: string;
  created_at: string;
  original_text: string;
  audio_path: string;
  audio_mime: string | null;
  rec_ms: number | null;
}

function comparable(text: string): string {
  return (text ?? "").slice(0, MAX_TEXT_CHARS).trim();
}

/** The candidate that IS this history row's turn, or null. Pure. */
export function pickKeptTurn<T extends KeptCandidate>(history: KeptHistoryRow, candidates: readonly T[]): T | null {
  const words = comparable(history.original_text);
  const at = Date.parse(history.created_at);
  if (!words || !Number.isFinite(at)) return null;
  let best: T | null = null;
  let bestGap = Infinity;
  for (const candidate of candidates) {
    if (comparable(candidate.original_text) !== words) continue;
    const gap = Math.abs(Date.parse(candidate.created_at) - at);
    if (!Number.isFinite(gap) || gap > KEPT_MATCH_WINDOW_MS) continue;
    if (gap < bestGap) {
      best = candidate;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * The kept clip for one of THIS user's history rows, or null.
 *
 * Both reads are pinned to `userId` — the session's, from the route — so a
 * history id that belongs to someone else finds no row, and a clip that
 * belongs to someone else is never a candidate.
 */
export async function findKeptTurn(
  userId: string,
  historyId: string,
  nowMs: number = Date.now()
): Promise<KeptCandidate | null> {
  if (!hasServiceRoleKey) {
    throw new ReviewStoreError("Server is missing SUPABASE_SERVICE_ROLE_KEY.", "no_service_role");
  }
  const history = await supabaseAdmin
    .from(HISTORY_TABLE)
    .select("id, created_at, original_text")
    .eq("id", historyId)
    .eq("user_id", userId)
    .maybeSingle();
  if (history.error) throw new ReviewStoreError(`Could not read the history row: ${history.error.message}`, "read_failed");
  const row = history.data as KeptHistoryRow | null;
  if (!row) return null;
  const at = Date.parse(row.created_at);
  if (!Number.isFinite(at)) return null;

  const kept = await supabaseAdmin
    .from(REVIEW_TABLE)
    .select("id, created_at, original_text, audio_path, audio_mime, rec_ms")
    .eq("user_id", userId)
    .gt("expires_at", new Date(nowMs).toISOString())
    .gte("created_at", new Date(at - KEPT_MATCH_WINDOW_MS).toISOString())
    .lte("created_at", new Date(at + KEPT_MATCH_WINDOW_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(100);
  if (kept.error) throw new ReviewStoreError(`Could not list kept turns: ${kept.error.message}`, "list_failed");
  return pickKeptTurn(row, (kept.data ?? []) as KeptCandidate[]);
}
