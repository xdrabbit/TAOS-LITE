// The real AccountDeps: service-role Supabase and the server Stripe client.
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { stripe } from "@/lib/stripe";
import type { AccountDeps } from "./deleteAccount";

const PAGE = 1000;

function fail(what: string, error: { message: string } | null): void {
  if (error) throw new Error(`${what}: ${error.message}`);
}

export const accountDeps: AccountDeps = {
  async subscription(userId) {
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("stripe_subscription_id, subscription_status")
      .eq("id", userId)
      .maybeSingle();
    fail("profile", error);
    const row = data as { stripe_subscription_id: string | null; subscription_status: string | null } | null;
    return { id: row?.stripe_subscription_id ?? null, status: row?.subscription_status ?? null };
  },

  async cancelSubscription(id) {
    try {
      await stripe.subscriptions.cancel(id);
    } catch (e) {
      // Already gone at Stripe is the outcome we want.
      if ((e as { code?: string }).code === "resource_missing") return;
      throw e;
    }
  },

  async listFolder(bucket, folder) {
    const out: string[] = [];
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await supabaseAdmin.storage.from(bucket).list(folder, { limit: PAGE, offset });
      fail(`list ${bucket}`, error);
      const files = (data ?? []).filter((o) => o.id !== null); // folders have no id
      out.push(...files.map((o) => `${folder}/${o.name}`));
      if ((data ?? []).length < PAGE) break;
    }
    // A name can't widen the folder it was listed from.
    return out.filter((p) => !p.includes("..") && p.startsWith(`${folder}/`) && !p.slice(folder.length + 1).includes("/"));
  },

  async removeObjects(bucket, paths) {
    for (let i = 0; i < paths.length; i += PAGE) {
      const { error } = await supabaseAdmin.storage.from(bucket).remove(paths.slice(i, i + PAGE));
      fail(`remove ${bucket}`, error);
    }
  },

  async soloChatThreadIds(userId) {
    const { data: mine, error } = await supabaseAdmin
      .from("taos_lite_chat_members")
      .select("thread_id")
      .eq("user_id", userId);
    fail("chat members", error);
    const ids = [...new Set(((mine ?? []) as Array<{ thread_id: string }>).map((r) => r.thread_id))];
    if (ids.length === 0) return [];
    const { data: others, error: othersErr } = await supabaseAdmin
      .from("taos_lite_chat_members")
      .select("thread_id")
      .in("thread_id", ids)
      .neq("user_id", userId);
    fail("chat partners", othersErr);
    const shared = new Set(((others ?? []) as Array<{ thread_id: string }>).map((r) => r.thread_id));
    return ids.filter((id) => !shared.has(id));
  },

  async walkiePaths(userId) {
    const { data, error } = await supabaseAdmin
      .from("taos_lite_walkie_messages")
      .select("audio_path, speech_path")
      .eq("sender_id", userId);
    fail("walkie messages", error);
    return ((data ?? []) as Array<{ audio_path: string | null; speech_path: string | null }>)
      .flatMap((r) => [r.audio_path, r.speech_path])
      .filter((p): p is string => Boolean(p));
  },

  async deleteEmailRows(email) {
    // Exact matches only (the address as given and lowercased): a pattern
    // match would treat "_", "%" or "*" in an address as wildcards and could
    // delete someone else's row.
    const variants = [...new Set([email.trim(), email.trim().toLowerCase()])];
    for (const table of ["taos_leads", "call_access_grants"]) {
      const { error } = await supabaseAdmin.from(table).delete().in("email", variants);
      fail(table, error);
    }
  },

  async deleteAuthUser(userId) {
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    fail("delete user", error);
  }
};
