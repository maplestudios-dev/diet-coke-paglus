
-- Waitlist table (cap 100)
CREATE TABLE public.waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  name text,
  city text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

-- Public count function (used by frontend to show "X / 100 spots left")
CREATE OR REPLACE FUNCTION public.waitlist_count()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*)::int FROM public.waitlist;
$$;

-- Trigger to enforce the 100-row cap
CREATE OR REPLACE FUNCTION public.enforce_waitlist_cap()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF (SELECT COUNT(*) FROM public.waitlist) >= 100 THEN
    RAISE EXCEPTION 'Waitlist is full (100/100 spots taken)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER waitlist_cap_trigger
BEFORE INSERT ON public.waitlist
FOR EACH ROW EXECUTE FUNCTION public.enforce_waitlist_cap();

-- RLS: anyone (anon) can INSERT, nobody can SELECT/UPDATE/DELETE from client
CREATE POLICY "anyone can join waitlist"
  ON public.waitlist
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);
