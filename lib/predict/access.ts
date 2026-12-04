// Who the typing-suggestion model belongs to (2026-12-04).
//
// The model is Tom's and Liz's own history, n-grammed (lib/predict/model.mjs).
// Until this file, the nightly rebuild read EVERY account's translations and
// GET /api/predict/model served the result to anyone, signed out, from a
// public cache: fragments of strangers' messages, downloadable by strangers.
// Now the rebuild reads only founders' rows and only founders get the model.
// Per-user models for everyone would be the way to widen this, never a pool.
import type { User } from "@supabase/supabase-js";
import { isFounder } from "@/lib/release";

/** Never shared, never stored by a CDN: it is someone's own words. */
export const PREDICT_PRIVATE_HEADERS = { "Cache-Control": "private, no-store" } as const;

/** May this caller have the model? Signed in, and a founder. */
export function mayUsePredict(user: Pick<User, "email"> | null): boolean {
  return Boolean(user && isFounder(user.email));
}

type ListUsers = (page: number) => Promise<{ users: Pick<User, "id" | "email">[]; more: boolean }>;

/** The account ids whose history may build the model: the founders', and nobody else's. */
export async function founderUserIds(listUsers: ListUsers): Promise<string[]> {
  const ids: string[] = [];
  for (let page = 1; page <= 50; page++) {
    const { users, more } = await listUsers(page);
    for (const u of users) if (isFounder(u.email)) ids.push(u.id);
    if (!more) break;
  }
  return ids;
}
