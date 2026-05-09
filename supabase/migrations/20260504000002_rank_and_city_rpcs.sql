-- ============================================================
-- Save city from onboarding to device_identities
-- ============================================================
create or replace function public.save_device_city(
  p_device_id text,
  p_city      text
)
returns void
language sql
security definer
set search_path = public
as $$
  update public.device_identities
  set city = p_city
  where device_id = p_device_id;
$$;

-- ============================================================
-- Get user's national rank + city rank + total cans this month
-- ============================================================
create or replace function public.get_my_rank(p_device_id text)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user_id   uuid;
  v_username  text;
  v_city      text;
  v_nat_rank  integer;
  v_city_rank integer;
  v_cans      integer;
begin
  select user_id, username, city
  into v_user_id, v_username, v_city
  from public.device_identities
  where device_id = p_device_id;

  if v_user_id is null then
    return json_build_object('rank_national', null, 'rank_city', null, 'cans_month', 0, 'city', v_city);
  end if;

  -- Total cans this calendar month
  select coalesce(sum(count), 0)::integer
  into v_cans
  from public.cans
  where user_id = v_user_id
    and date_trunc('month', logged_at) = date_trunc('month', now());

  -- National rank
  select count(*) + 1
  into v_nat_rank
  from (
    select user_id, sum(count) as total
    from public.cans
    where date_trunc('month', logged_at) = date_trunc('month', now())
    group by user_id
    having sum(count) > v_cans
  ) x;

  -- City rank (only if city known)
  if v_city is not null then
    select count(*) + 1
    into v_city_rank
    from (
      select di.user_id, sum(c.count) as total
      from public.cans c
      join public.device_identities di on di.user_id = c.user_id
      where di.city = v_city
        and date_trunc('month', c.logged_at) = date_trunc('month', now())
      group by di.user_id
      having sum(c.count) > v_cans
    ) x;
  end if;

  return json_build_object(
    'rank_national', v_nat_rank,
    'rank_city',     v_city_rank,
    'cans_month',    v_cans,
    'city',          v_city,
    'username',      v_username
  );
end;
$$;

-- ============================================================
-- Total cans ever logged (for the hero live counter)
-- ============================================================
create or replace function public.total_cans_logged()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(count), 0)::integer from public.cans;
$$;
