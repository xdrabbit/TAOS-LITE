// Delete an account and everything it owns (2026-12-04).
//
// Apple requires in-app account deletion (App Review 5.1.1(v)), and the
// privacy policy promises it. What deleting the auth user already does, by
// the live schema (checked 2026-12-04): every user table references
// auth.users ON DELETE CASCADE (or SET NULL where the row is shared:
// chat invites' accepted_by, interpreter context, review flagged_by), and
// taos_lite_chat_purge_trg deletes the chat threads ONLY they were in; a
// thread someone else is in stays with that person, whole
// (20261204_chat_keep_on_account_delete.sql).
//
// What it CANNOT do, and this file does first:
//   1. Stripe — cancel a live subscription, so a deleted account isn't billed.
//      The Stripe customer and its invoices stay: payment records are kept
//      as the law requires (the privacy policy says so).
//   2. Storage — rows cascade, objects don't (Supabase refuses SQL deletes on
//      storage.objects). Review clips and video uploads live under
//      `<user_id>/`; chat voice under `<thread_id>/` for each thread nobody
//      else is in (the ones the purge trigger deletes — a shared thread keeps
//      its voice notes, both sides'); Taokie audio under paths on their rows.
//   3. Two tables keyed by email with no link to the account: taos_leads and
//      call_access_grants.
//   4. Then the auth user, which cascades the rest.
//
// Any failure stops BEFORE step 4: the account still exists, still works, and
// asking again is a clean retry. Nothing here is undoable once step 4 runs.

export const REVIEW_BUCKET = "review-audio";
export const VIDEO_BUCKET = "video-uploads";
export const CHAT_VOICE_BUCKET = "chat-voice";
export const WALKIE_BUCKET = "walkie-audio";
const LIVE_SUB = new Set(["active", "trialing", "past_due", "unpaid", "incomplete", "paused"]);

export interface AccountDeps {
  subscription(userId: string): Promise<{ id: string | null; status: string | null }>;
  cancelSubscription(subscriptionId: string): Promise<void>;
  /** Full paths of the files directly inside `folder` (no recursion). */
  listFolder(bucket: string, folder: string): Promise<string[]>;
  removeObjects(bucket: string, paths: string[]): Promise<void>;
  /** Threads this person is the ONLY member of — the ones that get deleted. */
  soloChatThreadIds(userId: string): Promise<string[]>;
  walkiePaths(userId: string): Promise<string[]>;
  deleteEmailRows(email: string): Promise<void>;
  deleteAuthUser(userId: string): Promise<void>;
}

export type DeleteStep = "stripe" | "storage" | "email_rows" | "auth";

export class AccountDeleteError extends Error {
  constructor(public step: DeleteStep, message: string) {
    super(message);
  }
}

export interface DeleteSummary {
  subscriptionCanceled: boolean;
  objectsRemoved: number;
}

async function step<T>(name: DeleteStep, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    throw new AccountDeleteError(name, e instanceof Error ? e.message : String(e));
  }
}

export async function deleteAccount(
  user: { id: string; email: string | null },
  deps: AccountDeps
): Promise<DeleteSummary> {
  const summary: DeleteSummary = { subscriptionCanceled: false, objectsRemoved: 0 };

  await step("stripe", async () => {
    const sub = await deps.subscription(user.id);
    if (sub.id && (sub.status === null || LIVE_SUB.has(sub.status))) {
      await deps.cancelSubscription(sub.id);
      summary.subscriptionCanceled = true;
    }
  });

  await step("storage", async () => {
    const targets: Array<[string, string[]]> = [];
    targets.push([REVIEW_BUCKET, await deps.listFolder(REVIEW_BUCKET, user.id)]);
    targets.push([REVIEW_BUCKET, await deps.listFolder(REVIEW_BUCKET, `${user.id}/parts`)]);
    targets.push([VIDEO_BUCKET, await deps.listFolder(VIDEO_BUCKET, user.id)]);
    for (const threadId of await deps.soloChatThreadIds(user.id)) {
      targets.push([CHAT_VOICE_BUCKET, await deps.listFolder(CHAT_VOICE_BUCKET, threadId)]);
    }
    targets.push([WALKIE_BUCKET, await deps.walkiePaths(user.id)]);
    for (const [bucket, paths] of targets) {
      if (paths.length === 0) continue;
      await deps.removeObjects(bucket, paths);
      summary.objectsRemoved += paths.length;
    }
  });

  if (user.email) {
    const email = user.email;
    await step("email_rows", () => deps.deleteEmailRows(email));
  }

  await step("auth", () => deps.deleteAuthUser(user.id));
  return summary;
}
