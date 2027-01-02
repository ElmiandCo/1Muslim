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
\ir ../supabase/schema-review/stories-pilot-erasure-quarantine.sql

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
 -- Paid admission must leave revision, exposure and attempts untouched on
 -- missing, expired or revoked consent, and on changed approved bytes.
 -- Run the actual service-only CAS function; no provider calls.
 declare
  claimed jsonb := jsonb_set(jsonb_set(jsonb_set(s,'{revision}','1'),'{committedCents}','70'),
   '{shots,0,attempt}','{"id":"fixture-claim","phase":"submitting","operation":null}');
  admission_case text;
 begin
  foreach admission_case in array array['missing','expired','revoked','tampered','valid'] loop
   if admission_case='expired' then
    insert into public.stories_pilot_submission_grants(job_id,owner_id,reference,synthetic_only,temporary_atlas_media_consent,spend_approved,granted_at,expires_at)
    values(j,o,ref,true,true,true,clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour');
   elsif admission_case='revoked' then
    update public.stories_pilot_submission_grants set granted_at=clock_timestamp()-interval '1 minute',expires_at=clock_timestamp()+interval '1 hour',revoked_at=clock_timestamp() where job_id=j;
   elsif admission_case='tampered' then
    update public.stories_pilot_submission_grants set revoked_at=null where job_id=j;
    update public.stories_character_portraits set webp_base64=encode(convert_to('different-fixture','UTF8'),'base64') where user_id=o and character_id='fixture' and version=v;
   elsif admission_case='valid' then
    update public.stories_character_portraits set webp_base64=encode(b,'base64') where user_id=o and character_id='fixture' and version=v;
   end if;
   if public.stories_pilot_cas(j,o,0,claimed) is distinct from (admission_case='valid')
   then raise exception 'paid admission result mismatch: %',admission_case; end if;
   if admission_case<>'valid' and not exists(select 1 from public.stories_pilot_jobs where id=j and revision=0 and committed_cents=0 and state=s)
   then raise exception 'denied admission changed job: %',admission_case; end if;
  end loop;
  if not exists(select 1 from public.stories_pilot_jobs where id=j and revision=1 and committed_cents=70 and state=claimed)
  then raise exception 'valid paid admission did not persist'; end if;
  -- Match the actual caller: each mutation executes in its own statement.
  if public.stories_pilot_journal_begin(j,o,0,'fixture-claim') is distinct from true
  then raise exception 'prediction journal admission failed'; end if;
  if public.stories_pilot_upload_begin(j,o,0,'fixture-claim') is distinct from true
  then raise exception 'upload admission failed'; end if;
  if public.stories_pilot_upload_begin(j,o,0,'fixture-claim') is distinct from false
  then raise exception 'upload admission not insert-once'; end if;
  if has_function_privilege('anon','public.stories_pilot_upload_begin(uuid,uuid,integer,text)','EXECUTE')
  or has_function_privilege('authenticated','public.stories_pilot_upload_record(uuid,uuid,integer,text,text)','EXECUTE')
  or has_function_privilege('authenticated','public.stories_pilot_erasure_upload_inventory(uuid)','EXECUTE')
  then raise exception 'unexpected upload exposure privilege'; end if;
  update public.stories_pilot_submission_grants set revoked_at=clock_timestamp() where job_id=j;
  if public.stories_pilot_upload_record(j,o,0,'fixture-claim',repeat('a',64)) is distinct from true
  then raise exception 'late upload receipt rejected'; end if;
  if public.stories_pilot_upload_record(j,o,0,'fixture-claim',repeat('a',64)) is distinct from true
  then raise exception 'idempotent upload receipt rejected'; end if;
  if public.stories_pilot_upload_record(j,o,0,'fixture-claim',null) is distinct from false
  then raise exception 'uncertain receipt overwrote success'; end if;
  if public.stories_pilot_upload_record(j,'00000000-0000-4000-8000-000000000099',0,'fixture-claim',repeat('a',64)) is distinct from false
  then raise exception 'foreign upload receipt accepted'; end if;
  if not exists(select 1 from public.stories_pilot_journal journal where journal.job_id=j and journal.attempt_id='fixture-claim' and journal.upload_phase='uploaded' and journal.phase='begun' and journal.operation is null)
  then raise exception 'late upload-only receipt did not persist independently'; end if;
  if public.stories_pilot_cas(j,o,1,jsonb_set(jsonb_set(claimed,'{revision}','2'),'{cancelled}','true')) is distinct from true
  then raise exception 'revocation prevented zero-cost cancellation'; end if;
  -- Restore the independent completed-export fixture below. This is a
  -- disposable transaction, not a production refund or retry mechanism.
  delete from public.stories_pilot_journal where job_id=j and attempt_id='fixture-claim';
  delete from public.stories_pilot_submission_grants where job_id=j;
 end;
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
-- Account erasure quarantine: the real auth.users delete path must disable
-- new work and existing media before an asynchronous storage cleanup consumer.
-- Unrelated account removal must not create a pilot erasure request.
insert into auth.users values('00000000-0000-4000-8000-000000000099');
delete from auth.users where id='00000000-0000-4000-8000-000000000099';
do $$
begin
 if exists(select 1 from public.stories_pilot_erasure_queue)
 then raise exception 'unrelated deletion enqueued'; end if;
 if has_table_privilege('authenticated','public.stories_pilot_erasure_queue','SELECT')
 or has_table_privilege('service_role','public.stories_pilot_erasure_queue','DELETE')
 or has_function_privilege('service_role','public.stories_pilot_quarantine_deleted_owner()','EXECUTE')
 then raise exception 'unexpected erasure quarantine privilege'; end if;
end $$;
-- Restore live authorization to prove deletion itself revokes it, not previous fixture.
update public.stories_pilot_budget set enabled=true,expires_at=clock_timestamp()+interval '1 hour';
update public.stories_pilot_submission_grants set revoked_at=null;

-- Register a real outstanding Storage writer before deletion. No network call.
do $$
begin
 if has_table_privilege('service_role','public.stories_pilot_media_writes','INSERT')
 or has_function_privilege('authenticated','public.stories_pilot_media_write_begin(uuid,uuid,integer,jsonb,uuid)','EXECUTE')
 or has_function_privilege('anon','public.stories_pilot_media_write_settle(uuid,uuid,integer,uuid)','EXECUTE')
 then raise exception 'unexpected writer ticket privileges'; end if;
end $$;
set local role service_role;
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000001';
 j constant uuid := '00000000-0000-4000-8000-000000000002';
 w constant uuid := '00000000-0000-4000-8000-000000000055';
 r jsonb := jsonb_build_object('characterId','fixture','version','00000000-0000-4000-8000-000000000003','sha256',encode(sha256(convert_to('synthetic-sql-fixture','UTF8')),'hex'));
begin
 if public.stories_pilot_media_write_begin(o,j,4,r,w) is distinct from true
 then raise exception 'writer ticket claim failed'; end if;
 if public.stories_pilot_media_write_begin(o,j,4,r,w) is distinct from false
 then raise exception 'writer ticket replay guard failed'; end if;
 if public.stories_pilot_media_write_begin(o,j,3,r,'00000000-0000-4000-8000-000000000056') is distinct from false
 or public.stories_pilot_erasure_registered_writers_idle(o) is distinct from false
 then raise exception 'stale writer ticket or idle guard failed'; end if;
end $$;
reset role;

-- Historical/ambiguous receipts must survive quarantine and remain discoverable,
-- even when the current job JSON no longer contains that attempt.
insert into public.stories_pilot_journal(job_id,owner_id,shot,attempt_id,phase,operation,recorded_at)
values
 ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001',0,'historic','accepted','op-historic',clock_timestamp()),
 ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001',0,'late','begun',null,null),
 ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001',1,'unknown','uncertain',null,clock_timestamp());
do $$
begin
 if has_function_privilege('anon','public.stories_pilot_erasure_provider_inventory(uuid)','EXECUTE')
 or has_function_privilege('authenticated','public.stories_pilot_erasure_provider_inventory(uuid)','EXECUTE')
 or has_table_privilege('service_role','public.stories_pilot_journal','SELECT')
 then raise exception 'unexpected inventory privilege'; end if;
end $$;
set local role service_role;
do $$
begin
 if public.stories_pilot_erasure_provider_inventory('00000000-0000-4000-8000-000000000001') is not null
 then raise exception 'live account exposed erasure inventory'; end if;
end $$;
reset role;

delete from auth.users where id='00000000-0000-4000-8000-000000000001';
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000001';
 j constant uuid := '00000000-0000-4000-8000-000000000002';
begin
 if not exists(select 1 from public.stories_pilot_erasure_queue where owner_id=o)
 or not exists(select 1 from public.stories_pilot_budget where owner_id=o and not enabled and cap_cents=500 and reserved_cents=230)
 or not exists(select 1 from public.stories_pilot_jobs where id=j and revision=5 and committed_cents=150 and state->'cancelled'='true'::jsonb and state->'revision'='5'::jsonb)
 or not exists(select 1 from public.stories_pilot_submission_grants where job_id=j and revoked_at is not null)
 then raise exception 'account deletion did not quarantine pilot atomically'; end if;
 -- Deliberately retained until actual provider/storage erasure; never claim bytes deleted.
 if not exists(select 1 from public.stories_pilot_exports where job_id=j)
 then raise exception 'cleanup evidence removed before verified erasure'; end if;
end $$;
set local role service_role;
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000001';
 j constant uuid := '00000000-0000-4000-8000-000000000002';
 r jsonb := jsonb_build_object('characterId','fixture','version','00000000-0000-4000-8000-000000000003','sha256',encode(sha256(convert_to('synthetic-sql-fixture','UTF8')),'hex'));
begin
 if public.stories_pilot_export_read(o,j,4) is not null
 or public.stories_pilot_authorize_media(o,j,5,r) is distinct from false
 or public.stories_pilot_reserve('00000000-0000-4000-8000-000000000004',o,r,7,8) is not null
 then raise exception 'deleted owner retained media or new spending authorization'; end if;
end $$;
reset role;

set local role service_role;
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000001';
 j constant uuid := '00000000-0000-4000-8000-000000000002';
 w constant uuid := '00000000-0000-4000-8000-000000000055';
 foreign_owner constant uuid := '00000000-0000-4000-8000-000000000099';
 r jsonb := jsonb_build_object('characterId','fixture','version','00000000-0000-4000-8000-000000000003','sha256',encode(sha256(convert_to('synthetic-sql-fixture','UTF8')),'hex'));
begin
 if public.stories_pilot_erasure_registered_writers_idle(o) is distinct from false
 or public.stories_pilot_media_write_begin(o,j,5,r,'00000000-0000-4000-8000-000000000057') is distinct from false
 or public.stories_pilot_media_write_settle(foreign_owner,j,4,w) is distinct from false
 or public.stories_pilot_media_write_settle(o,j,5,w) is distinct from false
 or public.stories_pilot_erasure_registered_writers_idle(o) is distinct from false
 then raise exception 'quarantine or foreign ticket settlement failed'; end if;
 -- Separate mutations from STABLE readers: within a single SQL expression the
 -- reader sees the statement's original snapshot, not a preceding volatile write.
 if public.stories_pilot_media_write_settle(o,j,4,w) is distinct from true
 then raise exception 'late exact writer settlement failed'; end if;
 if public.stories_pilot_media_write_settle(o,j,4,w) is distinct from true
 then raise exception 'writer settlement replay failed'; end if;
 if public.stories_pilot_erasure_registered_writers_idle(o) is distinct from true
 or public.stories_pilot_erasure_registered_writers_idle(foreign_owner) is distinct from false
 then raise exception 'post-settlement idle predicate failed'; end if;
end $$;
reset role;

-- A settled writer plus a historical queue row is not enough if quarantine
-- invariants were broken. Every mutation here is a disposable fixture only.
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000001';
 j constant uuid := '00000000-0000-4000-8000-000000000002';
 w constant uuid := '00000000-0000-4000-8000-000000000055';
 foreign_owner constant uuid := '00000000-0000-4000-8000-000000000099';
begin
 insert into auth.users values(o);
 if public.stories_pilot_erasure_registered_writers_idle(o) is distinct from false
 then raise exception 'restored account reported drained'; end if;
 delete from auth.users where id=o;
 update public.stories_pilot_budget set enabled=true where owner_id=o;
 if public.stories_pilot_erasure_registered_writers_idle(o) is distinct from false
 then raise exception 'enabled budget reported drained'; end if;
 update public.stories_pilot_budget set enabled=false where owner_id=o;
 update public.stories_pilot_jobs set state=jsonb_set(state,'{cancelled}','false'::jsonb) where id=j;
 if public.stories_pilot_erasure_registered_writers_idle(o) is distinct from false
 then raise exception 'uncancelled job reported drained'; end if;
 update public.stories_pilot_jobs set state=jsonb_set(state,'{cancelled}','true'::jsonb) where id=j;
 update public.stories_pilot_submission_grants set revoked_at=null where job_id=j;
 if public.stories_pilot_erasure_registered_writers_idle(o) is distinct from false
 then raise exception 'live grant reported drained'; end if;
 update public.stories_pilot_submission_grants set revoked_at=clock_timestamp() where job_id=j;
 update public.stories_pilot_media_writes set owner_id=foreign_owner where write_id=w;
 if public.stories_pilot_erasure_registered_writers_idle(o) is distinct from false
 then raise exception 'mismatched settled ticket reported drained'; end if;
 update public.stories_pilot_media_writes set owner_id=o where write_id=w;
 if public.stories_pilot_erasure_registered_writers_idle(o) is distinct from true
 or public.stories_pilot_erasure_registered_writers_idle(null) is distinct from false
 then raise exception 'quarantine recovery or null owner guard failed'; end if;
end $$;

-- Read only: the cleanup owner gets every historical attempt, not merely the
-- latest shot. A late accepted operation must appear on a fresh snapshot.
set local role service_role;
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000001';
 j constant uuid := '00000000-0000-4000-8000-000000000002';
 got jsonb;
begin
 got:=public.stories_pilot_erasure_provider_inventory(o);
 if jsonb_array_length(got) is distinct from 3
 or got->0->>'operation' is distinct from 'op-historic'
 or got->1->>'phase' is distinct from 'begun'
 or got->2->>'phase' is distinct from 'uncertain'
 or public.stories_pilot_erasure_provider_inventory('00000000-0000-4000-8000-000000000099') is not null
 then raise exception 'historical/ambiguous inventory mismatch'; end if;
 if public.stories_pilot_journal_record(j,o,0,'late','op-late') is distinct from true
 then raise exception 'late receipt not recorded'; end if;
 got:=public.stories_pilot_erasure_provider_inventory(o);
 if got->1->>'phase' is distinct from 'accepted' or got->1->>'operation' is distinct from 'op-late'
 then raise exception 'late receipt missing from inventory'; end if;
end $$;
reset role;
-- Overflow must not return a truncated success list. Test-only rows, rolled back.
insert into public.stories_pilot_journal(job_id,owner_id,shot,attempt_id)
select '00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001',1,'overflow-'||n
from generate_series(1,62) n;
set local role service_role;
do $$
begin
 if public.stories_pilot_erasure_provider_inventory('00000000-0000-4000-8000-000000000001') is not null
 then raise exception 'partial overflow inventory returned'; end if;
end $$;
reset role;


-- Disposable second-owner setup ONLY; no live budget reassignment.
do $$
declare
 old_owner constant uuid := '00000000-0000-4000-8000-000000000001';
 o constant uuid := '00000000-0000-4000-8000-000000000081';
 j constant uuid := '00000000-0000-4000-8000-000000000082';
 d constant uuid := '00000000-0000-4000-8000-000000000083';
begin
 if public.stories_pilot_erasure_claim_unsubmitted_drain(old_owner,d) is distinct from false
 then raise exception 'historical provider job obtained unsubmitted drain'; end if;
 if has_function_privilege('anon','public.stories_pilot_erasure_claim_unsubmitted_drain(uuid,uuid)','EXECUTE')
 or has_function_privilege('authenticated','public.stories_pilot_erasure_authorize_unsubmitted_drain(uuid,uuid)','EXECUTE')
 or has_function_privilege('service_role','public.stories_pilot_erasure_unsubmitted_eligible(uuid)','EXECUTE')
 then raise exception 'unexpected drain privileges'; end if;
 insert into auth.users values(o);
 update public.stories_pilot_budget set owner_id=o,enabled=true,expires_at=clock_timestamp()+interval '1 hour';
 if public.stories_pilot_reserve(j,o,jsonb_build_object('characterId','fixture','version','00000000-0000-4000-8000-000000000084','sha256',repeat('a',64)),7,8) is null
 then raise exception 'never-submitted reserve fixture failed'; end if;
 if public.stories_pilot_erasure_claim_unsubmitted_drain(o,d) is distinct from false
 then raise exception 'live owner got a drain'; end if;
 delete from auth.users where id=o;
end $$;
set local role service_role;
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000081';
 d constant uuid := '00000000-0000-4000-8000-000000000083';
 other_d constant uuid := '00000000-0000-4000-8000-000000000085';
begin
 -- Separate each RPC into its own statement, matching the actual caller.
 -- STABLE reads share their calling statement's snapshot; a boolean OR
 -- expression does not guarantee either evaluation order or fresh visibility
 -- of an earlier VOLATILE claim's writes.
 if public.stories_pilot_erasure_authorize_unsubmitted_drain(o,d) is distinct from false
 then raise exception 'unclaimed drain authorized'; end if;
 if public.stories_pilot_erasure_claim_unsubmitted_drain(o,d) is distinct from true
 then raise exception 'eligible drain claim denied'; end if;
 if public.stories_pilot_erasure_authorize_unsubmitted_drain(o,d) is distinct from true
 then raise exception 'newly claimed drain not authorized'; end if;
 if public.stories_pilot_erasure_claim_unsubmitted_drain(o,d) is distinct from true
 then raise exception 'idempotent drain claim denied'; end if;
 if public.stories_pilot_erasure_claim_unsubmitted_drain(o,other_d) is distinct from false
 then raise exception 'competing drain claim accepted'; end if;
 if public.stories_pilot_erasure_authorize_unsubmitted_drain(o,other_d) is distinct from false
 then raise exception 'competing drain authorized'; end if;
 if public.stories_pilot_erasure_authorize_unsubmitted_drain(o,d) is distinct from true
 then raise exception 'original drain lost after competing claim'; end if;
 if public.stories_pilot_erasure_authorize_unsubmitted_drain(null,d) is distinct from false
 then raise exception 'null-owner drain authorized'; end if;
end $$;
reset role;
-- Corrupted persisted state must not be treated as proof that there was
-- no provider submission. These are rollback-only fixture mutations.
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000081';
 j constant uuid := '00000000-0000-4000-8000-000000000082';
 d constant uuid := '00000000-0000-4000-8000-000000000083';
 original jsonb;
 bad jsonb;
begin
 select state into strict original from public.stories_pilot_jobs where id=j;
 foreach bad in array array[
  jsonb_set(original,'{ownerId}',to_jsonb('00000000-0000-4000-8000-000000000099'::uuid)),
  jsonb_set(original,'{id}',to_jsonb('00000000-0000-4000-8000-000000000099'::uuid)),
  jsonb_set(original,'{revision}','999'::jsonb),
  jsonb_set(original,'{reservedCents}','0'::jsonb),
  original || '{"unexpected":true}'::jsonb,
  jsonb_set(original,'{shots}',(original->'shots') || '[{"attempt":{"id":"hidden"}}]'::jsonb),
  jsonb_set(original,'{shots}','{}'::jsonb),
  jsonb_set(original,'{shots,0}',(original->'shots'->0)||'{"unexpected":true}'::jsonb)
 ] loop
  update public.stories_pilot_jobs set state=bad where id=j;
  if public.stories_pilot_erasure_authorize_unsubmitted_drain(o,d) is distinct from false
  then raise exception 'malformed snapshot authorized a drain'; end if;
 end loop;
 update public.stories_pilot_jobs set state=original where id=j;
 if public.stories_pilot_erasure_authorize_unsubmitted_drain(o,d) is distinct from true
 then raise exception 'valid restored snapshot denied'; end if;
end $$;
update public.stories_pilot_jobs set committed_cents=70 where id='00000000-0000-4000-8000-000000000082';
do $$
begin
 if public.stories_pilot_erasure_authorize_unsubmitted_drain('00000000-0000-4000-8000-000000000081','00000000-0000-4000-8000-000000000083') is distinct from false
 then raise exception 'committed exposure did not invalidate drain'; end if;
end $$;
update public.stories_pilot_jobs set committed_cents=0 where id='00000000-0000-4000-8000-000000000082';
insert into public.stories_pilot_journal(job_id,owner_id,shot,attempt_id)
values('00000000-0000-4000-8000-000000000082','00000000-0000-4000-8000-000000000081',0,'late-fixture');
do $$
begin
 if public.stories_pilot_erasure_authorize_unsubmitted_drain('00000000-0000-4000-8000-000000000081','00000000-0000-4000-8000-000000000083') is distinct from false
 or not exists(select 1 from public.stories_pilot_budget where reserved_cents=460 and not enabled)
 then raise exception 'late journal or preserved accounting guard failed'; end if;
end $$;

rollback;
\echo 'Stories PostgreSQL export revision fixture passed (rollback only)'


-- The preceding regression remains rollback-only. This separate multi-session
-- test requires committed synthetic setup visible across connections. It runs
-- ONLY in the existing disposable, network-none PostgreSQL 17 CI container,
-- connected on loopback as its bootstrap user. CI destroys the entire instance.
do $$
begin
 if current_database()<>'postgres' or current_user<>'postgres'
 or inet_server_addr() is distinct from '127.0.0.1'::inet
 or current_setting('server_version_num')::integer not between 170000 and 179999
 then raise exception 'concurrency fixture requires disposable local PostgreSQL 17'; end if;
end $$;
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
\ir ../supabase/schema-review/stories-pilot-erasure-quarantine.sql


create extension dblink;
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000101';
 j constant uuid := '00000000-0000-4000-8000-000000000102';
 v constant uuid := '00000000-0000-4000-8000-000000000103';
 b constant bytea := convert_to('synthetic-concurrent-claim','UTF8');
 ref jsonb := jsonb_build_object('characterId','fixture','version',v,'sha256',encode(sha256(b),'hex'));
begin
 insert into auth.users values(o);
 insert into public.stories_character_libraries values(o,1,'[{"id":"fixture"}]');
 insert into public.stories_character_portraits(user_id,character_id,version,webp_base64)
 values(o,'fixture',v,encode(b,'base64'));
 insert into public.stories_pilot_budget(owner_id,cap_cents,enabled,expires_at)
 values(o,500,true,clock_timestamp()+interval '1 hour');
 if public.stories_pilot_reserve(j,o,ref,7,8) is null then raise exception 'race fixture reserve failed'; end if;
 insert into public.stories_pilot_submission_grants(job_id,owner_id,reference,synthetic_only,temporary_atlas_media_consent,spend_approved,granted_at,expires_at)
 values(j,o,ref,true,true,true,clock_timestamp()-interval '1 minute',clock_timestamp()+interval '1 hour');
end $$;
commit;

-- Observe actual lock waits, not timing guesses. Remote sessions have bounded
-- statement/lock timeouts and are closed if the psql fixture fails.
select dblink_connect('stories_claim','dbname=postgres user=postgres application_name=stories_fixture_claim');
select dblink_connect('stories_revoke','dbname=postgres user=postgres application_name=stories_fixture_revoke');
select dblink_exec('stories_claim','set statement_timeout = ''15s''');
select dblink_exec('stories_revoke','set statement_timeout = ''15s''');
select dblink_exec('stories_claim','set lock_timeout = ''12s''');
select dblink_exec('stories_revoke','set lock_timeout = ''12s''');

do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000101';
 j constant uuid := '00000000-0000-4000-8000-000000000102';
 original jsonb;
 claimed jsonb;
 claim_sql text;
 revoke_sql text;
 ok boolean;
 waiting boolean := false;
begin
 select state into strict original from public.stories_pilot_jobs where id=j;
 claimed:=jsonb_set(jsonb_set(jsonb_set(original,'{revision}','1'),'{committedCents}','70'),
  '{shots,0,attempt}','{"id":"race-claim","phase":"submitting","operation":null}');
 claim_sql:=format('select public.stories_pilot_cas(%L::uuid,%L::uuid,0,%L::jsonb)',j,o,claimed);
 revoke_sql:=format('update public.stories_pilot_submission_grants set revoked_at=clock_timestamp() where job_id=%L::uuid',j);

 -- Revocation holds the row first. The paid claim must wait, then see the
 -- committed revocation and reject without mutating the job or exposure.
 perform dblink_exec('stories_revoke','begin');
 if dblink_exec('stories_revoke',revoke_sql) is distinct from 'UPDATE 1'
 then raise exception 'race fixture revoke did not find grant'; end if;
 if dblink_send_query('stories_claim',claim_sql) is distinct from 1
 then raise exception 'race fixture claim did not start'; end if;
 for n in 1..100 loop
  perform pg_stat_clear_snapshot();
  select exists(select 1 from pg_stat_activity where application_name='stories_fixture_claim' and wait_event_type='Lock') into waiting;
  exit when waiting;
  perform pg_sleep(0.05);
 end loop;
 if not waiting then raise exception 'paid claim failed to serialize with grant revocation'; end if;
 perform dblink_exec('stories_revoke','commit');
 select result into strict ok from dblink_get_result('stories_claim') as r(result boolean);
 perform result from dblink_get_result('stories_claim') as r(result boolean);
 if ok is distinct from false or not exists(select 1 from public.stories_pilot_jobs where id=j and revision=0 and committed_cents=0 and state=original)
 then raise exception 'revocation-first admission changed job'; end if;

 -- Restore ONLY the synthetic grant via the remote autocommit connection.
 if dblink_exec('stories_revoke',format('update public.stories_pilot_submission_grants set revoked_at=null where job_id=%L::uuid',j)) is distinct from 'UPDATE 1'
 then raise exception 'race fixture restore failed'; end if;
 -- Claim holds the grant row first. A concurrent revocation must wait;
 -- after the claim commits it must still revoke, with exposure preserved.
 perform dblink_exec('stories_claim','begin');
 select result into strict ok from dblink('stories_claim',claim_sql) as r(result boolean);
 if ok is distinct from true then raise exception 'valid concurrent claim denied'; end if;
 if dblink_send_query('stories_revoke',revoke_sql||' returning true') is distinct from 1
 then raise exception 'race fixture second revoke did not start'; end if;
 waiting:=false;
 for n in 1..100 loop
  perform pg_stat_clear_snapshot();
  select exists(select 1 from pg_stat_activity where application_name='stories_fixture_revoke' and wait_event_type='Lock') into waiting;
  exit when waiting;
  perform pg_sleep(0.05);
 end loop;
 if not waiting then raise exception 'revocation failed to serialize with admitted paid claim'; end if;
 perform dblink_exec('stories_claim','commit');
 select result into strict ok from dblink_get_result('stories_revoke') as r(result boolean);
 perform result from dblink_get_result('stories_revoke') as r(result boolean);
 if ok is distinct from true
 or not exists(select 1 from public.stories_pilot_jobs where id=j and revision=1 and committed_cents=70 and state=claimed)
 or not exists(select 1 from public.stories_pilot_submission_grants where job_id=j and revoked_at is not null)
 then raise exception 'claim-first revocation or conservative exposure mismatch'; end if;
 if public.stories_pilot_authorize_media(o,j,1,original->'reference') is distinct from false
 then raise exception 'revoked grant still authorizes transport'; end if;
end $$;
select dblink_disconnect('stories_claim');
select dblink_disconnect('stories_revoke');
\echo 'Stories concurrent paid claim/revocation fixture passed (disposable local instance only)'


-- Real admission -> account deletion -> late upload-only receipt. Reuse the
-- already admitted synthetic attempt in the disposable concurrency fixture;
-- restore its revoked grant only inside this rollback-only test. No transport.
begin;
update public.stories_pilot_submission_grants set revoked_at=null
where job_id='00000000-0000-4000-8000-000000000102';
set local role service_role;
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000101';
 j constant uuid := '00000000-0000-4000-8000-000000000102';
begin
 if public.stories_pilot_journal_begin(j,o,0,'race-claim') is distinct from true
 then raise exception 'deletion fixture journal admission failed'; end if;
 if public.stories_pilot_upload_begin(j,o,0,'race-claim') is distinct from true
 then raise exception 'deletion fixture upload admission failed'; end if;
 if public.stories_pilot_erasure_provider_inventory(o) is not null
 or public.stories_pilot_erasure_upload_inventory(o) is not null
 then raise exception 'live owner exposed erasure inventory'; end if;
end $$;
reset role;
delete from auth.users where id='00000000-0000-4000-8000-000000000101';
set local role service_role;
do $$
declare
 o constant uuid := '00000000-0000-4000-8000-000000000101';
 j constant uuid := '00000000-0000-4000-8000-000000000102';
 foreign_owner constant uuid := '00000000-0000-4000-8000-000000000199';
 expected_provider jsonb := jsonb_build_array(jsonb_build_object('jobId',j,'shot',0,
  'attemptId','race-claim','phase','begun','operation',null));
 expected_upload jsonb := jsonb_build_array(jsonb_build_object('jobId',j,'shot',0,
  'attemptId','race-claim','phase','begun','digest',null));
begin
 if public.stories_pilot_erasure_provider_inventory(o) is distinct from expected_provider
 or public.stories_pilot_erasure_upload_inventory(o) is distinct from expected_upload
 then raise exception 'quarantine lost admitted upload evidence'; end if;
 if public.stories_pilot_upload_begin(j,o,0,'race-claim') is distinct from false
 or public.stories_pilot_upload_record(j,foreign_owner,0,'race-claim',repeat('c',64)) is distinct from false
 or public.stories_pilot_erasure_upload_inventory(foreign_owner) is not null
 then raise exception 'deleted owner replay or foreign receipt accepted'; end if;
 if public.stories_pilot_upload_record(j,o,0,'race-claim',repeat('c',64)) is distinct from true
 then raise exception 'late upload-only receipt lost after deletion'; end if;
 if public.stories_pilot_upload_record(j,o,0,'race-claim',repeat('c',64)) is distinct from true
 or public.stories_pilot_upload_record(j,o,0,'race-claim',null) is distinct from false
 then raise exception 'late upload receipt idempotency or conflict failed'; end if;
 expected_upload:=jsonb_set(jsonb_set(expected_upload,'{0,phase}','"uploaded"'),'{0,digest}',to_jsonb(repeat('c',64)));
 if public.stories_pilot_erasure_upload_inventory(o) is distinct from expected_upload
 or public.stories_pilot_erasure_provider_inventory(o) is distinct from expected_provider
 then raise exception 'late upload evidence missing or fabricated prediction'; end if;
end $$;
reset role;
rollback;
\echo 'Stories account-deletion late upload-only receipt fixture passed (rollback only)'
