-- 2026-12-04: deleting an account no longer deletes the OTHER person's side
-- of a chat. Tom: "If they shared a conversation with somebody, they shared a
-- conversation. We can't delete both sides."
--
-- Before: taos_lite_chat_purge_trg deleted every thread the person was in,
-- and sender_id ON DELETE CASCADE deleted their messages — so the partner
-- lost the whole conversation, their own words included.
--
-- After:
--   * A thread nobody else is in is deleted (nothing left to keep). Its voice
--     files are removed first by lib/account/deleteAccount.ts.
--   * A thread someone else is in stays theirs, whole — like a messaging app,
--     what was sent to them stays with them. The deleted person's messages
--     keep their text and audio with sender_id set to NULL, shown as
--     "Deleted account". The thread is stamped partner_deleted_at, and its
--     unused invites are voided, so nobody new can be let into that history.
--   * Marking messages read works for a NULL sender (IS DISTINCT FROM).

-- APPLIED to production 2026-12-04, in one transaction with these limits:
-- fail in seconds rather than wait behind a lock.
set lock_timeout = '5s';
set statement_timeout = '30s';

alter table public.taos_lite_chat_threads
  add column if not exists partner_deleted_at timestamptz;

alter table public.taos_lite_chat_messages
  alter column sender_id drop not null;
alter table public.taos_lite_chat_messages
  drop constraint if exists taos_lite_chat_messages_sender_id_fkey;
alter table public.taos_lite_chat_messages
  add constraint taos_lite_chat_messages_sender_id_fkey
  foreign key (sender_id) references auth.users(id) on delete set null;

alter policy "members mark partner messages read" on public.taos_lite_chat_messages
  using (public.taos_lite_is_chat_member(thread_id) and sender_id is distinct from auth.uid())
  with check (public.taos_lite_is_chat_member(thread_id) and sender_id is distinct from auth.uid());

create or replace function public.taos_lite_chat_purge_for_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Threads only this person is in: delete.
  delete from public.taos_lite_chat_threads t
   where exists (select 1 from public.taos_lite_chat_members m
                  where m.thread_id = t.id and m.user_id = old.id)
     and not exists (select 1 from public.taos_lite_chat_members m
                      where m.thread_id = t.id and m.user_id <> old.id);

  -- Threads someone else is in: keep, mark, and close to newcomers.
  update public.taos_lite_chat_threads t
     set partner_deleted_at = now()
   where exists (select 1 from public.taos_lite_chat_members m
                  where m.thread_id = t.id and m.user_id = old.id);

  delete from public.taos_lite_chat_invites i
   where i.accepted_at is null
     and exists (select 1 from public.taos_lite_chat_members m
                  where m.thread_id = i.thread_id and m.user_id = old.id);

  return old;
end
$$;

revoke execute on function public.taos_lite_chat_purge_for_user() from public;
revoke execute on function public.taos_lite_chat_purge_for_user() from anon, authenticated;
-- The trigger itself (taos_lite_chat_purge_trg, BEFORE DELETE ON auth.users)
-- is unchanged and picks up the new function body.
