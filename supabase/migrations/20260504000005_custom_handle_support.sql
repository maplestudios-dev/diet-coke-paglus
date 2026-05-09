-- ============================================================
-- ALLOW CUSTOM HANDLES
-- Adds an RPC to update a device's username/handle.
-- Also updates the initial generation logic to be cleaner.
-- ============================================================

-- 1. Redefine upsert_device_identity to remove 'fizz_' prefix (as user requested)
-- and make it look more premium.
create or replace function public.upsert_device_identity(p_device_id text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing_user_id uuid;
  v_existing_username text;
  v_existing_city text;
  v_existing_consent_camera boolean;
  v_username text;
  v_suffix int;
  v_attempts int := 0;
  v_adj text[] := array['cold', 'bold', 'dark', 'wild', 'lite', 'zero', 'pure', 'mega', 'cool', 'fast', 'slow', 'deep', 'high', 'low', 'peak', 'base', 'neon', 'iron', 'gold', 'vibe', 'rare', 'silk', 'hype', 'flex'];
  v_noun text[] := array['sip', 'can', 'fizz', 'cola', 'diet', 'cult', 'wolf', 'hawk', 'edge', 'peak', 'core', 'byte', 'soul', 'myth', 'aura', 'node', 'link', 'flow', 'grid', 'pulse', 'spark', 'shift'];
begin
  -- Check for existing device
  select user_id, username, city, consent_camera
  into v_existing_user_id, v_existing_username, v_existing_city, v_existing_consent_camera
  from public.device_identities
  where device_id = p_device_id;

  if found then
    update public.device_identities
    set last_seen_at = now(),
        visit_count = visit_count + 1
    where device_id = p_device_id;

    return json_build_object(
      'username',       v_existing_username,
      'user_id',        v_existing_user_id,
      'is_new',         false,
      'consent_camera', coalesce(v_existing_consent_camera, false),
      'city',           v_existing_city
    );
  end if;

  -- ── NEW device — generate collision-free username ─────────
  loop
    v_suffix   := floor(random() * 9000 + 1000)::int;
    -- Removing 'fizz_' as per user feedback
    v_username := v_adj[1 + floor(random() * array_length(v_adj, 1))::int]
      || '_'
      || v_noun[1 + floor(random() * array_length(v_noun, 1))::int]
      || '_'
      || v_suffix::text;

    exit when not exists (
      select 1 from public.device_identities where username = v_username
    );

    v_attempts := v_attempts + 1;
    if v_attempts > 50 then
      v_username := 'drinker_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
      exit;
    end if;
  end loop;

  insert into public.device_identities (device_id, username)
  values (p_device_id, v_username);

  return json_build_object(
    'username',       v_username,
    'user_id',        null,
    'is_new',         true,
    'consent_camera', false
  );
end;
$$;

-- 2. New RPC to allow manual handle choice
create or replace function public.update_device_handle(
  p_device_id  text,
  p_new_handle text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sanitized text;
begin
  -- Sanitize: lower case, remove special chars except underscores
  v_sanitized := lower(regexp_replace(p_new_handle, '[^a-zA-Z0-9_]', '', 'g'));

  if length(v_sanitized) < 3 then
    return json_build_object('success', false, 'error', 'Handle must be at least 3 characters.');
  end if;

  if exists (select 1 from public.device_identities where lower(username) = v_sanitized and device_id != p_device_id) then
    return json_build_object('success', false, 'error', 'Handle already taken.');
  end if;

  update public.device_identities
  set username = v_sanitized
  where device_id = p_device_id;

  return json_build_object('success', true, 'username', v_sanitized);
end;
$$;
