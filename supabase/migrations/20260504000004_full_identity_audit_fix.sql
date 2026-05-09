-- ============================================================
-- MEGA IDENTITY UNIFICATION
-- Fixes ALL leaderboard and feed queries to use device_identities.
-- Adds metadata columns to device_identities if missing.
-- ============================================================

-- 1. Ensure device_identities has all needed display columns
ALTER TABLE public.device_identities ADD COLUMN IF NOT EXISTS avatar_url text;
ALTER TABLE public.device_identities ADD COLUMN IF NOT EXISTS bio text;

-- 2. Redefine activity_feed to use device_identities
CREATE OR REPLACE FUNCTION public.activity_feed(_limit int DEFAULT 50)
RETURNS TABLE (
  can_id uuid,
  user_id uuid,
  display_name text,
  handle text,
  city text,
  avatar_url text,
  count int,
  source can_source,
  image_path text,
  logged_at timestamptz,
  kudos_count bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    c.id, c.user_id, di.username as display_name, di.username as handle, di.city, di.avatar_url,
    c.count, c.source, c.image_path, c.logged_at,
    COALESCE((SELECT count(*) FROM public.kudos k WHERE k.can_id = c.id), 0)::bigint
  FROM public.cans c
  JOIN public.device_identities di ON di.user_id = c.user_id
  ORDER BY c.logged_at DESC
  LIMIT _limit;
$$;

-- 3. Redefine leaderboard_monthly to use device_identities
CREATE OR REPLACE FUNCTION public.leaderboard_monthly(_city text DEFAULT NULL, _month timestamptz DEFAULT NULL)
RETURNS TABLE (
  user_id uuid,
  display_name text,
  handle text,
  city text,
  avatar_url text,
  total_cans bigint,
  total_calories bigint,
  active_days int,
  last_logged_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH bounds AS (
    SELECT
      date_trunc('month', COALESCE(_month, now())) AS start_at,
      (date_trunc('month', COALESCE(_month, now())) + interval '1 month') AS end_at
  ),
  totals AS (
    SELECT
      c.user_id,
      SUM(c.count)::bigint AS total_cans,
      SUM(c.calories)::bigint AS total_calories,
      COUNT(DISTINCT date_trunc('day', c.logged_at))::int AS active_days,
      MAX(c.logged_at) AS last_logged_at
    FROM public.cans c, bounds b
    WHERE c.logged_at >= b.start_at AND c.logged_at < b.end_at
    GROUP BY c.user_id
  )
  SELECT
    di.user_id, di.username as display_name, di.username as handle, di.city, di.avatar_url,
    COALESCE(t.total_cans, 0) AS total_cans,
    COALESCE(t.total_calories, 0) AS total_calories,
    COALESCE(t.active_days, 0) AS active_days,
    t.last_logged_at
  FROM public.device_identities di
  JOIN totals t ON t.user_id = di.user_id
  WHERE di.user_id IS NOT NULL
    AND (_city IS NULL OR _city = '' OR lower(di.city) = lower(_city))
  ORDER BY total_cans DESC NULLS LAST, total_calories DESC NULLS LAST, last_logged_at DESC NULLS LAST
  LIMIT 100;
$$;

-- 4. New RPC: get_member_profile
-- Returns the public profile for a handle using the new identity system.
CREATE OR REPLACE FUNCTION public.get_member_profile(p_handle text)
RETURNS json
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT json_build_object(
    'user_id',      user_id,
    'username',     username,
    'city',         city,
    'avatar_url',   avatar_url,
    'bio',          bio,
    'first_seen_at', first_seen_at
  )
  FROM public.device_identities
  WHERE lower(username) = lower(p_handle)
  LIMIT 1;
$$;
