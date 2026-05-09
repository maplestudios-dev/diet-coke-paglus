
-- 1. Explicit admin-only SELECT policy on waitlist (PII)
CREATE POLICY "admins can view waitlist"
ON public.waitlist FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 2. Owner-scoped UPDATE/DELETE on cans
CREATE POLICY "users can update their own cans"
ON public.cans FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "users can delete their own cans"
ON public.cans FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- 3. Lock down internal-only SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon, public;
-- has_role stays callable by authenticated since it's used in policies/UI checks
