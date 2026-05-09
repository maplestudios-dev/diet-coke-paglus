-- ============================================================
-- 1. ENUMS
-- ============================================================
DO $$ BEGIN
    CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE public.can_source AS ENUM ('manual', 'scan', 'ai_count', 'barcode');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ============================================================
-- 2. PROFILES
-- ============================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text,
  handle text unique,
  city text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

DO $$ BEGIN
  CREATE POLICY "profiles are viewable by everyone" on public.profiles for select using (true);
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE POLICY "users can insert their own profile" on public.profiles for insert with check (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE POLICY "users can update their own profile" on public.profiles for update using (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ============================================================
-- 3. USER ROLES
-- ============================================================
CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

DO $$ BEGIN
  CREATE POLICY "user roles viewable by self or admin" on public.user_roles for select using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'));
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ============================================================
-- 4. CANS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.cans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  count integer not null check (count > 0 and count <= 200),
  source can_source not null default 'manual',
  image_path text,
  calories integer default 0,
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

CREATE INDEX IF NOT EXISTS idx_cans_user_id on public.cans(user_id);
CREATE INDEX IF NOT EXISTS idx_cans_logged_at on public.cans(logged_at desc);

alter table public.cans enable row level security;

DO $$ BEGIN
  CREATE POLICY "users can view their own cans" on public.cans for select using (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE POLICY "users can insert their own cans" on public.cans for insert with check (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ============================================================
-- 5. UPDATED_AT TRIGGER
-- ============================================================
create or replace function public.update_updated_at_column()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

DO $$ BEGIN
  CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ============================================================
-- 6. AUTO-CREATE PROFILE ON SIGNUP
-- ============================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_handle text; v_base text; v_suffix int := 0;
begin
  v_base := lower(regexp_replace(coalesce(new.raw_user_meta_data->>'preferred_username', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), '[^a-z0-9]', '', 'g'));
  if v_base is null or length(v_base) < 3 then v_base := 'fizz' || substr(replace(new.id::text, '-', ''), 1, 6); end if;
  v_handle := v_base;
  while exists (select 1 from public.profiles where handle = v_handle) loop v_suffix := v_suffix + 1; v_handle := v_base || v_suffix::text; end loop;
  insert into public.profiles (user_id, display_name, handle, avatar_url) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', v_base), v_handle, new.raw_user_meta_data->>'avatar_url');
  return new;
end;
$$;

DO $$ BEGIN
  CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ============================================================
-- 7. LEADERBOARD RPCs
-- ============================================================
create or replace function public.leaderboard_by_city(_city text default null)
returns table (user_id uuid, display_name text, handle text, city text, avatar_url text, total_cans bigint, streak_days integer, last_logged_at timestamptz)
language sql stable security definer set search_path = public as $$
  with totals as (select c.user_id, sum(c.count)::bigint as total_cans, max(c.logged_at) as last_logged_at, count(distinct date_trunc('day', c.logged_at))::int as days_active from public.cans c group by c.user_id)
  select p.user_id, p.display_name, p.handle, p.city, p.avatar_url, coalesce(t.total_cans, 0) as total_cans, coalesce(t.days_active, 0) as streak_days, t.last_logged_at from public.profiles p left join totals t on t.user_id = p.user_id where (_city is null or _city = '' or p.city = _city) order by total_cans desc nulls last, last_logged_at desc nulls last limit 50;
$$;

create or replace function public.my_can_total()
returns bigint language sql stable security definer set search_path = public as $$
  select coalesce(sum(count), 0)::bigint from public.cans where user_id = auth.uid();
$$;

-- ============================================================
-- 8. STORAGE
-- ============================================================
insert into storage.buckets (id, name, public) values ('can-scans', 'can-scans', false) on conflict (id) do nothing;

DO $$ BEGIN
  CREATE POLICY "users can view their own can scans" on storage.objects for select using (bucket_id = 'can-scans' and auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE POLICY "users can upload their own can scans" on storage.objects for insert with check (bucket_id = 'can-scans' and auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE POLICY "users can delete their own can scans" on storage.objects for delete using (bucket_id = 'can-scans' and auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN null; END $$;
