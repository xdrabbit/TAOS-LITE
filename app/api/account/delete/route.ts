import { NextRequest, NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/authServer";
import { isFounder } from "@/lib/release";
import { hasServiceRoleKey } from "@/lib/supabaseAdmin";
import { AccountDeleteError, deleteAccount } from "@/lib/account/deleteAccount";
import { accountDeps } from "@/lib/account/deps";
import { SHARED_ACCOUNT_EMAIL } from "@/lib/email/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// POST /api/account/delete — the signed-in person deletes their own account
// and everything it owns (lib/account/deleteAccount.ts). Body must be
// { "confirm": "DELETE" }: the screens ask "are you sure" first, and this is
// the server's half of that, so a stray POST can't do it.
//
// Refused, on purpose:
//   - the shared passcode account: several people use it, and one of them
//     deleting it would wipe everyone's history;
//   - founder accounts: deleting Tom's or Liz's account from a phone would
//     take the product's own test accounts with it. Do it by hand if ever.
export async function POST(req: NextRequest): Promise<NextResponse> {
  const headers = { "Cache-Control": "no-store" };
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401, headers });

  const body = (await req.json().catch(() => null)) as { confirm?: unknown } | null;
  if (body?.confirm !== "DELETE") {
    return NextResponse.json({ error: "Confirmation missing." }, { status: 400, headers });
  }
  const email = user.email?.trim().toLowerCase() ?? null;
  if (email === SHARED_ACCOUNT_EMAIL) {
    return NextResponse.json({ error: "The shared account can't be deleted." }, { status: 403, headers });
  }
  if (isFounder(email)) {
    return NextResponse.json({ error: "Founder accounts can't be deleted here." }, { status: 403, headers });
  }
  if (!hasServiceRoleKey) {
    return NextResponse.json({ error: "Account deletion is unavailable right now." }, { status: 503, headers });
  }

  try {
    const summary = await deleteAccount({ id: user.id, email }, accountDeps);
    // No email, no uuid in the log: the account is gone, so is its trail.
    console.log(
      `[taos-account] deleted sub_canceled=${summary.subscriptionCanceled} objects_removed=${summary.objectsRemoved}`
    );
    return NextResponse.json({ deleted: true }, { headers });
  } catch (e) {
    const stepName = e instanceof AccountDeleteError ? e.step : "unknown";
    console.error(`[taos-account] delete failed step=${stepName}`);
    return NextResponse.json(
      { error: "We couldn't finish deleting your account. It still exists — please try again." },
      { status: 502, headers }
    );
  }
}
