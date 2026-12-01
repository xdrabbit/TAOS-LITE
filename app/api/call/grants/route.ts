import { NextRequest, NextResponse } from "next/server";
import { createGrant, listActiveGrants, revokeGrant } from "@/lib/call/grants";
import { isFounder } from "@/lib/release";
import { guardSpend } from "@/lib/spendGuard";

export const runtime = "nodejs";
export const maxDuration = 15;

// The founder's side of /call access grants: list, grant, revoke.
//
//   GET    → the grants that are live right now
//   POST   → { email, label?, hours? }  grant /call to one address
//   DELETE → ?id=<grant id>             revoke it
//
// FOUNDERS ONLY, on a server-validated token — isFounder(), not
// callVisibleTo(): a client who was GRANTED /call must not be able to grant
// it onward, read who else holds a grant, or revoke anybody. To everyone who
// is not a founder this route does not exist (404), the same answer the rest
// of /api/call gives.
//
// It spends nothing. It goes through guardSpend anyway so the whole /call
// surface identifies its caller one way.
//
// The rules themselves — what counts as live, what a re-grant does, what is
// logged — are in lib/call/grants.ts. Email addresses go back to the founder
// who asked and never into a log line.

const NO_STORE = { "Cache-Control": "no-store" };

function notFound(): NextResponse {
  return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
}

/** The founder's user id, or null for everyone else. */
async function founderId(req: NextRequest): Promise<string | null> {
  const guard = await guardSpend(req);
  if (!guard.ok || !guard.user) return null;
  return isFounder(guard.user.email) ? guard.user.id : null;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!(await founderId(req))) return notFound();
  const grants = await listActiveGrants();
  // `available: false` is the migration not being applied yet (or no
  // service-role key). The panel says so rather than showing an empty list
  // that looks like "nobody has access".
  return NextResponse.json(
    { available: grants !== null, grants: grants ?? [] },
    { headers: NO_STORE }
  );
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const founder = await founderId(req);
  if (!founder) return notFound();

  const body = (await req.json().catch(() => ({}))) as {
    email?: unknown;
    label?: unknown;
    hours?: unknown;
  };
  const result = await createGrant({
    email: body.email,
    label: body.label,
    hours: body.hours,
    grantedBy: founder
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.reason },
      { status: result.reason === "bad_email" ? 400 : 503, headers: NO_STORE }
    );
  }
  return NextResponse.json(
    { grant: result.grant, hasAccount: result.hasAccount },
    { headers: NO_STORE }
  );
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const founder = await founderId(req);
  if (!founder) return notFound();

  const id = req.nextUrl.searchParams.get("id");
  const revoked = await revokeGrant(id, founder);
  // Already revoked, expired-and-gone, or never existed: the founder's list
  // was stale. 404 so the panel reloads instead of believing it worked.
  if (!revoked) return notFound();
  return new NextResponse(null, { status: 204, headers: NO_STORE });
}
