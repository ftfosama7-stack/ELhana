-- Manual public follower counts. No platform API synchronization is performed.
create table if not exists public.social_followers (
  platform text primary key check (platform in ('facebook', 'instagram', 'tiktok')),
  followers integer not null default 0 check (followers >= 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

insert into public.social_followers (platform, followers) values
  ('facebook', 364000), ('instagram', 18700), ('tiktok', 58200)
on conflict (platform) do nothing;

alter table public.social_followers enable row level security;

 drop policy if exists "Public can read follower counts" on public.social_followers;
create policy "Public can read follower counts"
  on public.social_followers for select using (true);

 drop policy if exists "Admins can insert follower counts" on public.social_followers;
create policy "Admins can insert follower counts"
  on public.social_followers for insert with check (public.is_admin());

 drop policy if exists "Admins can update follower counts" on public.social_followers;
create policy "Admins can update follower counts"
  on public.social_followers for update using (public.is_admin()) with check (public.is_admin());

 drop policy if exists "Admins can delete follower counts" on public.social_followers;
create policy "Admins can delete follower counts"
  on public.social_followers for delete using (public.is_admin());

create or replace function public.set_social_followers_updated_at()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end;
$$;

drop trigger if exists social_followers_updated_at on public.social_followers;
create trigger social_followers_updated_at
before update on public.social_followers
for each row execute function public.set_social_followers_updated_at();
