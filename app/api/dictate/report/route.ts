import { NextRequest, NextResponse } from "next/server";
import { SUPPORT_EMAIL } from "@/lib/about";
import { getUserFromRequest } from "@/lib/authServer";
import { parseReport, REPORTS_PER_DAY, type DictateReport } from "@/lib/dictate/report";
import { emailSettings } from "@/lib/email/config";
import { resendProvider } from "@/lib/email/provider";
import { hasServiceRoleKey, supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// POST /api/dictate/report   { screen, reason, text }   → { ok: true }
//
// A person tapped "Report this result" and Send. The row is the report; the
// email to support only says one came in. The reported words are never put in
// the email or in a log line, and neither is who sent it.
const headers = { "Cache-Control": "no-store" };

export async function POST(req: NextRequest): Promise<NextResponse> {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401, headers });
  const report = parseReport(await req.json().catch(() => null));
  if (!report) return NextResponse.json({ error: "Bad request." }, { status: 400, headers });
  if (!hasServiceRoleKey) return NextResponse.json({ error: "Could not send." }, { status: 503, headers });

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await supabaseAdmin
    .from("dictate_reports")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", since);
  if (!countError && (count ?? 0) >= REPORTS_PER_DAY) {
    return NextResponse.json({ error: "Too many reports today." }, { status: 429, headers });
  }

  const { data, error } = countError
    ? { data: null, error: countError }
    : await supabaseAdmin
        .from("dictate_reports")
        .insert({ user_id: user.id, screen: report.screen, reason: report.reason, body: report.text })
        .select("id")
        .single();
  if (error || !data) {
    console.error(`[taos-dictate-report] failed code=${error?.code ?? "none"}`);
    return NextResponse.json({ error: "Could not send." }, { status: 502, headers });
  }
  console.info(`[taos-dictate-report] saved screen=${report.screen} reason=${report.reason}`);
  await tellSupport(data.id as string, report);
  return NextResponse.json({ ok: true }, { headers });
}

/** The report is already saved, so a mail that fails is logged and nothing more. */
async function tellSupport(id: string, report: DictateReport): Promise<void> {
  const settings = emailSettings();
  if (!settings) return console.warn("[taos-dictate-report] no email settings; saved only");
  const text = `Someone reported a TAOS Dictate result.\n\nScreen: ${report.screen}\nReason: ${report.reason}\nReport: ${id}\n\nThe text is in the dictate_reports table in Supabase.`;
  const sent = await resendProvider(settings.apiKey).send({
    from: settings.from,
    to: SUPPORT_EMAIL,
    subject: `TAOS Dictate: a result was reported (${report.reason})`,
    text,
    html: `<p>${text.replace(/\n/g, "<br>")}</p>`,
    headers: {},
    tags: { kind: "dictate-report" },
    idempotencyKey: `dictate-report-${id}`
  });
  if (!sent.ok) console.warn(`[taos-dictate-report] email failed status=${sent.status}`);
}
