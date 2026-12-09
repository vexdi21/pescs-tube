-- PesCs Tube — схема для Supabase.
-- Supabase → SQL Editor → New query → вставить целиком → Run.
-- Скрипт можно запускать повторно: таблицы создаются if not exists,
-- политики и функция перезаписываются.

-- Видео
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text not null,
  author_id uuid references auth.users(id) on delete cascade,
  description text default '',
  tags text[] default '{}',
  duration text default '',
  thumb text default '',
  vk_oid text,
  vk_id text,
  vk_hash text,
  views integer default 0,
  created_at timestamptz default now()
);

-- Реакции: 1 = нравится, -1 = нет
create table if not exists public.reactions (
  video_id uuid references public.videos(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz default now(),
  primary key (video_id, user_id)
);

-- Комментарии
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  video_id uuid references public.videos(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  text text not null,
  created_at timestamptz default now()
);

-- Посмотреть позже
create table if not exists public.watch_later (
  video_id uuid references public.videos(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (video_id, user_id)
);

-- Счётчик просмотров (чтобы любой мог увеличить только его)
create or replace function public.bump_views(vid uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.videos set views = views + 1 where id = vid;
$$;

grant execute on function public.bump_views(uuid) to anon, authenticated;

-- Доступ
alter table public.videos enable row level security;
alter table public.reactions enable row level security;
alter table public.comments enable row level security;
alter table public.watch_later enable row level security;

-- Чтобы скрипт можно было запускать повторно
drop policy if exists "videos read" on public.videos;
drop policy if exists "videos insert" on public.videos;
drop policy if exists "videos update" on public.videos;
drop policy if exists "videos delete" on public.videos;
drop policy if exists "reactions read" on public.reactions;
drop policy if exists "reactions insert" on public.reactions;
drop policy if exists "reactions update" on public.reactions;
drop policy if exists "reactions delete" on public.reactions;
drop policy if exists "comments read" on public.comments;
drop policy if exists "comments insert" on public.comments;
drop policy if exists "comments delete" on public.comments;
drop policy if exists "later read" on public.watch_later;
drop policy if exists "later insert" on public.watch_later;
drop policy if exists "later delete" on public.watch_later;

create policy "videos read" on public.videos
  for select using (true);
create policy "videos insert" on public.videos
  for insert to authenticated with check (auth.uid() = author_id);
create policy "videos update" on public.videos
  for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);
create policy "videos delete" on public.videos
  for delete to authenticated using (auth.uid() = author_id);

create policy "reactions read" on public.reactions
  for select using (true);
create policy "reactions insert" on public.reactions
  for insert to authenticated with check (auth.uid() = user_id);
create policy "reactions update" on public.reactions
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "reactions delete" on public.reactions
  for delete to authenticated using (auth.uid() = user_id);

create policy "comments read" on public.comments
  for select using (true);
create policy "comments insert" on public.comments
  for insert to authenticated with check (auth.uid() = user_id);
create policy "comments delete" on public.comments
  for delete to authenticated using (auth.uid() = user_id);

create policy "later read" on public.watch_later
  for select to authenticated using (auth.uid() = user_id);
create policy "later insert" on public.watch_later
  for insert to authenticated with check (auth.uid() = user_id);
create policy "later delete" on public.watch_later
  for delete to authenticated using (auth.uid() = user_id);
