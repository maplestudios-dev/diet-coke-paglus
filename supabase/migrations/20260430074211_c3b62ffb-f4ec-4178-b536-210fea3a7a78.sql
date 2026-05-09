
-- Set search_path on trigger function
CREATE OR REPLACE FUNCTION public.enforce_waitlist_cap()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (SELECT COUNT(*) FROM public.waitlist) >= 100 THEN
    RAISE EXCEPTION 'Waitlist is full (100/100 spots taken)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

-- Replace permissive INSERT policy with one that requires a valid-looking email
DROP POLICY IF EXISTS "anyone can join waitlist" ON public.waitlist;
CREATE POLICY "anyone can join waitlist"
  ON public.waitlist
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    email IS NOT NULL
    AND length(email) BETWEEN 5 AND 255
    AND email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
  );

-- Lock down the count function — make it SECURITY INVOKER and grant a read-count helper instead
DROP FUNCTION IF EXISTS public.waitlist_count();

-- Use a tiny SECURITY DEFINER fn but only expose total count (no row data leak), restrict execute
CREATE OR REPLACE FUNCTION public.waitlist_count()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*)::int FROM public.waitlist;
$$;

REVOKE ALL ON FUNCTION public.waitlist_count() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.waitlist_count() TO anon, authenticated;
