// call_access_grants — every read and write of it. SERVER ONLY.
//
// All access is through the service role (the table has RLS on and no
// policies: supabase/migrations/20261201_call_access_grants.sql), after the
// caller has been identified by the route. This file is deliberately thin —
// it moves rows. Whether a row still COUNTS is decided in lib/call/grants.ts,
// in plain code the tests can drive with a clock.
//
// THE TABLE MAY NOT EXIST. The migration ships as a file and Tom applies it
// by hand. Until then every read here answers "nothing" and every write
// answers "unavailable", so the /call gates fall back to exactly what they
// were (founders + the env allowlist) and nothing throws.

import { hasServiceRoleKey, supabaseAdmin } from "@/lib/supabaseAdmin";

export const GRANTS_TABLE = "call_access_grants";

export interface GrantRow {
  id: string;
  email: string;
  granted_by: string;
  label: string | null;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
}

export interface NewGrant {
  email: string;
  grantedBy: string;
  label: string | null;
  expiresAt: string;
}

export interface GrantStore {
  /** Unrevoked rows for one address. Empty on any failure: fail closed. */
  unrevokedFor(email: string): Promise<GrantRow[]>;
  /** Every unrevoked row, newest first. Null when the table is not there. */
  listUnrevoked(): Promise<GrantRow[] | null>;
  /** Null when the table is not there or the write failed. */
  create(grant: NewGrant): Promise<GrantRow | null>;
  /** Stamp `revoked_at` on one unrevoked row. The row, or null if none moved. */
  revoke(id: string, at: string): Promise<GrantRow | null>;
  /** Stamp every unrevoked row for an address. Used before a re-grant. */
  revokeAllFor(email: string, at: string): Promise<boolean>;
  /** True/false, or null when it cannot be asked (function not installed). */
  accountExists(email: string): Promise<boolean | null>;
}

const COLUMNS = "id, email, granted_by, label, created_at, expires_at, revoked_at";

function db() {
  return supabaseAdmin.from(GRANTS_TABLE);
}

export const supabaseGrantStore: GrantStore = {
  async unrevokedFor(email) {
    if (!hasServiceRoleKey) return [];
    try {
      const { data, error } = await db()
        .select(COLUMNS)
        .eq("email", email)
        .is("revoked_at", null)
        .order("expires_at", { ascending: false })
        .limit(20);
      if (error) return [];
      return (data as GrantRow[] | null) ?? [];
    } catch {
      return [];
    }
  },

  async listUnrevoked() {
    if (!hasServiceRoleKey) return null;
    try {
      const { data, error } = await db()
        .select(COLUMNS)
        .is("revoked_at", null)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) return null;
      return (data as GrantRow[] | null) ?? [];
    } catch {
      return null;
    }
  },

  async create(grant) {
    if (!hasServiceRoleKey) return null;
    try {
      const { data, error } = await db()
        .insert({
          email: grant.email,
          granted_by: grant.grantedBy,
          label: grant.label,
          expires_at: grant.expiresAt
        })
        .select(COLUMNS)
        .single();
      if (error) return null;
      return (data as GrantRow | null) ?? null;
    } catch {
      return null;
    }
  },

  async revoke(id, at) {
    if (!hasServiceRoleKey) return null;
    try {
      const { data, error } = await db()
        .update({ revoked_at: at })
        .eq("id", id)
        .is("revoked_at", null)
        .select(COLUMNS)
        .maybeSingle();
      if (error) return null;
      return (data as GrantRow | null) ?? null;
    } catch {
      return null;
    }
  },

  async revokeAllFor(email, at) {
    if (!hasServiceRoleKey) return false;
    try {
      const { error } = await db()
        .update({ revoked_at: at })
        .eq("email", email)
        .is("revoked_at", null);
      return !error;
    } catch {
      return false;
    }
  },

  async accountExists(email) {
    if (!hasServiceRoleKey) return null;
    try {
      const { data, error } = await supabaseAdmin.rpc("call_grant_account_exists", {
        p_email: email
      });
      if (error) return null;
      return typeof data === "boolean" ? data : null;
    } catch {
      return null;
    }
  }
};
