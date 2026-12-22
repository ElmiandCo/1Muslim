-- REVIEW ONLY. Never apply to a hosted project from this test.
-- Dedicated private bucket; no community posts, no public media, no client writes.
begin;
create table public.hudhud_private_collection_items (
 id uuid primary key,
 owner_id uuid not null references auth.users(id),
 media_type text not null check(media_type in ('image/png','image/jpeg','video/mp4')),
 object_path text not null unique,
 byte_count bigint not null check(byte_count between 1 and 67108863),
 created_at timestamptz not null default now(),
 deleted_at timestamptz,
 -- Rights withdrawal is not a user-restorable Recently Deleted action.
 rights_revoked_at timestamptz,
 check (rights_revoked_at is null or deleted_at is not null),
 check (object_path = owner_id::text || '/' || id::text ||
   case media_type when 'image/png' then '.png' when 'image/jpeg' then '.jpg' else '.mp4' end)
);
alter table public.hudhud_private_collection_items enable row level security;
revoke all on public.hudhud_private_collection_items from public, anon, authenticated;
grant select on public.hudhud_private_collection_items to authenticated;
grant all on public.hudhud_private_collection_items to service_role;
create policy hudhud_collection_owner_read on public.hudhud_private_collection_items
 for select to authenticated using (owner_id = (select auth.uid()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('hudhud-private-collections','hudhud-private-collections',false,67108863,
 array['image/png','image/jpeg','video/mp4']);
-- Direct Storage SELECT is denied even to the owner: otherwise the client
-- can mint bearer URLs with arbitrary expiry. Metadata remains owner-readable.
-- Only a trusted server may authorize and sign an active item for a fixed TTL.
create policy hudhud_private_media_read_guard on storage.objects as restrictive
 for select to authenticated using (bucket_id<>'hudhud-private-collections');
create policy hudhud_private_media_anon_guard on storage.objects as restrictive
 for all to anon using (bucket_id<>'hudhud-private-collections')
 with check (bucket_id<>'hudhud-private-collections');
create policy hudhud_private_media_insert_guard on storage.objects as restrictive
 for insert to authenticated with check(bucket_id<>'hudhud-private-collections');
create policy hudhud_private_media_update_guard on storage.objects as restrictive
 for update to authenticated using(bucket_id<>'hudhud-private-collections')
 with check(bucket_id<>'hudhud-private-collections');
create policy hudhud_private_media_delete_guard on storage.objects as restrictive
 for delete to authenticated using(bucket_id<>'hudhud-private-collections');
commit;
