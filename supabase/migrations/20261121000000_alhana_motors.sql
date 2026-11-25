-- ALHANA MOTORS initial schema. Apply only to the user's own Supabase project after review.
-- No service_role key is required by the browser application.

begin;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  granted_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
revoke all on table public.admin_users from public, anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users a where a.user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  brand text not null check (length(trim(brand)) between 1 and 100),
  brand_ar text not null check (length(trim(brand_ar)) between 1 and 120),
  brand_en text not null check (length(trim(brand_en)) between 1 and 120),
  model text not null check (length(trim(model)) between 1 and 120),
  model_ar text not null check (length(trim(model_ar)) between 1 and 120),
  model_en text not null check (length(trim(model_en)) between 1 and 120),
  trim_ar text,
  trim_en text,
  year integer not null check (year between 1886 and 2100),
  price_egp numeric(14,2) check (price_egp is null or price_egp >= 0),
  mileage_km bigint check (mileage_km is null or mileage_km >= 0),
  status text not null default 'available' check (status in ('available','reserved','sold')),
  is_published boolean not null default true,
  engine_ar text,
  engine_en text,
  transmission text check (transmission is null or transmission in ('automatic','manual','cvt','dct','other')),
  fuel text check (fuel is null or fuel in ('petrol','diesel','hybrid','electric','gas','other')),
  color_ar text,
  color_en text,
  interior_color_ar text,
  interior_color_en text,
  body_condition_ar text,
  body_condition_en text,
  description_ar text,
  description_en text,
  cash_available boolean not null default true,
  installment_available boolean not null default false,
  down_payment numeric(14,2) check (down_payment is null or down_payment >= 0),
  remaining_amount numeric(14,2) check (remaining_amount is null or remaining_amount >= 0),
  installment_months integer check (installment_months is null or installment_months between 1 and 600),
  installment_amount numeric(14,2) check (installment_amount is null or installment_amount >= 0),
  installment_notes_ar text,
  installment_notes_en text,
  features_ar text[] not null default '{}',
  features_en text[] not null default '{}',
  specifications jsonb not null default '{}'::jsonb check (jsonb_typeof(specifications) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.vehicles enable row level security;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists vehicles_set_updated_at on public.vehicles;
create trigger vehicles_set_updated_at
before update on public.vehicles
for each row execute function public.set_updated_at();

create index if not exists vehicles_public_created_idx on public.vehicles (created_at desc) where is_published;
create index if not exists vehicles_status_idx on public.vehicles (status);
create index if not exists vehicles_brand_model_idx on public.vehicles (brand, model);
create index if not exists vehicles_year_idx on public.vehicles (year desc);
create index if not exists vehicles_price_idx on public.vehicles (price_egp) where price_egp is not null;
create index if not exists vehicles_transmission_idx on public.vehicles (transmission);
create index if not exists vehicles_fuel_idx on public.vehicles (fuel);

create table if not exists public.vehicle_images (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  storage_path text not null unique,
  alt_ar text,
  alt_en text,
  sort_order integer not null default 0 check (sort_order >= 0),
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.vehicle_images enable row level security;
create unique index if not exists vehicle_images_one_primary_idx
  on public.vehicle_images (vehicle_id) where is_primary;
create index if not exists vehicle_images_order_idx
  on public.vehicle_images (vehicle_id, sort_order, created_at);

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null check (event_type in ('page_view','vehicle_view','call_click','whatsapp_click')),
  browser_id uuid not null,
  vehicle_id uuid references public.vehicles (id) on delete set null,
  source text not null default 'direct' check (source in ('direct','search','social','referral','other')),
  referrer_host text check (referrer_host is null or (length(referrer_host) <= 128 and referrer_host ~ '^[a-z0-9.-]+$')),
  created_at timestamptz not null default now()
);
alter table public.analytics_events enable row level security;
create index if not exists analytics_events_created_idx on public.analytics_events (created_at desc);
create index if not exists analytics_events_type_created_idx on public.analytics_events (event_type, created_at desc);
create index if not exists analytics_events_vehicle_type_created_idx on public.analytics_events (vehicle_id, event_type, created_at desc) where vehicle_id is not null;
create index if not exists analytics_events_browser_created_idx on public.analytics_events (browser_id, created_at desc);

-- Public inventory is read-only for visitors. Managers can also read drafts and manage all fields.
revoke all on table public.vehicles from public, anon, authenticated;
grant select on table public.vehicles to anon, authenticated;
grant insert, update, delete on table public.vehicles to authenticated;
create policy vehicles_public_read on public.vehicles
  for select to anon, authenticated using (is_published = true);
create policy vehicles_admin_all on public.vehicles
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke all on table public.vehicle_images from public, anon, authenticated;
grant select on table public.vehicle_images to anon, authenticated;
grant insert, update, delete on table public.vehicle_images to authenticated;
create policy vehicle_images_public_read on public.vehicle_images
  for select to anon, authenticated
  using (exists (
    select 1 from public.vehicles v
    where v.id = vehicle_id and v.is_published = true
  ));
create policy vehicle_images_admin_read on public.vehicle_images
  for select to authenticated using (public.is_admin());
create policy vehicle_images_admin_all on public.vehicle_images
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Event collection is INSERT-only for browser clients. Database-generated id/time cannot be supplied by them.
revoke all on table public.analytics_events from public, anon, authenticated;
grant insert (event_type, browser_id, vehicle_id, source, referrer_host)
  on table public.analytics_events to anon, authenticated;
create policy analytics_public_insert on public.analytics_events
  for insert to anon, authenticated
  with check (
    event_type in ('page_view','vehicle_view','call_click','whatsapp_click')
    and (vehicle_id is null or exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id and v.is_published = true
    ))
  );

