-- ALHANA MOTORS: more employee details, activity log, archive, public staff listing, "my profile" for employees.
-- Apply once after 20261125000000_vehicle_details_and_publish.sql. Safe to re-run.
--
-- Notes:
--  * login_email is the e-mail the employee signs in with (account created in Supabase Auth by the project owner).
--    It lets the system greet the employee and apply the permissions the manager granted.
--  * Staff shown on the website (show_on_site = true) appear only after the manager presses "تحديث الموقع".
--    Only the honorific + name, job title and WORK phone are published. Salary, ID, private phone etc. never leave.

begin;

alter table public.employees
  add column if not exists department text check (department is null or length(department) <= 120),
  add column if not exists gender text check (gender is null or gender in ('male','female')),
  add column if not exists work_hours text check (work_hours is null or length(work_hours) <= 200),
  add column if not exists login_email text check (login_email is null or login_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  add column if not exists show_on_site boolean not null default false,
  add column if not exists is_archived boolean not null default false;

create unique index if not exists employees_login_email_uidx on public.employees (lower(login_email)) where login_email is not null;

-- ---------------------------------------------------------------------------
-- Activity log (manager only)
-- ---------------------------------------------------------------------------
create table if not exists public.employee_activity (
  id bigint generated always as identity primary key,
  employee_id uuid not null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists employee_activity_emp_idx on public.employee_activity (employee_id, created_at desc);
alter table public.employee_activity enable row level security;
revoke all on table public.employee_activity from public, anon, authenticated;
grant select on table public.employee_activity to authenticated;
drop policy if exists employee_activity_admin_read on public.employee_activity;
create policy employee_activity_admin_read on public.employee_activity for select to authenticated using (public.is_admin());

create or replace function public.log_employee_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    insert into public.employee_activity (employee_id, action, details, actor_id)
      values (new.id, 'created', jsonb_build_object('code', new.employee_code), actor);
  elsif tg_op = 'UPDATE' then
    if old.status is distinct from new.status then
      insert into public.employee_activity (employee_id, action, details, actor_id)
        values (new.id, case when new.status = 'active' then 'reactivated' else 'suspended' end, '{}', actor);
    end if;
    if old.role is distinct from new.role then
      insert into public.employee_activity (employee_id, action, details, actor_id)
        values (new.id, 'role_changed', jsonb_build_object('from', old.role, 'to', new.role), actor);
    end if;
    if old.permissions is distinct from new.permissions then
      insert into public.employee_activity (employee_id, action, details, actor_id)
        values (new.id, 'permissions_changed', '{}', actor);
    end if;
    if old.monthly_salary_egp is distinct from new.monthly_salary_egp then
      insert into public.employee_activity (employee_id, action, details, actor_id)
        values (new.id, 'salary_changed', jsonb_build_object('from', old.monthly_salary_egp, 'to', new.monthly_salary_egp), actor);
    end if;
    if old.is_archived is distinct from new.is_archived then
      insert into public.employee_activity (employee_id, action, details, actor_id)
        values (new.id, case when new.is_archived then 'archived' else 'restored' end, '{}', actor);
    end if;
    if (to_jsonb(old) - 'updated_at' - 'status' - 'role' - 'permissions' - 'monthly_salary_egp' - 'is_archived')
       is distinct from (to_jsonb(new) - 'updated_at' - 'status' - 'role' - 'permissions' - 'monthly_salary_egp' - 'is_archived') then
      insert into public.employee_activity (employee_id, action, details, actor_id)
        values (new.id, 'updated', '{}', actor);
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists employees_log_activity on public.employees;
create trigger employees_log_activity after insert or update on public.employees
  for each row execute function public.log_employee_activity();

-- ---------------------------------------------------------------------------
-- Staff shown on the website (published together with the vehicles)
-- ---------------------------------------------------------------------------
create table if not exists public.staff_live (
  employee_id uuid primary key,
  full_name text not null,
  gender text,
  job_title text,
  work_phone text,
  sort_order integer not null default 0
);
alter table public.staff_live enable row level security;
revoke all on table public.staff_live from public, anon, authenticated;
grant select on table public.staff_live to anon, authenticated;
drop policy if exists staff_live_read on public.staff_live;
create policy staff_live_read on public.staff_live for select to anon, authenticated using (true);

drop trigger if exists employees_touch_site on public.employees;
create trigger employees_touch_site after insert or update or delete on public.employees
  for each statement execute function public.touch_site_changes();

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

  delete from public.staff_live;
  insert into public.staff_live (employee_id, full_name, gender, job_title, work_phone, sort_order)
    select e.id, e.full_name, e.gender, e.job_title, e.work_phone, (row_number() over (order by e.created_at))::int
    from public.employees e
    where e.show_on_site and e.status = 'active' and not e.is_archived and e.work_phone is not null;

  update public.site_meta set last_published_at = clock_timestamp() where id = 1;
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
  return (select jsonb_build_object('published_at', last_published_at,
                                    'vehicles', (select count(*) from public.vehicles_live),
                                    'staff', (select count(*) from public.staff_live))
          from public.site_meta where id = 1);
end;
$$;
revoke all on function public.publish_site() from public, anon;
grant execute on function public.publish_site() to authenticated;

-- ---------------------------------------------------------------------------
-- "My profile": an employee (signed in, not the manager) sees only their own greeting data.
-- ---------------------------------------------------------------------------
create or replace function public.get_my_employee()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('full_name', e.full_name, 'gender', e.gender, 'status', e.status, 'role', e.role, 'permissions', e.permissions)
  from public.employees e
  where e.login_email is not null
    and lower(e.login_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and not e.is_archived
  limit 1;
$$;
revoke all on function public.get_my_employee() from public, anon;
grant execute on function public.get_my_employee() to authenticated;

select public.do_publish_site();

commit;
