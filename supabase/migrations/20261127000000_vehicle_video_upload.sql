-- ALHANA MOTORS: upload a vehicle video file (in addition to the optional video link).
-- Apply after 20261126000000_employee_details_and_staff_listing.sql. Safe to re-run.
-- Supabase's free plan limits one file to 50 MB, so the bucket is capped at 50 MB (MP4 / WebM / MOV).

begin;

alter table public.vehicles add column if not exists video_path text check (video_path is null or length(video_path) <= 300);
alter table public.vehicles_live add column if not exists video_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vehicle-videos', 'vehicle-videos', true, 52428800, array['video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists vehicle_videos_admin_insert on storage.objects;
create policy vehicle_videos_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'vehicle-videos' and (storage.foldername(name))[1] = 'vehicles' and public.is_admin());
drop policy if exists vehicle_videos_admin_update on storage.objects;
create policy vehicle_videos_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'vehicle-videos' and public.is_admin())
  with check (bucket_id = 'vehicle-videos' and (storage.foldername(name))[1] = 'vehicles' and public.is_admin());
drop policy if exists vehicle_videos_admin_delete on storage.objects;
create policy vehicle_videos_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'vehicle-videos' and public.is_admin());

-- Re-publish so existing live rows get the new column (video_path is public: it is shown on the website).
select public.do_publish_site();

commit;
