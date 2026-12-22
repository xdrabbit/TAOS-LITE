// The door every /api/walkie route walks through, in order — the same three
// steps as lib/demo/guard.ts, because the fence is the same shape:
//
//   1. the flag      — TAOS_WALKIE_ENABLED unset (and not the 12 Days of TAOS,
//                      walkieOpen) → 404, before anything else
//   2. guardSpend    — no valid session → 401 (lib/spendGuard.ts, unweakened)
//   3. the founder   — anybody else → 404, the answer /api/fast gives; during
//                      the 12 Days every signed-in account passes (walkieVisibleTo)
//
// The 404 for a non-founder is deliberate: a held-back screen's routes do
// not announce themselves to a signed-in stranger with a 403.

import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { guardSpend } from "@/lib/spendGuard";
import { walkieOpen, walkieVisibleTo } from "./flag";

export type WalkieGuardResult = { ok: true; user: User } | { ok: false; response: NextResponse };

export function walkieNotFound(): NextResponse {
  return NextResponse.json({ error: "Not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
}

export async function guardWalkie(req: Request): Promise<WalkieGuardResult> {
  if (!walkieOpen()) return { ok: false, response: walkieNotFound() };
  const guard = await guardSpend(req);
  if (!guard.ok) return guard;
  const user = guard.user;
  if (!user || !walkieVisibleTo(user.email, true)) return { ok: false, response: walkieNotFound() };
  return { ok: true, user };
}
