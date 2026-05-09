-- ============================================================
-- UNIFY LEADERBOARD IDENTITY
-- Migrates leaderboard_by_city from legacy public.profiles
-- to the new public.device_identities table.
-- ============================================================

create or replace function public.leaderboard_by_city(_city text default null)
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
    di.username as display_name,
    di.username as handle,
    di.city,
    null as avatar_url,
    coalesce(t.total_cans, 0) as total_cans,
    coalesce(t.days_active, 0) as streak_days,
    t.last_logged_at
  from public.device_identities di
  join totals t on t.user_id = di.user_id -- Join to only show users who have logged at least one can
  where di.user_id is not null
    and (_city is null or _city = '' or lower(di.city) = lower(_city))
  order by total_cans desc nulls last, last_logged_at desc nulls last
  limit 50;
$$;
