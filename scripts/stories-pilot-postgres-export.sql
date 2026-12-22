\set ON_ERROR_STOP on
-- Disposable PostgreSQL only: actual staged definitions and existing character
-- migrations; minimal auth schema shims, synthetic bytes, no provider or storage.
-- Never run this file against a hosted/project database.
begin;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$;
\ir ../supabase/migrations/20261215032754_stories_character_library.sql
\ir ../supabase/migrations/20261215043026_stories_character_portraits.sql
\ir ../supabase/schema-review/stories-pilot-jobs.sql
\ir ../supabase/schema-review/stories-pilot-authorization.sql
\ir ../supabase/schema-review/stories-pilot-journal.sql
\ir ../supabase/schema-review/stories-pilot-media-authorization.sql
\ir ../supabase/schema-review/stories-pilot-export-index.sql

-- Fixture setup only: use real constraints and exact reference digest.
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000001';
 j constant uuid := '00000000-0000-4000-8000-000000000002';
 v constant uuid := '00000000-0000-4000-8000-000000000003';
 b constant bytea := convert_to('synthetic-sql-fixture','UTF8');
 ref jsonb := jsonb_build_object('characterId','fixture','version',v,'sha256',encode(sha256(b),'hex'));
 s jsonb;
begin
 insert into auth.users values(o);
 insert into public.stories_character_libraries values(o,1,'[{"id":"fixture"}]');
 insert into public.stories_character_portraits(user_id,character_id,version,webp_base64)
 values(o,'fixture',v,encode(b,'base64'));
 insert into public.stories_pilot_budget(owner_id,cap_cents,enabled,expires_at)
 values(o,500,true,clock_timestamp()+interval '1 hour');
 s:=public.stories_pilot_reserve(j,o,ref,7,8);
 if s is null then raise exception 'fixture reservation failed'; end if;
 -- Emulate a trusted completed job without a provider call.
 s:=jsonb_set(s,'{revision}','4');
 s:=jsonb_set(s,'{committedCents}','150');
 s:=jsonb_set(s,'{shots}',jsonb_build_array(
  jsonb_build_object('seconds',7,'assetId',repeat('a',64),'assetSha256',repeat('c',64),'attempt',jsonb_build_object('phase','completed')),
  jsonb_build_object('seconds',8,'assetId',repeat('b',64),'assetSha256',repeat('d',64),'attempt',jsonb_build_object('phase','completed'))));
 update public.stories_pilot_jobs set revision=4,committed_cents=150,state=s where id=j;
 insert into public.stories_pilot_submission_grants(job_id,owner_id,reference,synthetic_only,temporary_atlas_media_consent,spend_approved,expires_at)
 values(j,o,ref,true,true,true,clock_timestamp()+interval '1 hour');
 if has_function_privilege('anon','public.stories_pilot_export_read(uuid,uuid,integer)','EXECUTE')
 or has_function_privilege('authenticated','public.stories_pilot_export_record(uuid,uuid,integer,jsonb)','EXECUTE')
 or has_table_privilege('service_role','public.stories_pilot_exports','INSERT')
 then raise exception 'unexpected direct export privilege'; end if;
end $$;

-- Same exact revision must be passed through both real SQL RPCs.
set local role service_role;
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000001';
 j constant uuid := '00000000-0000-4000-8000-000000000002';
 other_owner constant uuid := '00000000-0000-4000-8000-000000000099';
 receipt jsonb := jsonb_build_object('kind','stored-export','private',true,'ownerId',o,
  'jobId',j,'revision',4,'mediaType','video/mp4','sha256',repeat('e',64),'seconds',15,
  'sourceAssets',jsonb_build_array(repeat('a',64),repeat('b',64)));
begin
 if public.stories_pilot_export_record(o,j,4,receipt) is distinct from true
 then raise exception 'authorized record failed'; end if;
 if public.stories_pilot_export_read(o,j,4) is distinct from receipt
 then raise exception 'authorized read failed'; end if;
 if public.stories_pilot_export_record(o,j,4,receipt) is distinct from true
 then raise exception 'idempotent record failed'; end if;
 if public.stories_pilot_export_record(o,j,4,jsonb_set(receipt,'{sha256}',to_jsonb(repeat('f',64)))) is distinct from false
 then raise exception 'conflicting receipt accepted'; end if;
 if public.stories_pilot_export_read(o,j,3) is not null
 or public.stories_pilot_export_read(other_owner,j,4) is not null
 or public.stories_pilot_export_record(o,j,3,jsonb_set(receipt,'{revision}','3')) is distinct from false
 or public.stories_pilot_export_record(other_owner,j,4,jsonb_set(receipt,'{ownerId}',to_jsonb(other_owner))) is distinct from false
 then raise exception 'stale or foreign export accepted'; end if;
end $$;
reset role;
update public.stories_pilot_budget set enabled=false,expires_at=clock_timestamp()-interval '1 second';
set local role service_role;
do $$
begin
 if public.stories_pilot_export_read('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',4) is null
 then raise exception 'paid media should remain readable after budget expiry'; end if;
end $$;
reset role;
update public.stories_pilot_submission_grants set revoked_at=clock_timestamp();
set local role service_role;
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000001';
 j constant uuid := '00000000-0000-4000-8000-000000000002';
 receipt jsonb := jsonb_build_object('kind','stored-export','private',true,'ownerId',o,'jobId',j,
 'revision',4,'mediaType','video/mp4','sha256',repeat('e',64),'seconds',15,
 'sourceAssets',jsonb_build_array(repeat('a',64),repeat('b',64)));
begin
 if public.stories_pilot_export_read(o,j,4) is not null
 or public.stories_pilot_export_record(o,j,4,receipt) is distinct from false
 then raise exception 'revoked grant accepted'; end if;
end $$;
reset role;
rollback;
\echo 'Stories PostgreSQL export revision fixture passed (rollback only)'
