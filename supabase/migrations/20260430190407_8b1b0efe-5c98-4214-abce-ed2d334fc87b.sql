-- 1. Drop overly permissive public SELECT on cans
DROP POLICY IF EXISTS "cans viewable by everyone" ON public.cans;

-- The owner-scoped "users can view their own cans" policy remains.
-- Public feed/leaderboard data flows through SECURITY DEFINER functions
-- (activity_feed, leaderboard_by_city, leaderboard_monthly) which already
-- expose only the necessary aggregate fields.

-- 2. Add UPDATE policy on can-scans storage bucket (owner-scoped)
CREATE POLICY "Users can update their own can-scan files"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'can-scans'
  AND (auth.uid())::text = (storage.foldername(name))[1]
)
WITH CHECK (
  bucket_id = 'can-scans'
  AND (auth.uid())::text = (storage.foldername(name))[1]
);