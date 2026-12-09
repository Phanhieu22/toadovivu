-- =============================================================
-- Vivu – Supabase schema (chạy toàn bộ file này trong SQL Editor)
-- =============================================================

-- ---------- PROFILES ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  avatar_url  text,
  role        text not null default 'client' check (role in ('client', 'admin')),
  created_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Tự tạo profile khi user đăng nhập Google lần đầu
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper: user hiện tại có phải admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public" on public.profiles
  for select using (true);

drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile" on public.profiles
  for update using (auth.uid() = id or public.is_admin());

-- Không cho client tự nâng quyền
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  -- auth.uid() null = chạy từ SQL Editor / service role
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'Chỉ admin mới được đổi quyền';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------- POSTS ----------
create table if not exists public.posts (
  id             uuid primary key default gen_random_uuid(),
  author_id      uuid not null references public.profiles (id) on delete cascade,
  title          text not null default '',
  slug           text not null unique,
  excerpt        text,
  cover_url      text,
  category       text not null default 'food' check (category in ('food', 'travel')),
  province       text,
  place_name     text,
  address        text,
  content        jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  status         text not null default 'draft'
                   check (status in ('draft', 'pending', 'published', 'rejected')),
  reject_reason  text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  submitted_at   timestamptz,
  published_at   timestamptz
);

create index if not exists posts_status_published_idx on public.posts (status, published_at desc);
create index if not exists posts_author_idx on public.posts (author_id, updated_at desc);

alter table public.posts enable row level security;

drop policy if exists "read published or own or admin" on public.posts;
create policy "read published or own or admin" on public.posts
  for select using (
    status = 'published' or author_id = auth.uid() or public.is_admin()
  );

drop policy if exists "authors insert own" on public.posts;
create policy "authors insert own" on public.posts
  for insert with check (author_id = auth.uid());

drop policy if exists "authors update own or admin" on public.posts;
create policy "authors update own or admin" on public.posts
  for update using (author_id = auth.uid() or public.is_admin());

drop policy if exists "authors delete own or admin" on public.posts;
create policy "authors delete own or admin" on public.posts
  for delete using (author_id = auth.uid() or public.is_admin());

-- Quy tắc duyệt bài: chỉ admin mới được publish/reject.
-- Khi tác giả sửa bài đã đăng -> bài quay về trạng thái chờ duyệt.
create or replace function public.enforce_post_workflow()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  new.updated_at := now();

  if public.is_admin() then
    if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
      new.published_at := now();
      new.reject_reason := null;
    end if;
    return new;
  end if;

  -- client
  if tg_op = 'INSERT' then
    if new.status not in ('draft', 'pending') then
      new.status := 'draft';
    end if;
  else
    new.author_id := old.author_id;
    if new.status in ('published', 'rejected') and new.status is distinct from old.status then
      raise exception 'Chỉ admin mới được duyệt bài';
    end if;
    -- Sửa nội dung bài đã đăng => ẩn bài và cần duyệt lại
    if old.status = 'published' and new.status = 'published' then
      new.status := 'pending';
    end if;
    new.reject_reason := case when new.status = 'pending' then null else old.reject_reason end;
  end if;

  if new.status = 'pending' and (tg_op = 'INSERT' or old.status <> 'pending') then
    new.submitted_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_post_workflow on public.posts;
create trigger enforce_post_workflow
  before insert or update on public.posts
  for each row execute function public.enforce_post_workflow();

-- ---------- STORAGE (ảnh bài viết) ----------
insert into storage.buckets (id, name, public)
values ('post-images', 'post-images', true)
on conflict (id) do nothing;

drop policy if exists "public read post images" on storage.objects;
create policy "public read post images" on storage.objects
  for select using (bucket_id = 'post-images');

drop policy if exists "users upload to own folder" on storage.objects;
create policy "users upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "users delete own images" on storage.objects;
create policy "users delete own images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- CẤP QUYỀN ADMIN ----------
-- Sau khi đăng nhập lần đầu bằng Google, chạy lệnh sau (thay email của bạn):
-- update public.profiles set role = 'admin' where email = 'you@gmail.com';
