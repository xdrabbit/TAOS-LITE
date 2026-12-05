import { NextRequest, NextResponse } from "next/server";
import { sweepTtsLog } from "@/lib/tts/retention";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// supabase-js reads through fetch; keep the Data Cache out of a delete
// (same reason as /api/walkie/sweep).
export const fetchCache = "force-no-store";
export const maxDuration = 60;

// GET /api/retention/sweep — daily Vercel Cron (vercel.json). Deletes records
// past the keep the privacy policy promises, independent of any feature flag
// (the walkie sweep only runs while Taokie is on). Today: the read-aloud log,
// 90 days (lib/tts/retention.ts).
//
// Cron only, and closed when CRON_SECRET is unset: a delete endpoint with no
// credential is not something a preview should carry.
export async function GET(req: NextRequest): Promise<NextResponse> {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const tts = await sweepTtsLog().catch(() => ({ days: 0, cutoff: "", rowsDeleted: 0, error: "threw" }));
  console.log(
    `[taos-retention] tts_log days=${tts.days} cutoff=${tts.cutoff} rows_deleted=${tts.rowsDeleted} err=${tts.error ?? "-"}`
  );
  return NextResponse.json({ ok: tts.error === null, ttsLog: tts }, { status: tts.error ? 500 : 200 });
}
