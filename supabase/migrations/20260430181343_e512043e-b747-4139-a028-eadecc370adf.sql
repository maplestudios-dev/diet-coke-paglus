-- Add calories + barcode columns to cans
ALTER TABLE public.cans ADD COLUMN IF NOT EXISTS calories integer NOT NULL DEFAULT 0;
ALTER TABLE public.cans ADD COLUMN IF NOT EXISTS barcode text;

CREATE INDEX IF NOT EXISTS cans_logged_at_idx ON public.cans(logged_at DESC);
CREATE INDEX IF NOT EXISTS cans_user_logged_at_idx ON public.cans(user_id, logged_at DESC);

-- Monthly leaderboard RPC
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
    p.user_id, p.display_name, p.handle, p.city, p.avatar_url,
    COALESCE(t.total_cans, 0) AS total_cans,
    COALESCE(t.total_calories, 0) AS total_calories,
    COALESCE(t.active_days, 0) AS active_days,
    t.last_logged_at
  FROM public.profiles p
  JOIN totals t ON t.user_id = p.user_id
  WHERE (_city IS NULL OR _city = '' OR p.city = _city)
  ORDER BY total_cans DESC NULLS LAST, total_calories DESC NULLS LAST, last_logged_at DESC NULLS LAST
  LIMIT 100;
$$;

-- My month summary RPC
CREATE OR REPLACE FUNCTION public.my_month_summary()
RETURNS TABLE (
  total_cans bigint,
  total_calories bigint,
  active_days int,
  rank int
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH bounds AS (
    SELECT date_trunc('month', now()) AS start_at,
           (date_trunc('month', now()) + interval '1 month') AS end_at
  ),
  by_user AS (
    SELECT c.user_id,
           SUM(c.count)::bigint AS total_cans,
           SUM(c.calories)::bigint AS total_calories,
           COUNT(DISTINCT date_trunc('day', c.logged_at))::int AS active_days
    FROM public.cans c, bounds b
    WHERE c.logged_at >= b.start_at AND c.logged_at < b.end_at
    GROUP BY c.user_id
  ),
  ranked AS (
    SELECT user_id, total_cans, total_calories, active_days,
           RANK() OVER (ORDER BY total_cans DESC, total_calories DESC) AS rank
    FROM by_user
  )
  SELECT COALESCE(r.total_cans, 0), COALESCE(r.total_calories, 0),
         COALESCE(r.active_days, 0), COALESCE(r.rank, 0)::int
  FROM ranked r
  WHERE r.user_id = auth.uid()
  UNION ALL
  SELECT 0::bigint, 0::bigint, 0, 0
  WHERE NOT EXISTS (SELECT 1 FROM ranked WHERE user_id = auth.uid())
  LIMIT 1;
$$;