-- "Report this result" in TAOS Dictate (Tom, 2026-12-26).
--
-- Google Play asks apps that write text with AI for a way to report a bad
-- result without leaving the app. One row per report: which screen, why, and
-- the text the person chose to send. Nothing is sent unless they tap Send.
-- Written and read only with the service role; deleted with the account.

create table if not exists public.dictate_reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  screen      text not null check (screen in ('speak', 'decoder', 'live')),
  reason      text not null check (reason in ('offensive', 'wrong', 'other')),
  body        text not null check (char_length(body) between 1 and 6000)
);

comment on table public.dictate_reports is
  'TAOS Dictate results people chose to report, with the reported text. Service role only.';

create index if not exists dictate_reports_user_idx on public.dictate_reports (user_id, created_at desc);

alter table public.dictate_reports enable row level security;
revoke all on public.dictate_reports from anon, authenticated;