create or replace function public.set_primary_vehicle_image(p_image_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_vehicle_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  select vehicle_id into v_vehicle_id
  from public.vehicle_images where id = p_image_id;
  if v_vehicle_id is null then
    raise exception 'Vehicle image not found' using errcode = 'P0002';
  end if;
  update public.vehicle_images set is_primary = false where vehicle_id = v_vehicle_id;
  update public.vehicle_images set is_primary = true where id = p_image_id;
end;
$$;
revoke all on function public.set_primary_vehicle_image(uuid) from public;
grant execute on function public.set_primary_vehicle_image(uuid) to authenticated;

create or replace function public.get_admin_analytics(p_period text default 'day')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_period text := lower(coalesce(p_period, 'day'));
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_start_local timestamp;
  v_end_local timestamp;
  v_step interval;
  v_grain text;
  v_analytics jsonb;
  v_inventory jsonb;
  v_trend jsonb;
  v_top jsonb;
  v_sources jsonb;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if v_period = 'day' then
    v_start_local := v_today::timestamp;
    v_end_local := v_start_local + interval '1 day';
    v_step := interval '1 hour';
    v_grain := 'hour';
  elsif v_period = 'week' then
    v_start_local := date_trunc('week', v_today::timestamp);
    v_end_local := v_start_local + interval '1 week';
    v_step := interval '1 day';
    v_grain := 'day';
  elsif v_period = 'month' then
    v_start_local := date_trunc('month', v_today::timestamp);
    v_end_local := v_start_local + interval '1 month';
    v_step := interval '1 day';
    v_grain := 'day';
  else
    raise exception 'p_period must be day, week, or month' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'vehicles', count(*),
    'available', count(*) filter (where status = 'available'),
    'reserved', count(*) filter (where status = 'reserved'),
    'sold', count(*) filter (where status = 'sold'),
    'unpublished', count(*) filter (where not is_published)
  ) into v_inventory from public.vehicles;

  select jsonb_build_object(
    'visits', count(*) filter (where event_type = 'page_view'),
    'unique_visitors', count(distinct browser_id) filter (where event_type = 'page_view'),
    'vehicle_views', count(*) filter (where event_type = 'vehicle_view'),
    'call_clicks', count(*) filter (where event_type = 'call_click'),
    'whatsapp_clicks', count(*) filter (where event_type = 'whatsapp_click')
  ) into v_analytics
  from public.analytics_events
  where created_at >= (v_start_local at time zone 'Africa/Cairo')
    and created_at < (v_end_local at time zone 'Africa/Cairo');

  with buckets as (
    select generate_series(v_start_local, v_end_local - v_step, v_step) as bucket_local
  ), counts as (
    select date_trunc(v_grain, e.created_at at time zone 'Africa/Cairo') as bucket_local,
      count(*) filter (where e.event_type = 'page_view') as visits,
      count(*) filter (where e.event_type = 'vehicle_view') as vehicle_views,
      count(*) filter (where e.event_type = 'call_click') as call_clicks,
      count(*) filter (where e.event_type = 'whatsapp_click') as whatsapp_clicks
    from public.analytics_events e
    where e.created_at >= (v_start_local at time zone 'Africa/Cairo')
      and e.created_at < (v_end_local at time zone 'Africa/Cairo')
    group by 1
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'bucket', b.bucket_local at time zone 'Africa/Cairo',
      'visits', coalesce(c.visits, 0),
      'vehicle_views', coalesce(c.vehicle_views, 0),
      'call_clicks', coalesce(c.call_clicks, 0),
      'whatsapp_clicks', coalesce(c.whatsapp_clicks, 0)
    ) order by b.bucket_local), '[]'::jsonb)
  into v_trend
  from buckets b left join counts c using (bucket_local);

  select coalesce(jsonb_agg(jsonb_build_object(
      'vehicle_id', ranked.vehicle_id,
      'slug', ranked.slug,
      'brand_ar', ranked.brand_ar,
      'brand_en', ranked.brand_en,
      'model_ar', ranked.model_ar,
      'model_en', ranked.model_en,
      'views', ranked.views
    ) order by ranked.views desc, ranked.slug), '[]'::jsonb)
  into v_top
  from (
    select v.id as vehicle_id, v.slug, v.brand_ar, v.brand_en, v.model_ar, v.model_en,
      count(e.id) as views
    from public.analytics_events e
    join public.vehicles v on v.id = e.vehicle_id
    where e.event_type = 'vehicle_view'
      and e.created_at >= (v_start_local at time zone 'Africa/Cairo')
      and e.created_at < (v_end_local at time zone 'Africa/Cairo')
    group by v.id
    order by count(e.id) desc, v.slug
    limit 10
  ) ranked;

  select coalesce(jsonb_agg(jsonb_build_object('source', grouped.source, 'visits', grouped.visits)
      order by grouped.visits desc, grouped.source), '[]'::jsonb)
  into v_sources
  from (
    select source, count(*) as visits
    from public.analytics_events
    where event_type = 'page_view'
      and created_at >= (v_start_local at time zone 'Africa/Cairo')
      and created_at < (v_end_local at time zone 'Africa/Cairo')
    group by source
  ) grouped;

  return jsonb_build_object(
    'period', v_period,
    'timezone', 'Africa/Cairo',
    'from_local', v_start_local at time zone 'Africa/Cairo',
    'to_local_exclusive', v_end_local at time zone 'Africa/Cairo',
    'inventory', v_inventory,
    'analytics', v_analytics,
    'trend', v_trend,
    'top_vehicles', v_top,
    'sources', v_sources
  );
end;
$$;
revoke all on function public.get_admin_analytics(text) from public;
grant execute on function public.get_admin_analytics(text) to authenticated;

-- Dedicated public bucket for published car photographs. If this id already exists, review it manually.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vehicle-images', 'vehicle-images', true, 10485760,
        array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;

create policy vehicle_images_storage_admin_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'vehicle-images'
    and (storage.foldername(name))[1] = 'vehicles'
    and public.is_admin()
  );
create policy vehicle_images_storage_admin_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'vehicle-images'
    and (storage.foldername(name))[1] = 'vehicles'
    and public.is_admin()
  )
  with check (
    bucket_id = 'vehicle-images'
    and (storage.foldername(name))[1] = 'vehicles'
    and public.is_admin()
  );
create policy vehicle_images_storage_admin_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'vehicle-images'
    and (storage.foldername(name))[1] = 'vehicles'
    and public.is_admin()
  );

commit;
