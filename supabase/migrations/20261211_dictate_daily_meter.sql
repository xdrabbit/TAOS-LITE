-- The free daily allowance for TAOS Dictate (2026-12-11).
--
-- Tom, 2026-12-11: open the app to everyone, with so much free per day. The
-- allowance is counted in SECONDS of speech (what transcription costs) and in
-- TEXT requests (re-style, Decoder, notes: cheap, capped only against abuse).
-- One row per person per UTC day. No words, no email: a uuid, a date, two
-- numbers. Deleted with the account.
--
-- `dictate_charge` is the only writer. It checks and adds in one statement
-- under a row lock, so two requests at once cannot both slip under the limit.
-- Exempt callers (founders, named testers) are counted but never refused, and
-- are left out of the all-users total that the safety switch compares.

create table if not exists public.dictate_usage (
  user_id  uuid not null references auth.users(id) on delete cascade,
  day      date not null,
  seconds  integer not null default 0,
  texts    integer not null default 0,
  exempt   boolean not null default false,
  primary key (user_id, day)
);

comment on table public.dictate_usage is
  'TAOS Dictate free daily allowance: seconds of audio and text requests per user per UTC day. '
  'No content. Written only by dictate_charge with the service role.';

create index if not exists dictate_usage_day_idx on public.dictate_usage (day) where not exempt;

alter table public.dictate_usage enable row level security;
revoke all on public.dictate_usage from anon, authenticated;

-- The all-users total for the day, kept alongside so the safety switch is one
-- row read rather than a sum over everyone.
create table if not exists public.dictate_usage_total (
  day      date primary key,
  seconds  integer not null default 0
);
alter table public.dictate_usage_total enable row level security;
revoke all on public.dictate_usage_total from anon, authenticated;

create or replace function public.dictate_charge(
  p_user        uuid,
  p_seconds     integer,
  p_texts       integer,
  p_exempt      boolean,
  p_max_seconds integer,
  p_max_texts   integer,
  p_max_total   integer
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  d      date := (now() at time zone 'utc')::date;
  u      public.dictate_usage;
  total  integer;
begin
  insert into public.dictate_usage (user_id, day, exempt) values (p_user, d, p_exempt)
    on conflict (user_id, day) do nothing;
  select * into u from public.dictate_usage where user_id = p_user and day = d for update;

  if not p_exempt then
    if p_seconds > 0 and u.seconds + p_seconds > p_max_seconds then
      return jsonb_build_object('ok', false, 'reason', 'seconds', 'seconds', u.seconds, 'texts', u.texts);
    end if;
    if p_texts > 0 and u.texts + p_texts > p_max_texts then
      return jsonb_build_object('ok', false, 'reason', 'texts', 'seconds', u.seconds, 'texts', u.texts);
    end if;
    if p_seconds > 0 then
      insert into public.dictate_usage_total (day) values (d) on conflict (day) do nothing;
      select seconds into total from public.dictate_usage_total where day = d for update;
      if total + p_seconds > p_max_total then
        return jsonb_build_object('ok', false, 'reason', 'busy', 'seconds', u.seconds, 'texts', u.texts);
      end if;
      update public.dictate_usage_total set seconds = seconds + p_seconds where day = d;
    end if;
  end if;

  update public.dictate_usage
     set seconds = seconds + greatest(p_seconds, 0),
         texts   = texts + greatest(p_texts, 0),
         exempt  = p_exempt
   where user_id = p_user and day = d
   returning * into u;
  return jsonb_build_object('ok', true, 'seconds', u.seconds, 'texts', u.texts);
end;
$$;

revoke all on function public.dictate_charge(uuid, integer, integer, boolean, integer, integer, integer) from public, anon, authenticated;
