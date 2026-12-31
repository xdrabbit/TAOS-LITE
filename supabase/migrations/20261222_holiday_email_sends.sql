-- The 12 Days of TAOS emails (2026-12-22): one row per person per email
-- SENT, so a re-run of the cron never mails anyone twice.
--
-- OPTIONAL. lib/email/holiday.ts works without it: Resend's idempotency key
-- (taos-holiday-<kind>-<uid>) already stops a second send within 24 hours,
-- and each email is due on one Taos day only. With this table the guard is
-- also in our own database, permanent, and visible. Without it the run logs
-- `ledger=0` and carries on.
--
-- Holds no address and no content: a uuid, which email, when, and the
-- provider's message id (for matching a bounce). Service role only: RLS on,
-- no policies. Deleted with the account.
--
-- NOT applied by the PR that added it. Idempotent: safe to run twice.

create table if not exists public.holiday_email_sends (
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null,
  sent_at    timestamptz not null default now(),
  message_id text,
  primary key (user_id, kind),
  constraint holiday_email_sends_kind check (char_length(kind) between 1 and 32)
);

alter table public.holiday_email_sends enable row level security;
revoke all on public.holiday_email_sends from anon, authenticated;
