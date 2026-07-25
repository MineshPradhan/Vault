-- ============================================================
--  VAULT — database setup
--  Paste this whole file into Supabase → SQL Editor → Run.
--  Safe to run more than once.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Tables
-- ------------------------------------------------------------
create table if not exists public.topics (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  topic_id   uuid references public.topics(id) on delete cascade,
  title      text not null check (char_length(trim(title)) between 1 and 200),
  note       text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.files (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  item_id    uuid not null references public.items(id) on delete cascade,
  name       text not null,
  path       text not null,
  size       bigint not null default 0,
  mime       text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists topics_user_idx on public.topics(user_id);
create index if not exists items_user_idx  on public.items(user_id);
create index if not exists items_topic_idx on public.items(topic_id);
create index if not exists files_item_idx  on public.files(item_id);

-- ------------------------------------------------------------
-- 2. Grants
--    Projects created on or after 30 May 2026 no longer expose
--    new tables to the API automatically, so this is required.
--    Only "authenticated" gets access — signed-out visitors get nothing.
-- ------------------------------------------------------------
grant select, insert, update, delete on public.topics to authenticated;
grant select, insert, update, delete on public.items  to authenticated;
grant select, insert, update, delete on public.files  to authenticated;

-- ------------------------------------------------------------
-- 3. Row level security — every row is scoped to its owner
-- ------------------------------------------------------------
alter table public.topics enable row level security;
alter table public.items  enable row level security;
alter table public.files  enable row level security;

drop policy if exists "own topics" on public.topics;
create policy "own topics" on public.topics
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "own items" on public.items;
create policy "own items" on public.items
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "own files" on public.files;
create policy "own files" on public.files
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ------------------------------------------------------------
-- 4. Storage bucket for the actual files (private)
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('vault', 'vault', false)
on conflict (id) do nothing;

-- Files live at  <your-user-id>/<item-id>/<filename>,
-- so the first folder in the path is what these policies check.
drop policy if exists "vault read own"   on storage.objects;
drop policy if exists "vault write own"  on storage.objects;
drop policy if exists "vault update own" on storage.objects;
drop policy if exists "vault delete own" on storage.objects;

create policy "vault read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'vault' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "vault write own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'vault' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "vault update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'vault' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "vault delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'vault' and (storage.foldername(name))[1] = auth.uid()::text);

-- Done. If section 4 raises "must be owner of table objects", create the
-- bucket named "vault" (private) under Storage in the dashboard and add the
-- same four policies there under Storage → Policies.
