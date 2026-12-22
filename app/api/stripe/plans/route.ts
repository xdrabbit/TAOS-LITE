import { NextResponse } from "next/server";
import { yearlyAvailable } from "@/lib/stripe";

export const runtime = "nodejs";
// Read per request: setting the yearly env vars in Vercel and redeploying is
// what turns the toggle on, and a cached answer would hide it.
export const dynamic = "force-dynamic";

// What the paywall may offer. A flag, not price ids — the client has no use
// for them, and the checkout route resolves the id on the server anyway.
export async function GET(): Promise<NextResponse> {
  return NextResponse.json({ yearly: yearlyAvailable() });
}
