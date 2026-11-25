-- ALHANA MOTORS: manual vehicle ordering + real employee management.
-- Apply once, after 20261121000000_alhana_motors.sql and 20261122000000_social_followers_settings.sql,
-- in the user's own Supabase project (SQL Editor). Reviewed for idempotency: safe to re-run.

begin;

-- ---------------------------------------------------------------------------
-- 1) Manual display order for vehicles (lower number = shown first).
--    New vehicles get 0, so they appear first until the manager reorders them.
-- ---------------------------------------------------------------------------
alter table public.vehicles
  add column if not exists display_order integer not null default 0;

create index if not exists vehicles_display_order_idx
  on public.vehicles (display_order asc, created_at desc);

-- Atomically saves the order chosen by the manager: p_ids is the full list of
-- vehicle ids in the desired order (first id = shown first on the website).
create or replace function public.reorder_vehicles(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_ids is null or coalesce(array_length(p_ids, 1), 0) = 0 then
    return;
  end if;
  update public.vehicles v
     set display_order = o.position
    from unnest(p_ids) with ordinality as o(id, position)
   where v.id = o.id;
end;
$$;
revoke all on function public.reorder_vehicles(uuid[]) from public, anon;
grant execute on function public.reorder_vehicles(uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- 2) Employees (manager-only: salary, ID card and personal data are private).
-- ---------------------------------------------------------------------------
create sequence if not exists public.employee_code_seq start 1;

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  employee_code text not null unique
    check (length(trim(employee_code)) between 2 and 30),
  full_name text not null check (length(trim(full_name)) between 2 and 120),
  job_title text check (job_title is null or length(job_title) <= 120),
  role text not null default 'receptionist'
    check (role in ('principal_manager','inventory_manager','sales_manager','receptionist','reports_manager')),
  status text not null default 'active' check (status in ('active','inactive')),
  address text check (address is null or length(address) <= 400),
  work_phone text check (work_phone is null or length(work_phone) <= 30),
  private_phone text check (private_phone is null or length(private_phone) <= 30),
  national_id_number text check (national_id_number is null or length(national_id_number) <= 30),
  emergency_contact_name text check (emergency_contact_name is null or length(emergency_contact_name) <= 120),
  emergency_contact_phone text check (emergency_contact_phone is null or length(emergency_contact_phone) <= 30),
  hire_date date,
  monthly_salary_egp numeric(12,2) check (monthly_salary_egp is null or monthly_salary_egp >= 0),
  -- Explicit permission map, e.g. {"inventory.view": true, "employees.manage": false}.
  permissions jsonb not null default '{}'::jsonb check (jsonb_typeof(permissions) = 'object'),
  photo_path text,       -- optional personal photo, in the private employee-files bucket
  id_card_path text,     -- ID card image, in the private employee-files bucket
  notes text check (notes is null or length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.employees enable row level security;

-- Auto-generates EMP-0001, EMP-0002 ... when the manager leaves the code empty.
-- The manager can still type any code (or change it later) as long as it is unique.
create or replace function public.employees_fill_code()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.employee_code is null or length(trim(new.employee_code)) = 0 then
    new.employee_code := 'EMP-' || lpad(nextval('public.employee_code_seq')::text, 4, '0');
  else
    new.employee_code := trim(new.employee_code);
  end if;
  return new;
end;
$$;
drop trigger if exists employees_fill_code on public.employees;
create trigger employees_fill_code
before insert on public.employees
for each row execute function public.employees_fill_code();

drop trigger if exists employees_set_updated_at on public.employees;
create trigger employees_set_updated_at
before update on public.employees
for each row execute function public.set_updated_at();

create index if not exists employees_status_idx on public.employees (status);
create index if not exists employees_name_idx on public.employees (full_name);

-- Only the manager (public.admin_users) can read or change anything here.
revoke all on table public.employees from public, anon, authenticated;
grant select, insert, update, delete on table public.employees to authenticated;
grant usage, select on sequence public.employee_code_seq to authenticated;
drop policy if exists employees_admin_all on public.employees;
create policy employees_admin_all on public.employees
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Private bucket for personal photos and ID cards (never public, signed links only).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('employee-files', 'employee-files', false, 5242880,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists employee_files_admin_select on storage.objects;
create policy employee_files_admin_select on storage.objects
  for select to authenticated
  using (bucket_id = 'employee-files' and public.is_admin());

drop policy if exists employee_files_admin_insert on storage.objects;
create policy employee_files_admin_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'employee-files'
    and (storage.foldername(name))[1] = 'employees'
    and public.is_admin()
  );

drop policy if exists employee_files_admin_update on storage.objects;
create policy employee_files_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'employee-files' and public.is_admin())
  with check (
    bucket_id = 'employee-files'
    and (storage.foldername(name))[1] = 'employees'
    and public.is_admin()
  );

drop policy if exists employee_files_admin_delete on storage.objects;
create policy employee_files_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'employee-files' and public.is_admin());

commit;
