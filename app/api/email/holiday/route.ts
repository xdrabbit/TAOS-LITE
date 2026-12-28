import { NextRequest, NextResponse } from "next/server";
import { emailOrigin } from "@/lib/email/config";
import {
  holidayEmailAudience,
  holidayEmailDue,
  isHolidayEmailKind,
  LOG,
  runHolidayEmail,
  type HolidayEmailKind
} from "@/lib/email/holiday";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Same reason as /api/email/daily: without this, supabase-js reads through
// Next's Data Cache in a GET handler and the first run's answer sticks.
export const fetchCache = "force-no-store";
export const maxDuration = 300;

// GET /api/email/holiday — the Three Ghosts of TAOS (lib/email/holiday.ts).
//
// ONE caller: Vercel Cron on the send days (vercel.json), with CRON_SECRET as
// a Bearer token, like /api/email/daily. No secret set, or the wrong one →
// 404. Nobody can make this send by visiting a URL.
//
// Which email: the one due on today's Taos date (holidayEmailDue). Any other
// day → `{ state: "not_due" }` and nothing happens, so a cron firing on the
// wrong day, or next December, is harmless.
//
//   ?dry=1          counts only — who would get it, how many are skipped and
//                   why. Creates nothing, sends nothing. Works with the knob
//                   off (it then counts as if it were `all`).
//   ?kind=past|present|future|last
//                   pick the email instead of the date. Honoured for a DRY
//                   run, or when TAOS_HOLIDAY_EMAIL=test (founders only) — so
//                   Tom can mail himself and Liz any of the four before the
//                   24th. Ignored when the knob is `all`: everyone gets each
//                   email on its own day only.
//
// Always 200 when authorised, whatever the state.

export async function GET(req: NextRequest): Promise<NextResponse> {
  const secret = process.env.CRON_SECRET;
  const header = req.headers.get("authorization") ?? "";
  if (!secret || header !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  const params = new URL(req.url).searchParams;
  const dry = params.get("dry") === "1";
  const asked = params.get("kind");
  const override = isHolidayEmailKind(asked) && (dry || holidayEmailAudience() === "test") ? asked : null;
  const kind: HolidayEmailKind | null = override ?? holidayEmailDue();
  if (!kind) {
    console.log(`${LOG} run state=not_due`);
    return NextResponse.json({ state: "not_due" }, { headers: { "Cache-Control": "no-store" } });
  }
  const result = await runHolidayEmail({ kind, dry, origin: emailOrigin() });
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
