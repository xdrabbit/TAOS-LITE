-- /call access a founder hands to one client account, and takes back
-- (Tom, 2026-12-01: the guest "becomes a normal client" with a free TAOS
-- account, and a founder grants that account /call from inside the app).
--
-- Before this, the only way to let a non-founder into /call was the
-- CALL_ALLOWLIST_EMAILS env var: a Vercel edit and a redeploy to grant, and
-- another to revoke. That is fine for a standing test pair and useless for
-- "Liz has a call with a prospect in twenty minutes".
--
-- ── What a row is ──────────────────────────────────────────────────────────
-- One grant of /call — and ONLY /call — to one email address, with an expiry.
-- It is matched against the email on a server-validated Supabase session
-- (lib/call/grants.ts), so it may be written BEFORE that person has an
-- account: it starts applying the moment they sign up with that address.
--
-- A grant is ACTIVE while `revoked_at is null and expires_at > now()`.
-- Nothing else reads it: it opens no other founder screen and bypasses no
-- meter.
--
-- ── Columns ────────────────────────────────────────────────────────────────
-- email       the client's address, trimmed and lowercased by the app; the
--             CHECK below refuses anything else, so a lookup is one equality.
-- granted_by  the founder's auth user id. Kept as a bare uuid, not a foreign
--             key: the record of who opened /call to someone should outlive
--             the founder's account row.
-- label       optional, the founder's own note ("Ana, the Lisbon client").
-- expires_at  defaults to 24 hours. The app offers 2 h / 24 h / 7 d.
-- revoked_at  set by Revoke, and by a re-grant to the same address (the new
--             row replaces the old one rather than stacking on it).
--
-- ── Who can read and change it ─────────────────────────────────────────────
-- RLS on, and NO policies: nothing reaches this table through the browser's
-- key, in either direction. The server reads and writes it with the service
-- role, after checking the caller is a founder (app/api/call/grants) or
-- matching the caller's own validated email (the /api/call/* gates).
--
-- ── Retention ──────────────────────────────────────────────────────────────
-- Rows are kept after they expire or are revoked — it is the record of who
-- was given access and when. They hold an email address, so they belong in
-- the same account-deletion sweep as everything else keyed on one.
--
-- ── Applying it ────────────────────────────────────────────────────────────
-- NOT applied by the PR that added it. Until it is, every read in
-- lib/call/grantStore.ts answers "no grant": founders and the env allowlist
-- work exactly as before, and the founder panel says the table is missing.
-- Idempotent: safe to run twice.

create table if not exists public.call_access_grants (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  granted_by  uuid not null,
  label       text,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '24 hours'),
  revoked_at  timestamptz,
  constraint call_access_grants_email_normalized
    check (email = lower(btrim(email)) and char_length(email) between 3 and 320),
  constraint call_access_grants_label_len
    check (label is null or char_length(label) <= 80)
);

-- What every /call gate asks: "is there a live grant for this address?"
create index if not exists call_access_grants_live
  on public.call_access_grants (email, expires_at)
  where revoked_at is null;

alter table public.call_access_grants enable row level security;
revoke all on public.call_access_grants from anon, authenticated;

-- "Does this address already have a TAOS account?" — asked once, when a
-- founder grants, to decide whether to tell them the client still has to sign
-- up. auth.users is not reachable through the API, so this is the narrow way
-- in: one boolean, service role only.
create or replace function public.call_grant_account_exists(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u where lower(u.email) = lower(btrim(p_email))
  );
$$;

revoke all on function public.call_grant_account_exists(text) from public, anon, authenticated;
grant execute on function public.call_grant_account_exists(text) to service_role;
