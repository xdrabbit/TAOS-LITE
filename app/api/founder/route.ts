import { NextRequest, NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/authServer";
import { isFounder } from "@/lib/release";

export const runtime = "nodejs";
export const maxDuration = 10;

// POST /api/founder — "is the person holding this token a founder?" 204 yes,
// 404 no (signed out included). The founder list is server-only since
// 2026-12-04 (TAOS_FOUNDER_EMAILS, lib/release.ts), so the browser asks here
// instead of reading the emails out of its own bundle. Same 204/404 shape as
// /api/call/access, which FounderGate already speaks.
//
// This answers what a screen SHOWS. Every route that spends or reveals
// something still asks isFounder() against its own validated token.
export async function POST(req: NextRequest): Promise<NextResponse> {
  const user = await getUserFromRequest(req);
  const headers = { "Cache-Control": "no-store" };
  if (!isFounder(user?.email ?? null)) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers });
  }
  return new NextResponse(null, { status: 204, headers });
}
