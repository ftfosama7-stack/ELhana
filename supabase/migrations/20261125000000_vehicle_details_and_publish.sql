-- ALHANA MOTORS: full vehicle details, NEW badge, pin/archive, and "Update website" (publish) workflow.
-- Apply once after 20261124000000_home_dashboard_stats.sql in the project's Supabase SQL Editor. Safe to re-run.
--
-- How publishing works:
--   * The manager edits vehicles freely; changes are saved as a DRAFT in public.vehicles (private).
--   * The customer website reads ONLY public.vehicles_live / public.vehicle_images_live.
--   * Pressing "تحديث الموقع" runs public.publish_site(), which copies the current published,
--     non-archived vehicles (without private fields) into the live tables in one transaction.
--   * Private fields (chassis number, engine number, private notes) are never copied to the live tables.

begin;

-- ---------------------------------------------------------------------------
-- 1) New vehicle columns
-- ---------------------------------------------------------------------------
alter table public.vehicles
  add column if not exists video_url text check (video_url is null or video_url ~ '^https://[^\s]{3,500}$'),
  add column if not exists condition text check (condition is null or condition in ('new','used')),
  add column if not exists cylinders integer check (cylinders is null or cylinders between 1 and 16),
  add column if not exists drivetrain text check (drivetrain is null or drivetrain in ('fwd','rwd','awd','4wd','other')),
  add column if not exists paint_condition_ar text,
  add column if not exists paint_condition_en text,
  add column if not exists interior_condition_ar text,
  add column if not exists interior_condition_en text,
  add column if not exists vin text check (vin is null or length(vin) <= 40),                 -- private
  add column if not exists engine_number text check (engine_number is null or length(engine_number) <= 40), -- private
  add column if not exists private_notes text check (private_notes is null or length(private_notes) <= 4000), -- private
  add column if not exists instant_price_egp numeric(14,2) check (instant_price_egp is null or instant_price_egp >= 0),
  add column if not exists discount_egp numeric(14,2) check (discount_egp is null or discount_egp >= 0),
  add column if not exists offer_ar text,
  add column if not exists offer_en text,
  add column if not exists trade_in_available boolean not null default false,
  add column if not exists instant_delivery boolean not null default false,
  add column if not exists headline_ar text,
  add column if not exists headline_en text,
  add column if not exists extra_features_ar text[] not null default '{}',
  add column if not exists extra_features_en text[] not null default '{}',
  add column if not exists terms_ar text,
  add column if not exists terms_en text,
  add column if not exists new_until timestamptz,          -- NEW badge shown until this moment (null = no badge)
  add column if not exists is_pinned boolean not null default false,
  add column if not exists is_archived boolean not null default false;

-- Every newly added car gets a NEW badge for 30 days (the manager can remove it or change the date).
create or replace function public.vehicles_default_new_until()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.new_until is null and coalesce(current_setting('alhana.skip_new_badge', true), '') <> '1' then
    new.new_until := now() + interval '30 days';
  end if;
  return new;
end;
$$;
drop trigger if exists vehicles_default_new_until on public.vehicles;
create trigger vehicles_default_new_until
before insert on public.vehicles
for each row execute function public.vehicles_default_new_until();

create index if not exists vehicles_pinned_idx on public.vehicles (is_pinned desc, display_order asc);

-- ---------------------------------------------------------------------------
-- 2) Live (customer-facing) copies. Public read only; written only by publish_site().
-- ---------------------------------------------------------------------------
create table if not exists public.vehicles_live (like public.vehicles including defaults);
alter table public.vehicles_live drop column if exists vin;
alter table public.vehicles_live drop column if exists engine_number;
alter table public.vehicles_live drop column if exists private_notes;
-- Keep the live table in step with any column added to vehicles later (private columns excluded above).
do $$
declare c record;
begin
  for c in
    select a.attname, format_type(a.atttypid, a.atttypmod) as typ
    from pg_attribute a
    where a.attrelid = 'public.vehicles'::regclass and a.attnum > 0 and not a.attisdropped
      and a.attname not in ('vin','engine_number','private_notes')
      and not exists (select 1 from pg_attribute b where b.attrelid = 'public.vehicles_live'::regclass and b.attname = a.attname and not b.attisdropped)
  loop
    execute format('alter table public.vehicles_live add column %I %s', c.attname, c.typ);
  end loop;
end $$;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'vehicles_live_pkey') then
    alter table public.vehicles_live add constraint vehicles_live_pkey primary key (id);
  end if;
end $$;

