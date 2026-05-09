-- ============================================================
-- ADD DISPLAY NAME SUPPORT
-- Allows users to have a handle (@username) and a separate 
-- display name (e.g. "John Doe").
-- ============================================================

-- 1. Add column to device_identities
ALTER TABLE public.device_identities ADD COLUMN IF NOT EXISTS display_name text;

-- 2. Update activity_feed to use display_name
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
    c.id, c.user_id, 
    COALESCE(di.display_name, di.username) as display_name, 
    di.username as handle, 
    di.city, di.avatar_url,
    c.count, c.source, c.image_path, c.logged_at,
    COALESCE((SELECT count(*) FROM public.kudos k WHERE k.can_id = c.id), 0)::bigint
  FROM public.cans c
  JOIN public.device_identities di ON di.user_id = c.user_id
  ORDER BY c.logged_at DESC
  LIMIT _limit;
$$;

-- 3. Update leaderboard_monthly to use display_name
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
    di.user_id, 
    COALESCE(di.display_name, di.username) as display_name, 
    di.username as handle, 
    di.city, di.avatar_url,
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

-- 4. Update leaderboard_by_city to use display_name
CREATE OR REPLACE FUNCTION public.leaderboard_by_city(_city text default null)
returns table (
  user_id uuid,
  display_name text,
  handle text,
  city text,
  avatar_url text,
  total_cans bigint,
  streak_days integer,
  last_logged_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  with totals as (
    select
      c.user_id,
      sum(c.count)::bigint as total_cans,
      max(c.logged_at) as last_logged_at,
      count(distinct date_trunc('day', c.logged_at))::int as days_active
    from public.cans c
    group by c.user_id
  )
  select
    di.user_id,
    COALESCE(di.display_name, di.username) as display_name,
    di.username as handle,
    di.city,
    di.avatar_url,
    coalesce(t.total_cans, 0) as total_cans,
    coalesce(t.days_active, 0) as streak_days,
    t.last_logged_at
  from public.device_identities di
  join totals t on t.user_id = di.user_id
  where di.user_id is not null
    and (_city is null or _city = '' or lower(di.city) = lower(_city))
  order by total_cans desc nulls last, last_logged_at desc nulls last
  limit 50;
$$;

-- 5. Update get_member_profile to use display_name
CREATE OR REPLACE FUNCTION public.get_member_profile(p_handle text)
RETURNS json
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT json_build_object(
    'user_id',      user_id,
    'handle',       username,
    'display_name', COALESCE(display_name, username),
    'city',         city,
    'avatar_url',   avatar_url,
    'bio',          bio,
    'first_seen_at', first_seen_at
  )
  FROM public.device_identities
  WHERE lower(username) = lower(p_handle)
  LIMIT 1;
$$;
