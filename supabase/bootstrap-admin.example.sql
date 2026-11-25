-- Run in the Supabase SQL Editor as the project owner AFTER:
-- 1) Applying the migration in migrations/20261121000000_alhana_motors.sql
-- 2) Creating the initial manager user under Authentication > Users.
-- Replace the example address below. This grants the existing Auth user admin status;
-- it does not create or change a password.

do $$
declare
  v_admin_email text := lower('REPLACE_WITH_MANAGER_EMAIL@example.com');
  v_user_id uuid;
begin
  if v_admin_email like 'replace_with_%' or v_admin_email = 'replace_with_manager_email@example.com' then
    raise exception 'Edit the bootstrap file and set the exact manager email first';
  end if;

  select id into v_user_id
  from auth.users
  where lower(email) = v_admin_email;

  if v_user_id is null then
    raise exception 'No Auth user found for the requested email; create the user first';
  end if;

  insert into public.admin_users (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;
end;
$$;
