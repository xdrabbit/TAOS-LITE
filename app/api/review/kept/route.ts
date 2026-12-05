import { NextRequest, NextResponse } from "next/server";
import { guardReview } from "@/lib/review/guard";
import { findKeptTurn } from "@/lib/review/kept";
import { signReviewAudio, ReviewStoreError } from "@/lib/review/store";
import { HOME_CHUNK_MS } from "@/lib/translate/longTurn";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

// POST /api/review/kept { id } → { kept: { reviewId, audioUrl, mime, recMs } | null }
//
// History → Reload (2026-12-05): "is the recording of this history row still
// kept?" — asked by the home screen for a founder who reloaded a past turn, so
// Flip can re-run the real audio and Redo can re-read it, the way they do for
// a turn that just happened. `id` is a taos_lite_translations id.
//
// Founders only and guardSpend first, like every /api/review route
// (lib/review/guard.ts); anyone else gets the 404 those routes give. It reads
// two rows and signs one link — it calls no provider and writes nothing.
//
// Whose row: the user id comes from the validated session and both reads are
// pinned to it (lib/review/kept.ts). Another person's history id, an unknown
// id and a turn with no clip all answer the same `{ kept: null }`.
//
// `audioUrl` is a one-hour signed link, and is null for a clip longer than one
// home chunk: /api/translate takes a recording of at most that length, so a
// long kept turn can be Redone (the redo route reads the whole file) but its
// Flip works from the stored text.
//
// Log: `[taos-review] kept_lookup found=… audio=…` — never text, never ids.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest): Promise<NextResponse> {
  const guard = await guardReview(req);
  if (!guard.ok) return guard.response;
  const body = (await req.json().catch(() => ({}))) as { id?: unknown };
  if (typeof body.id !== "string" || !UUID.test(body.id)) {
    return NextResponse.json({ error: "id must be a history row id." }, { status: 400 });
  }
  const headers = { "Cache-Control": "no-store" };
  try {
    const turn = await findKeptTurn(guard.user.id, body.id);
    if (!turn) {
      console.log("[taos-review] kept_lookup found=0 audio=0");
      return NextResponse.json({ kept: null }, { headers });
    }
    const flippable = typeof turn.rec_ms === "number" && turn.rec_ms > 0 && turn.rec_ms <= HOME_CHUNK_MS;
    const audioUrl = flippable ? await signReviewAudio(turn.audio_path) : null;
    console.log(`[taos-review] kept_lookup found=1 audio=${audioUrl ? 1 : 0}`);
    return NextResponse.json(
      {
        kept: {
          reviewId: turn.id,
          audioUrl,
          mime: turn.audio_mime || "audio/webm",
          recMs: turn.rec_ms
        }
      },
      { headers }
    );
  } catch (error) {
    const code = error instanceof ReviewStoreError ? error.code : "failed";
    console.error(`[taos-review] kept_lookup_failed code=${code}`);
    return NextResponse.json({ error: "Could not look up the recording." }, { status: 502 });
  }
}
