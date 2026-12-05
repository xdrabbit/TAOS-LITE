// How long the read-aloud log is kept (2026-12-04).
//
// taos_lite_tts_log (lib/tts/requestLog.ts) holds no text — a character
// count, engine, voice, device family and a 12-hex hash of the User-Agent —
// but it is still a per-account record of when someone used read aloud, and
// until now nothing ever deleted it. 90 days answers every "why did my phone
// speak a different voice last week" question it was built for; older rows
// answer nothing. TAOS_TTS_LOG_RETENTION_DAYS can change it (1–365).
import { supabaseAdmin, hasServiceRoleKey } from "@/lib/supabaseAdmin";

export const TTS_LOG_TABLE = "taos_lite_tts_log";
export const TTS_LOG_DEFAULT_RETENTION_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export function ttsLogRetentionDays(raw: string | undefined = process.env.TAOS_TTS_LOG_RETENTION_DAYS): number {
  const n = Number.parseInt((raw ?? "").trim(), 10);
  if (!Number.isFinite(n) || n <= 0) return TTS_LOG_DEFAULT_RETENTION_DAYS;
  return Math.min(365, n);
}

/** Rows with `ts` before this instant are past their keep. */
export function ttsLogCutoff(nowMs: number, days: number): Date {
  return new Date(nowMs - days * DAY_MS);
}

export type TtsLogSweep = { days: number; cutoff: string; rowsDeleted: number; error: string | null };

export async function sweepTtsLog(nowMs: number = Date.now()): Promise<TtsLogSweep> {
  const days = ttsLogRetentionDays();
  const cutoff = ttsLogCutoff(nowMs, days).toISOString();
  if (!hasServiceRoleKey) return { days, cutoff, rowsDeleted: 0, error: "no_service_role" };
  const { error, count } = await supabaseAdmin
    .from(TTS_LOG_TABLE)
    .delete({ count: "exact" })
    .lt("ts", cutoff);
  if (error) return { days, cutoff, rowsDeleted: 0, error: `delete_${error.code ?? "failed"}` };
  return { days, cutoff, rowsDeleted: count ?? 0, error: null };
}
