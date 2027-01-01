-- REVIEW ONLY: apply only in the disposable test environment until reviewed.
-- No second library or bucket. Reservations are private transaction control,
-- never member-visible file rows. Uncertain cleanup retains the reservation.
begin;
create table public.hudhud_private_collection_uploads(
 id uuid primary key,
 attempt_id uuid not null,
 owner_id uuid not null references auth.users(id),
 media_type text not null check(media_type in ('image/png','image/jpeg','video/mp4','text/plain','audio/mp4','audio/webm','audio/ogg','audio/wav')),
 byte_count bigint not null check(byte_count between 1 and 3145728),
 content_sha256 text not null check(content_sha256 ~ '^[a-f0-9]{64}$'),
 display_name text not null check(char_length(display_name) between 1 and 112 and display_name !~ '[[:cntrl:]]'),
 created_at timestamptz not null default now(),
 aborted_at timestamptz
);
alter table public.hudhud_private_collection_uploads enable row level security;
revoke all on public.hudhud_private_collection_uploads from public,anon,authenticated;
grant all on public.hudhud_private_collection_uploads to service_role;
create index hudhud_private_upload_owner on public.hudhud_private_collection_uploads(owner_id);
create index hudhud_private_item_upload_owner on public.hudhud_private_collection_items(owner_id) where content_sha256 is not null;
create function public.hudhud_private_upload_path(p_owner uuid,p_id uuid,p_type text)
returns text language sql immutable security invoker set search_path='' as $$
 select p_owner::text || '/' || p_id::text || case p_type when 'image/png' then '.png' when 'image/jpeg' then '.jpg' when 'video/mp4' then '.mp4' when 'text/plain' then '.txt' when 'audio/mp4' then '.m4a' when 'audio/webm' then '.webm' when 'audio/ogg' then '.ogg' when 'audio/wav' then '.wav' end
$$;
revoke all on function public.hudhud_private_upload_path(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.hudhud_private_upload_path(uuid,uuid,text) to service_role;

-- p_owner comes from network-verified Auth. Count pending, aborted and
-- committed direct uploads until safe cleanup; generated outputs are separate.
create function public.hudhud_private_upload_reserve(p_owner uuid,p_id uuid,p_attempt uuid,p_type text,p_bytes bigint,p_sha text,p_name text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare n bigint; used bigint;
begin
 if p_owner is null or p_id is null or p_attempt is null or p_bytes is null or p_bytes not between 1 and 3145728
 or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_name is null
 or char_length(p_name) not between 1 and 112 or p_name ~ '[[:cntrl:]]'
 or public.hudhud_private_upload_path(p_owner,p_id,p_type) is null then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text,271982));
 select count(*),coalesce(sum(b),0) into n,used from (
  select byte_count as b from public.hudhud_private_collection_items where owner_id=p_owner and content_sha256 is not null
  union all select byte_count from public.hudhud_private_collection_uploads where owner_id=p_owner
 ) q;
 if n>=50 or used+p_bytes>67108864 or exists(select 1 from public.hudhud_private_collection_items where id=p_id) then return false; end if;
 insert into public.hudhud_private_collection_uploads(id,attempt_id,owner_id,media_type,byte_count,content_sha256,display_name)
 values(p_id,p_attempt,p_owner,p_type,p_bytes,p_sha,p_name) on conflict(id) do nothing;
 return found;
end $$;
revoke all on function public.hudhud_private_upload_reserve(uuid,uuid,uuid,text,bigint,text,text) from public,anon,authenticated;
grant execute on function public.hudhud_private_upload_reserve(uuid,uuid,uuid,text,bigint,text,text) to service_role;

-- The trusted route has already read back and hashed the real bytes.
-- Confirm the exact private Storage object in the same metadata transaction.
create function public.hudhud_private_upload_finish(p_owner uuid,p_id uuid,p_attempt uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare u public.hudhud_private_collection_uploads%rowtype; path text;
begin
 if p_owner is null or p_id is null or p_attempt is null then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text,271982));
 select * into u from public.hudhud_private_collection_uploads where id=p_id and owner_id=p_owner and attempt_id=p_attempt for update;
 if not found or u.aborted_at is not null then return false; end if;
 path:=public.hudhud_private_upload_path(p_owner,p_id,u.media_type);
 if not exists(select 1 from storage.buckets where id='hudhud-private-collections' and public=false)
 or not exists(select 1 from storage.objects where bucket_id='hudhud-private-collections' and name=path
 and metadata->>'size'=u.byte_count::text and lower(split_part(coalesce(metadata->>'mimetype',''),';',1))=u.media_type)
 then return false; end if;
 insert into public.hudhud_private_collection_items(id,owner_id,media_type,object_path,byte_count,content_sha256,display_name)
 values(u.id,u.owner_id,u.media_type,path,u.byte_count,u.content_sha256,u.display_name);
 delete from public.hudhud_private_collection_uploads where id=p_id and owner_id=p_owner and attempt_id=p_attempt;
 return true;
end $$;
revoke all on function public.hudhud_private_upload_finish(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.hudhud_private_upload_finish(uuid,uuid,uuid) to service_role;

-- Abort and publish share the owner lock. A published item cannot be removed
-- by the failed-upload cleanup path. Forget only after Storage deletion.
create function public.hudhud_private_upload_abort(p_owner uuid,p_id uuid,p_attempt uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if p_owner is null or p_id is null or p_attempt is null then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text,271982));
 if exists(select 1 from public.hudhud_private_collection_items where id=p_id) then return false; end if;
 update public.hudhud_private_collection_uploads set aborted_at=coalesce(aborted_at,clock_timestamp()) where id=p_id and owner_id=p_owner and attempt_id=p_attempt;
 return found;
end $$;
revoke all on function public.hudhud_private_upload_abort(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.hudhud_private_upload_abort(uuid,uuid,uuid) to service_role;

create function public.hudhud_private_upload_forget(p_owner uuid,p_id uuid,p_attempt uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare u public.hudhud_private_collection_uploads%rowtype;
begin
 if p_owner is null or p_id is null or p_attempt is null then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text,271982));
 select * into u from public.hudhud_private_collection_uploads where owner_id=p_owner and id=p_id and attempt_id=p_attempt and aborted_at is not null for update;
 if not found or exists(select 1 from public.hudhud_private_collection_items where id=p_id)
 or exists(select 1 from storage.objects where bucket_id='hudhud-private-collections' and name=public.hudhud_private_upload_path(p_owner,p_id,u.media_type)) then return false; end if;
 delete from public.hudhud_private_collection_uploads where owner_id=p_owner and id=p_id and attempt_id=p_attempt;
 return true;
end $$;
revoke all on function public.hudhud_private_upload_forget(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.hudhud_private_upload_forget(uuid,uuid,uuid) to service_role;
commit;
