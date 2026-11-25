-- ALHANA MOTORS: statistics for the manager's Home page (visitors, sales, previous-period comparison).
-- Apply once, after 20261123000000_vehicle_order_and_employees.sql, in the project's own Supabase SQL Editor. Safe to re-run.
-- Sales source for now: vehicles whose status is 'sold'. The sale date is recorded automatically
-- (vehicles.sold_at) the moment the status becomes 'sold'. A dedicated Transactions section can replace this later.

begin;

-- ---------------------------------------------------------------------------
-- 1) Sale date, filled automatically when a vehicle becomes sold, cleared if it stops being sold.
-- ---------------------------------------------------------------------------
alter table public.vehicles add column if not exists sold_at timestamptz;
create index if not exists vehicles_sold_at_idx on public.vehicles (sold_at desc) where sold_at is not null;

create or replace function public.vehicles_track_sold_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'sold' then
    if tg_op = 'INSERT' or old.status is distinct from 'sold' then
      new.sold_at := coalesce(new.sold_at, now());
    end if;
  else
    new.sold_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists vehicles_track_sold_at on public.vehicles;
create trigger vehicles_track_sold_at
before insert or update of status on public.vehicles
for each row execute function public.vehicles_track_sold_at();

-- Vehicles already marked sold before this migration: use their last update as the sale date.
update public.vehicles set sold_at = updated_at where status = 'sold' and sold_at is null;

-- ---------------------------------------------------------------------------
-- 2) Helpers used only by get_home_stats (not callable by website visitors or the browser).
-- ---------------------------------------------------------------------------
create or replace function public.home_traffic_summary(p_from timestamptz, p_to timestamptz)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'visits', count(*) filter (where event_type = 'page_view'),
    'unique_visitors', count(distinct browser_id) filter (where event_type = 'page_view'),
    'vehicle_views', count(*) filter (where event_type = 'vehicle_view'),
    'call_clicks', count(*) filter (where event_type = 'call_click'),
    'whatsapp_clicks', count(*) filter (where event_type = 'whatsapp_click')
  )
  from public.analytics_events
  where created_at >= p_from and created_at < p_to;
$$;

create or replace function public.home_sales_summary(p_from timestamptz, p_to timestamptz)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'count', count(*),
    'revenue', coalesce(sum(price_egp), 0),
    'average', coalesce(round(avg(price_egp), 2), 0)
  )
  from public.vehicles
  where status = 'sold' and sold_at >= p_from and sold_at < p_to;
$$;

