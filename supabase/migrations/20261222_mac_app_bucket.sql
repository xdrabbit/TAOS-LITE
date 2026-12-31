-- The TAOS Mac app zip (lib/macApp.ts). Private: the only way in is a signed
-- URL from GET /api/mac-download, which needs a signed-in account.
insert into storage.buckets (id, name, public, file_size_limit)
values ('mac-app', 'mac-app', false, 104857600)
on conflict (id) do nothing;
