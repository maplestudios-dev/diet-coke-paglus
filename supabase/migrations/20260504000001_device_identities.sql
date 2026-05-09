-- ============================================================
-- DEVICE IDENTITIES
-- Stores one row per unique device fingerprint.
-- Links to auth.users after anonymous sign-in.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.device_identities (
  id               uuid        primary key default gen_random_uuid(),
  device_id        text        not null unique,          -- SHA-256 of fingerprint
  user_id          uuid        references auth.users(id) on delete set null,
  username         text        not null unique,          -- "fizz_cold_wolf_4821"
  first_seen_at    timestamptz not null default now(),
  last_seen_at     timestamptz not null default now(),
  visit_count      integer     not null default 1,
  city             text,
  consent_camera   boolean     not null default false,
  consent_given_at timestamptz,
  ip_country       text        -- optional, filled by Edge Function from CF header
);

CREATE INDEX IF NOT EXISTS idx_device_identities_device_id on public.device_identities(device_id);
CREATE INDEX IF NOT EXISTS idx_device_identities_user_id   on public.device_identities(user_id);
CREATE INDEX IF NOT EXISTS idx_device_identities_username  on public.device_identities(username);

alter table public.device_identities enable row level security;

-- Public read
DO $$ BEGIN
  CREATE POLICY "device_identities select open"
    on public.device_identities for select
    using (true);
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- Service role only
DO $$ BEGIN
  CREATE POLICY "device_identities service role only"
    on public.device_identities for all
    using (auth.role() = 'service_role');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ============================================================
-- RPC: upsert_device_identity
-- ============================================================

create or replace function public.upsert_device_identity(p_device_id text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row     device_identities%rowtype;
  v_username text;
  v_adj     text[] := array['silver','cold','rapid','steel','bright','dark','swift','iron','bold','sharp'];
  v_noun    text[] := array['wolf','storm','can','fizz','rush','peak','blaze','edge','core','wave'];
  v_suffix  int;
  v_attempts int := 0;
begin
  select * into v_row from public.device_identities where device_id = p_device_id;
  if found then
    update public.device_identities set last_seen_at = now(), visit_count = visit_count + 1 where device_id = p_device_id;
    return json_build_object('username', v_row.username, 'user_id', v_row.user_id, 'is_new', false, 'consent_camera', v_row.consent_camera);
  end if;
  loop
    v_suffix   := floor(random() * 9000 + 1000)::int;
    v_username := 'fizz_' || v_adj[1 + floor(random() * array_length(v_adj, 1))::int] || '_' || v_noun[1 + floor(random() * array_length(v_noun, 1))::int] || '_' || v_suffix::text;
    exit when not exists (select 1 from public.device_identities where username = v_username);
    v_attempts := v_attempts + 1;
    if v_attempts > 50 then
      v_username := 'fizz_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
      exit;
    end if;
  end loop;
  insert into public.device_identities (device_id, username) values (p_device_id, v_username);
  return json_build_object('username', v_username, 'user_id', null, 'is_new', true, 'consent_camera', false);
end;
$$;

-- link_device_to_user
create or replace function public.link_device_to_user(p_device_id text, p_user_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.device_identities set user_id = p_user_id where device_id = p_device_id and (user_id is null or user_id = p_user_id);
$$;

-- find_device_by_username
create or replace function public.find_device_by_username(p_username text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('device_id', device_id, 'username', username, 'user_id', user_id, 'found', true)
  from public.device_identities where lower(username) = lower(p_username) limit 1;
$$;

-- record_camera_consent
create or replace function public.record_camera_consent(p_device_id text)
returns void language sql security definer set search_path = public as $$
  update public.device_identities set consent_camera = true, consent_given_at = now() where device_id = p_device_id;
$$;

-- waitlist_count
create or replace function public.waitlist_count()
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.device_identities;
$$;
