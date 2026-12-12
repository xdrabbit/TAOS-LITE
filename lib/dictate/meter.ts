// The free daily allowance on POST /api/dictate (2026-12-11).
//
// Tom opened TAOS Dictate to everyone with "so many free per day" and left the
// size to cost. At the prices of 2026-12-11 (gpt-transcribe about $0.0045 a
// minute, the gpt-6-luna rewrite about $0.00006 a dictation) a minute of
// speech is about half a cent, so:
//
//   · 20 minutes of speech per person per UTC day (about 40 messages): at
//     most about $0.09 a day for someone who uses all of it;
//   · 100 text requests a day (re-style, Decoder, notes), which cost almost
//     nothing and are capped only against a script;
//   · a safety switch: when all free users together pass 4,000 minutes in a
//     day (about $18), free dictation pauses until midnight UTC.
//
// Each is an environment variable, so a change needs no deploy of code.
// Founders and named testers are counted, never refused, and stay out of
// the total. The check happens BEFORE any paid call, and the database does
// the check-and-add in one locked statement (dictate_charge).
//
// Nothing here holds words: a uuid, a date and two numbers.

import { hasServiceRoleKey, supabaseAdmin } from "@/lib/supabaseAdmin";

export const DICTATE_METER_LOG = "[taos-dictate-meter]";

function numberFromEnv(name: string, fallback: number): number {
  const n = Number((process.env[name] ?? "").trim());
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export function dictateLimits() {
  return {
    seconds: numberFromEnv("TAOS_DICTATE_FREE_SECONDS_PER_DAY", 20 * 60),
    texts: numberFromEnv("TAOS_DICTATE_FREE_TEXTS_PER_DAY", 100),
    total: numberFromEnv("TAOS_DICTATE_FREE_SECONDS_ALL_USERS_PER_DAY", 4000 * 60)
  };
}

export type ChargeResult =
  | { ok: true }
  | { ok: false; reason: "seconds" | "texts" | "busy" | "unavailable" };

/** Minutes until the next UTC midnight, when every allowance starts again. */
export function minutesToReset(now = new Date()): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.ceil((next - now.getTime()) / 60000));
}

/** The 429 text, both languages, as the rest of the route answers. */
export function limitMessage(reason: "seconds" | "texts" | "busy", now = new Date()): string {
  const m = minutesToReset(now);
  const h = Math.floor(m / 60);
  const en = h >= 1 ? `${h} h ${m % 60} min` : `${m} min`;
  const es = h >= 1 ? `${h} h ${m % 60} min` : `${m} min`;
  const mins = Math.round(dictateLimits().seconds / 60);
  if (reason === "busy") {
    return `TAOS is very busy today, so free dictation is paused. It starts again in ${en}. · ` +
      `TAOS tiene mucha demanda hoy, así que el dictado gratis está en pausa. Vuelve en ${es}.`;
  }
  if (reason === "texts") {
    return `You've reached today's free limit. It starts again in ${en}. · ` +
      `Llegaste al límite gratis de hoy. Vuelve en ${es}.`;
  }
  return `You've used today's ${mins} free minutes. More in ${en}. · ` +
    `Ya usaste los ${mins} minutos gratis de hoy. Habrá más en ${es}.`;
}

/**
 * Counts a request against the caller's day, or says why not. Without the
 * service-role key there is no ledger: exempt callers go through (so a
 * preview still works for founders) and everyone else is refused, because an
 * open gate with no meter is the bill this file exists to prevent.
 */
export async function chargeDictate(
  userId: string,
  use: { seconds?: number; texts?: number },
  exempt: boolean
): Promise<ChargeResult> {
  if (!hasServiceRoleKey) {
    console.warn(`${DICTATE_METER_LOG} unavailable · no service-role key`);
    return exempt ? { ok: true } : { ok: false, reason: "unavailable" };
  }
  const limits = dictateLimits();
  const { data, error } = await supabaseAdmin.rpc("dictate_charge", {
    p_user: userId,
    p_seconds: Math.max(0, Math.floor(use.seconds ?? 0)),
    p_texts: Math.max(0, Math.floor(use.texts ?? 0)),
    p_exempt: exempt,
    p_max_seconds: limits.seconds,
    p_max_texts: limits.texts,
    p_max_total: limits.total
  });
  if (error || !data) {
    console.warn(`${DICTATE_METER_LOG} error · ${error?.code ?? "no_data"}`);
    return exempt ? { ok: true } : { ok: false, reason: "unavailable" };
  }
  const r = data as { ok: boolean; reason?: string };
  if (r.ok) return { ok: true };
  const reason = r.reason === "texts" || r.reason === "busy" ? r.reason : "seconds";
  console.log(`${DICTATE_METER_LOG} refused · ${reason}`);
  return { ok: false, reason };
}