create table if not exists public.vehicle_images_live (like public.vehicle_images including defaults);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'vehicle_images_live_pkey') then
    alter table public.vehicle_images_live add constraint vehicle_images_live_pkey primary key (id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'vehicle_images_live_vehicle_fk') then
    alter table public.vehicle_images_live
      add constraint vehicle_images_live_vehicle_fk foreign key (vehicle_id) references public.vehicles_live (id) on delete cascade;
  end if;
end $$;
create index if not exists vehicles_live_order_idx on public.vehicles_live (is_pinned desc, display_order asc, created_at desc);
create index if not exists vehicle_images_live_vehicle_idx on public.vehicle_images_live (vehicle_id, sort_order);

alter table public.vehicles_live enable row level security;
alter table public.vehicle_images_live enable row level security;
revoke all on table public.vehicles_live, public.vehicle_images_live from public, anon, authenticated;
grant select on table public.vehicles_live, public.vehicle_images_live to anon, authenticated;
drop policy if exists vehicles_live_read on public.vehicles_live;
create policy vehicles_live_read on public.vehicles_live for select to anon, authenticated using (true);
drop policy if exists vehicle_images_live_read on public.vehicle_images_live;
create policy vehicle_images_live_read on public.vehicle_images_live for select to anon, authenticated using (true);

-- Visitors can no longer read the draft tables (they hold private fields and unpublished edits).
drop policy if exists vehicles_public_read on public.vehicles;
drop policy if exists vehicle_images_public_read on public.vehicle_images;
revoke select on table public.vehicles, public.vehicle_images from anon;

-- Analytics events may reference only vehicles that are live on the website.
drop policy if exists analytics_public_insert on public.analytics_events;
create policy analytics_public_insert on public.analytics_events
  for insert to anon, authenticated
  with check (
    event_type in ('page_view','vehicle_view','call_click','whatsapp_click')
    and (vehicle_id is null or exists (select 1 from public.vehicles_live v where v.id = vehicle_id))
  );

-- ---------------------------------------------------------------------------
-- 3) Change tracking: is there anything the website does not show yet?
-- ---------------------------------------------------------------------------
create table if not exists public.site_meta (
  id integer primary key default 1 check (id = 1),
  last_change_at timestamptz not null default now(),
  last_published_at timestamptz
);
insert into public.site_meta (id) values (1) on conflict (id) do nothing;
alter table public.site_meta enable row level security;
revoke all on table public.site_meta from public, anon, authenticated;
grant select on table public.site_meta to authenticated;
drop policy if exists site_meta_admin_read on public.site_meta;
create policy site_meta_admin_read on public.site_meta for select to authenticated using (public.is_admin());

create or replace function public.touch_site_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.site_meta set last_change_at = clock_timestamp() where id = 1;
  return null;
end;
$$;
drop trigger if exists vehicles_touch_site on public.vehicles;
create trigger vehicles_touch_site after insert or update or delete on public.vehicles
  for each statement execute function public.touch_site_changes();
drop trigger if exists vehicle_images_touch_site on public.vehicle_images;
create trigger vehicle_images_touch_site after insert or update or delete on public.vehicle_images
  for each statement execute function public.touch_site_changes();

-- ---------------------------------------------------------------------------
-- 4) publish_site(): copy the current drafts to the live tables atomically.
-- ---------------------------------------------------------------------------
create or replace function public.do_publish_site()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.vehicle_images_live;
  delete from public.vehicles_live;
  insert into public.vehicles_live
    select (jsonb_populate_record(null::public.vehicles_live,
             to_jsonb(v) - 'vin' - 'engine_number' - 'private_notes')).*
    from public.vehicles v
    where v.is_published and not v.is_archived;
  insert into public.vehicle_images_live
    select i.* from public.vehicle_images i
    where exists (select 1 from public.vehicles_live l where l.id = i.vehicle_id);
  update public.site_meta set last_published_at = clock_timestamp(), last_change_at = least(last_change_at, clock_timestamp()) where id = 1;
end;
$$;
revoke all on function public.do_publish_site() from public, anon, authenticated;

create or replace function public.publish_site()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  perform public.do_publish_site();
  return (select jsonb_build_object('published_at', last_published_at, 'vehicles', (select count(*) from public.vehicles_live))
          from public.site_meta where id = 1);
end;
$$;
revoke all on function public.publish_site() from public, anon;
grant execute on function public.publish_site() to authenticated;

-- Existing cars keep showing: publish once now. Existing cars get no NEW badge retroactively.
select public.do_publish_site();

commit;
