-- Profile bio
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bio text;

-- Add 'barcode' to can_source enum if missing
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'barcode' AND enumtypid = 'public.can_source'::regtype) THEN
    ALTER TYPE public.can_source ADD VALUE 'barcode';
  END IF;
END $$;

-- Kudos table
CREATE TABLE IF NOT EXISTS public.kudos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  can_id uuid NOT NULL REFERENCES public.cans(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (can_id, user_id)
);
ALTER TABLE public.kudos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "kudos viewable by everyone" ON public.kudos FOR SELECT USING (true);
CREATE POLICY "users can add their own kudos" ON public.kudos FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users can remove their own kudos" ON public.kudos FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS kudos_can_id_idx ON public.kudos(can_id);
CREATE INDEX IF NOT EXISTS kudos_user_id_idx ON public.kudos(user_id);

-- Follows table
CREATE TABLE IF NOT EXISTS public.follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid NOT NULL,
  followee_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (follower_id, followee_id),
  CHECK (follower_id <> followee_id)
);
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "follows viewable by everyone" ON public.follows FOR SELECT USING (true);
CREATE POLICY "users can follow" ON public.follows FOR INSERT WITH CHECK (auth.uid() = follower_id);
CREATE POLICY "users can unfollow" ON public.follows FOR DELETE USING (auth.uid() = follower_id);

CREATE INDEX IF NOT EXISTS follows_follower_idx ON public.follows(follower_id);
CREATE INDEX IF NOT EXISTS follows_followee_idx ON public.follows(followee_id);

-- Allow public read of cans for activity feed (was previously self-only)
DROP POLICY IF EXISTS "cans viewable by everyone" ON public.cans;
CREATE POLICY "cans viewable by everyone" ON public.cans FOR SELECT USING (true);

-- Activity feed RPC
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
    c.id, c.user_id, p.display_name, p.handle, p.city, p.avatar_url,
    c.count, c.source, c.image_path, c.logged_at,
    COALESCE((SELECT count(*) FROM public.kudos k WHERE k.can_id = c.id), 0)::bigint
  FROM public.cans c
  JOIN public.profiles p ON p.user_id = c.user_id
  ORDER BY c.logged_at DESC
  LIMIT _limit;
$$;

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.cans;
ALTER PUBLICATION supabase_realtime ADD TABLE public.kudos;