revoke all on function public.home_traffic_summary(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.home_sales_summary(timestamptz, timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3) get_home_stats: one call for the whole Home page.
--    p_period: 'day' (last 24 hours), 'week' (last 7 days), 'month' (last 30 days), 'year' (last 12 months).
--    Times are Africa/Cairo. "previous_*" is the equally long period right before, for comparison.
-- ---------------------------------------------------------------------------
create or replace function public.get_home_stats(p_period text default 'week')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_period text := lower(coalesce(p_period, 'week'));
  v_now_local timestamp := now() at time zone 'Africa/Cairo';
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_start timestamp;
  v_end timestamp;
  v_len interval;
  v_step interval;
  v_grain text;
  v_from timestamptz;
  v_to timestamptz;
  v_pfrom timestamptz;
  v_trend jsonb;
  v_recent jsonb;
  v_top jsonb;
  v_sources jsonb;
  v_inventory jsonb;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if v_period = 'day' then
    v_step := interval '1 hour'; v_grain := 'hour'; v_len := interval '24 hours';
    v_start := date_trunc('hour', v_now_local) - interval '23 hours';
  elsif v_period = 'week' then
    v_step := interval '1 day'; v_grain := 'day'; v_len := interval '7 days';
    v_start := v_today::timestamp - interval '6 days';
  elsif v_period = 'month' then
    v_step := interval '1 day'; v_grain := 'day'; v_len := interval '30 days';
    v_start := v_today::timestamp - interval '29 days';
  elsif v_period = 'year' then
    v_step := interval '1 month'; v_grain := 'month'; v_len := interval '12 months';
    v_start := date_trunc('month', v_today::timestamp) - interval '11 months';
  else
    raise exception 'p_period must be day, week, month or year' using errcode = '22023';
  end if;
  v_end := v_start + v_len;
  v_from := v_start at time zone 'Africa/Cairo';
  v_to := v_end at time zone 'Africa/Cairo';
  v_pfrom := (v_start - v_len) at time zone 'Africa/Cairo';

  with buckets as (
    select generate_series(v_start, v_end - v_step, v_step) as bucket_local
  ), traffic as (
    select date_trunc(v_grain, e.created_at at time zone 'Africa/Cairo') as bucket_local,
      count(*) filter (where e.event_type = 'page_view') as visits,
      count(*) filter (where e.event_type = 'vehicle_view') as vehicle_views,
      count(*) filter (where e.event_type = 'call_click') as call_clicks,
      count(*) filter (where e.event_type = 'whatsapp_click') as whatsapp_clicks
    from public.analytics_events e
    where e.created_at >= v_from and e.created_at < v_to
    group by 1
  ), sales as (
    select date_trunc(v_grain, v.sold_at at time zone 'Africa/Cairo') as bucket_local,
      count(*) as sales_count,
      coalesce(sum(v.price_egp), 0) as sales_revenue
    from public.vehicles v
    where v.status = 'sold' and v.sold_at >= v_from and v.sold_at < v_to
    group by 1
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'bucket', b.bucket_local at time zone 'Africa/Cairo',
      'visits', coalesce(t.visits, 0),
      'vehicle_views', coalesce(t.vehicle_views, 0),
      'call_clicks', coalesce(t.call_clicks, 0),
      'whatsapp_clicks', coalesce(t.whatsapp_clicks, 0),
      'sales_count', coalesce(s.sales_count, 0),
      'sales_revenue', coalesce(s.sales_revenue, 0)
    ) order by b.bucket_local), '[]'::jsonb)
  into v_trend
  from buckets b
  left join traffic t using (bucket_local)
  left join sales s using (bucket_local);

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'slug', r.slug,
      'brand_ar', r.brand_ar, 'brand_en', r.brand_en, 'model_ar', r.model_ar, 'model_en', r.model_en,
      'year', r.year, 'price_egp', r.price_egp, 'sold_at', r.sold_at
    ) order by r.sold_at desc), '[]'::jsonb)
  into v_recent
  from (
    select id, slug, brand_ar, brand_en, model_ar, model_en, year, price_egp, sold_at
    from public.vehicles
    where status = 'sold' and sold_at >= v_from and sold_at < v_to
    order by sold_at desc
    limit 5
  ) r;

  select coalesce(jsonb_agg(jsonb_build_object(
      'vehicle_id', ranked.vehicle_id, 'slug', ranked.slug,
      'brand_ar', ranked.brand_ar, 'brand_en', ranked.brand_en,
      'model_ar', ranked.model_ar, 'model_en', ranked.model_en, 'views', ranked.views
    ) order by ranked.views desc, ranked.slug), '[]'::jsonb)
  into v_top
  from (
    select v.id as vehicle_id, v.slug, v.brand_ar, v.brand_en, v.model_ar, v.model_en, count(e.id) as views
    from public.analytics_events e
    join public.vehicles v on v.id = e.vehicle_id
    where e.event_type = 'vehicle_view' and e.created_at >= v_from and e.created_at < v_to
    group by v.id
    order by count(e.id) desc, v.slug
    limit 5
  ) ranked;

  select coalesce(jsonb_agg(jsonb_build_object('source', g.source, 'visits', g.visits)
      order by g.visits desc, g.source), '[]'::jsonb)
  into v_sources
  from (
    select source, count(*) as visits
    from public.analytics_events
    where event_type = 'page_view' and created_at >= v_from and created_at < v_to
    group by source
  ) g;

  select jsonb_build_object(
    'vehicles', count(*),
    'available', count(*) filter (where status = 'available'),
    'reserved', count(*) filter (where status = 'reserved'),
    'sold', count(*) filter (where status = 'sold'),
    'unpublished', count(*) filter (where not is_published),
    'available_value', coalesce(sum(price_egp) filter (where status = 'available'), 0),
    'without_photos', count(*) filter (where status <> 'sold' and not exists (
        select 1 from public.vehicle_images i where i.vehicle_id = v.id)),
    'without_price', count(*) filter (where status <> 'sold' and price_egp is null)
  ) into v_inventory
  from public.vehicles v;

  return jsonb_build_object(
    'period', v_period,
    'timezone', 'Africa/Cairo',
    'from_local', v_from,
    'to_local_exclusive', v_to,
    'grain', v_grain,
    'visitors', public.home_traffic_summary(v_from, v_to),
    'previous_visitors', public.home_traffic_summary(v_pfrom, v_from),
    'sales', public.home_sales_summary(v_from, v_to),
    'previous_sales', public.home_sales_summary(v_pfrom, v_from),
    'trend', v_trend,
    'recent_sales', v_recent,
    'top_vehicles', v_top,
    'sources', v_sources,
    'inventory', v_inventory
  );
end;
$$;

revoke all on function public.get_home_stats(text) from public, anon;
grant execute on function public.get_home_stats(text) to authenticated;

commit;
