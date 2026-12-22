-- Disposable PostgreSQL only. Run from repository root:
-- createdb live_recents_test
-- psql -X -v ON_ERROR_STOP=1 -d live_recents_test -f scripts/live-recents-disposable-db.sql
-- Never run against Supabase/live databases. Uses mock auth.uid() only.
\set ON_ERROR_STOP on
do $$begin
 if current_database() <> 'live_recents_test' or to_regnamespace('auth') is not null
 or to_regclass('public.live_recents_preferences') is not null then
  raise exception 'Requires an empty disposable live_recents_test database';
 end if;
end$$;
create schema auth;
create table auth.users(id uuid primary key,is_anonymous boolean not null default false);
-- Fresh cluster only; these are deliberately non-production roles.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create function auth.jwt() returns jsonb language sql stable as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
$$;
grant execute on function auth.jwt() to authenticated,service_role,anon;
grant usage on schema auth to authenticated,service_role,anon;
grant execute on function auth.uid() to authenticated,service_role,anon;
insert into auth.users(id) values
 ('00000000-0000-0000-0000-000000000001'),
 ('00000000-0000-0000-0000-000000000002');
insert into auth.users(id,is_anonymous) values ('00000000-0000-0000-0000-000000000003',true);
\ir ../supabase/schema-review/live-recents-owner-projection.sql
begin;
-- Permission checks before any fixture writes.
do $$begin
 if has_table_privilege('anon','public.live_recents_references','SELECT')
 or has_table_privilege('authenticated','public.live_recents_references','INSERT')
 or has_table_privilege('authenticated','public.live_recents_references','UPDATE')
 or has_table_privilege('authenticated','public.live_recents_references','DELETE')
 or has_function_privilege('authenticated','public.live_recents_record(uuid,uuid,uuid,text,text,bigint,timestamptz,timestamptz,boolean,integer,integer,numeric)','EXECUTE')
 or has_function_privilege('anon','public.live_recents_set_pin(uuid,boolean)','EXECUTE')
 or has_function_privilege('service_role','public.live_recents_trim_ordinary(uuid)','EXECUTE')
 or has_function_privilege('anon','public.live_recents_compact_removed(uuid)','EXECUTE')
 or has_function_privilege('authenticated','public.live_recents_compact_removed(uuid)','EXECUTE')
 or has_function_privilege('service_role','public.live_recents_compact_removed(uuid)','EXECUTE')
 or has_function_privilege('anon','public.live_recents_remove(uuid)','EXECUTE')
 or has_function_privilege('service_role','public.live_recents_remove(uuid)','EXECUTE')
 or not has_function_privilege('authenticated','public.live_recents_remove(uuid)','EXECUTE')
 or has_table_privilege('authenticated','public.live_recents_removed','SELECT')
 or has_table_privilege('authenticated','public.live_recents_removed','INSERT')
 or has_table_privilege('service_role','public.live_recents_removed','SELECT') then
  raise exception 'Unexpected grants';
 end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select public.live_recents_set_consent(true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
select public.live_recents_set_consent(true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin
 if public.live_recents_set_consent(true) is not null then raise exception 'Guest consent accepted'; end if;
end$$;
select set_config('request.jwt.claims','{}',true);
do $$begin
 if public.live_recents_set_consent(true) is not null then raise exception 'Guest consent accepted without claim'; end if;
end$$;
reset role;
-- Exercise the named table constraints independently of the trusted RPC
-- guards. Every rejected INSERT is rolled back by the exception block.
do $$
declare r record; actual_constraint text;
begin
 for r in select * from (values
  ('image'::text,0::integer,null::integer,'live_recents_valid_likes'::text),
  ('video',null,0,'live_recents_valid_comments'),
  ('post',-1,null,'live_recents_valid_likes'),
  ('post',null,-1,'live_recents_valid_comments')
 ) as cases(kind,likes,comments,expected_constraint)
 loop
  begin
   insert into public.live_recents_references
    (owner_id,activity_id,kind,status,source_version,activity_at,updated_at,likes,comments)
   values ('00000000-0000-0000-0000-000000000001',gen_random_uuid(),r.kind,'ready',1,now(),now(),r.likes,r.comments);
   raise exception 'Unexpected acceptance of invalid counts';
  exception when check_violation then
   get stacked diagnostics actual_constraint = constraint_name;
   if actual_constraint is distinct from r.expected_constraint then
    raise exception 'Wrong CHECK: expected %, got %',r.expected_constraint,actual_constraint;
   end if;
  end;
 end loop;
end$$;
set local role service_role;
do $$
declare a uuid:='00000000-0000-0000-0000-000000000001';
 b uuid:='00000000-0000-0000-0000-000000000002';
 g uuid; gb uuid; i int; ts timestamptz:=transaction_timestamp()-interval '2 hours';
begin
 select generation into g from public.live_recents_preferences where owner_id=a;
 select generation into gb from public.live_recents_preferences where owner_id=b;
 if g is null or gb is null then raise exception 'Missing service-role preference generations'; end if;
 if not public.live_recents_record(a,g,'10000000-0000-0000-0000-000000000001','image','running',1,ts,ts,true,null,null,20)
 or not public.live_recents_record(b,gb,'10000000-0000-0000-0000-000000000002','post','ready',1,ts,ts,true,1,0,null) then
  raise exception 'Initial events rejected';
 end if;
 -- Counts are optional for posts and forbidden on all other kinds. A verified
 -- post may be created before metrics are available; the later retention
 -- loop will age out this older ordinary reference.
 if not public.live_recents_record(a,g,'10000000-0000-0000-0000-000000000006','post','ready',1,ts,ts,true,null,null,null)
 or public.live_recents_record(a,g,'10000000-0000-0000-0000-000000000007','image','running',1,ts,ts,true,0,null,20)
 or public.live_recents_record(a,g,'10000000-0000-0000-0000-000000000008','video','running',1,ts,ts,true,null,0,null)
 or public.live_recents_record(a,g,'10000000-0000-0000-0000-000000000009','post','ready',1,ts,ts,true,-1,null,null)
 or public.live_recents_record(a,g,'10000000-0000-0000-0000-000000000010','post','ready',1,ts,ts,true,null,-1,null)
 then raise exception 'Invalid optional counts contract'; end if;
 -- Ordinary references and indeterminate creative jobs MUST accept NULL progress.
 if not public.live_recents_record(a,g,'10000000-0000-0000-0000-000000000003','video','running',1,ts,ts,true,null,null,null)
 or public.live_recents_record(a,g,'10000000-0000-0000-0000-000000000004','post','ready',1,ts,ts,true,0,0,100)
 or public.live_recents_record(a,g,'10000000-0000-0000-0000-000000000005','image','running',1,ts,ts,true,null,null,100)
 then raise exception 'Invalid optional progress contract'; end if;
 for i in 1..52 loop
  if not public.live_recents_record(a,g,('20000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,
   'post','ready',1,ts+i*interval '1 second',ts+i*interval '1 second',true,0,0,null) then
   raise exception 'Post insert rejected: %',i;
  end if;
 end loop;
 if public.live_recents_record(a,g,'20000000-0000-0000-0000-000000000001','post','ready',2,ts,ts+interval '2 minutes',false,2,0,null)
 or public.live_recents_record(a,g,'20000000-0000-0000-0000-000000000001','post','ready',3,now(),now(),true,3,0,null) then
  raise exception 'Quiet or meaningful replay recreated an expired reference';
 end if;
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$begin
 if (select count(*) from public.live_recents_references)<>52
 or not exists(select 1 from public.live_recents_references where activity_id='10000000-0000-0000-0000-000000000003' and progress is null)
 or not exists(select 1 from public.live_recents_references where activity_id='10000000-0000-0000-0000-000000000001' and progress=20)
 or exists(select 1 from public.live_recents_references where activity_id='20000000-0000-0000-0000-000000000001')
 or exists(select 1 from public.live_recents_references where activity_id='10000000-0000-0000-0000-000000000002')
 or public.live_recents_set_pin('10000000-0000-0000-0000-000000000002',true) then
  raise exception 'Owner isolation or trim failed';
 end if;
 if not public.live_recents_set_pin('20000000-0000-0000-0000-000000000003',true) then
  raise exception 'Own pin failed';
 end if;
end$$;
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin
 if exists(select 1 from public.live_recents_references) or exists(select 1 from public.live_recents_preferences)
 or public.live_recents_set_pin('20000000-0000-0000-0000-000000000003',false)
 or public.live_recents_set_consent(false) is not null then raise exception 'Guest claim accessed owner history'; end if;
end$$;
select set_config('request.jwt.claims','{}',true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$begin
 if (select count(*) from public.live_recents_references)<>1 then raise exception 'Owner B isolation failed'; end if;
end$$;
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$
declare a uuid:='00000000-0000-0000-0000-000000000001'; old_generation uuid; new_generation uuid;
begin
 select generation into old_generation from public.live_recents_preferences where owner_id=a;
 new_generation:=public.live_recents_set_consent(true,true);
 if new_generation=old_generation or exists(select 1 from public.live_recents_references where owner_id=a)
 or public.live_recents_record(a,old_generation,'20000000-0000-0000-0000-000000000099','post','ready',1,now(),now(),true,0,0,null)
 or exists(select 1 from public.live_recents_removed where owner_id=a)
 or (select count(*) from public.live_recents_references where owner_id<>a)<>1 then
  raise exception 'Clear isolation or stale generation rejection failed';
 end if;
end$$;
-- Owner removal: perform real operations under the owner lock; reject both
-- quiet and meaningful replay. Use new synthetic IDs after clear.
set local role service_role;
do $$
declare a uuid:='00000000-0000-0000-0000-000000000001'; g uuid;
begin
 select generation into g from public.live_recents_preferences where owner_id=a;
 if not public.live_recents_record(a,g,'50000000-0000-0000-0000-000000000001','post','ready',1,now(),now(),true)
 or not public.live_recents_record(a,g,'50000000-0000-0000-0000-000000000002','image','running',1,now(),now(),true)
 then raise exception 'Removal fixture seed failed'; end if;
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$begin
 if public.live_recents_remove('50000000-0000-0000-0000-000000000001') then raise exception 'Cross-owner removal accepted'; end if;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin
 if public.live_recents_remove('50000000-0000-0000-0000-000000000001') then raise exception 'Anonymous claim removal accepted'; end if;
end$$;
select set_config('request.jwt.claims','{}',true);
do $$begin
 if not public.live_recents_set_pin('50000000-0000-0000-0000-000000000001',true) then raise exception 'Pin before removal failed'; end if;
 if not public.live_recents_remove('50000000-0000-0000-0000-000000000001') then raise exception 'Individual removal failed'; end if;
 if public.live_recents_remove('50000000-0000-0000-0000-000000000001')
 or (select count(*) from public.live_recents_references)<>1
 or not exists(select 1 from public.live_recents_references where activity_id='50000000-0000-0000-0000-000000000002')
 then raise exception 'Duplicate removal accepted or removed another activity'; end if;
end$$;
reset role;
set local role service_role;
do $$
declare a uuid:='00000000-0000-0000-0000-000000000001'; g uuid;
begin
 select generation into g from public.live_recents_preferences where owner_id=a;
 if public.live_recents_record(a,g,'50000000-0000-0000-0000-000000000001','post','ready',2,now(),now(),true)
 or public.live_recents_record(a,g,'50000000-0000-0000-0000-000000000001','post','ready',3,now(),now(),false)
 then raise exception 'Removed reference was replayed'; end if;
end$$;
reset role;
-- Simulate a full bounded replay-fence set without thousands of activity
-- writes. Keep original events, rotate only on compaction, reject old generation.
insert into public.live_recents_removed(owner_id,activity_id,removed_at)
 select '00000000-0000-0000-0000-000000000001',gen_random_uuid(),now()-interval '1 day'
 from generate_series(1,511);
do $$
declare a uuid:='00000000-0000-0000-0000-000000000001'; old_generation uuid; new_generation uuid;
begin
 select generation into old_generation from public.live_recents_preferences where owner_id=a;
 if not public.live_recents_remove('50000000-0000-0000-0000-000000000002') then raise exception 'Active reference removal failed'; end if;
 select generation into new_generation from public.live_recents_preferences where owner_id=a;
 if new_generation=old_generation
 or (select count(*) from public.live_recents_removed where owner_id=a)<>256
 or not exists(select 1 from public.live_recents_removed where owner_id=a and activity_id='50000000-0000-0000-0000-000000000002')
 or public.live_recents_record(a,old_generation,'50000000-0000-0000-0000-000000000002','image','ready',2,now(),now(),true)
 or (select count(*) from public.live_recents_references where owner_id<>a)<>1
 then raise exception 'Fence compaction, generation or account isolation failed'; end if;
 perform public.live_recents_set_consent(true,true);
 if exists(select 1 from public.live_recents_removed where owner_id=a)
 then raise exception 'Clear did not purge replay fences'; end if;
end$$;
-- Exercise trim-triggered fence compaction on the cleared synthetic owner.
insert into public.live_recents_removed(owner_id,activity_id,removed_at)
 select '00000000-0000-0000-0000-000000000001',gen_random_uuid(),now()-interval '1 day'
 from generate_series(1,512);
insert into public.live_recents_references(owner_id,activity_id,kind,status,source_version,activity_at,updated_at)
 select '00000000-0000-0000-0000-000000000001',
 ('60000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,
 'post','ready',1,now()-interval '1 hour'+i*interval '1 second',now()
 from generate_series(1,50) as i;
do $$
declare a uuid:='00000000-0000-0000-0000-000000000001'; old_generation uuid; new_generation uuid;
begin
 select generation into old_generation from public.live_recents_preferences where owner_id=a;
 if not public.live_recents_record(a,old_generation,'60000000-0000-0000-0000-000000000051','post','ready',1,now(),now(),true) then
  raise exception 'Trigger event for trim compaction rejected';
 end if;
 select generation into new_generation from public.live_recents_preferences where owner_id=a;
 if new_generation=old_generation
 or (select count(*) from public.live_recents_removed where owner_id=a)<>256
 or not exists(select 1 from public.live_recents_removed where owner_id=a and activity_id='60000000-0000-0000-0000-000000000001')
 or (select count(*) from public.live_recents_references where owner_id=a)<>50
 or public.live_recents_record(a,old_generation,'60000000-0000-0000-0000-000000000099','post','ready',1,now(),now(),true)
 or public.live_recents_record(a,new_generation,'60000000-0000-0000-0000-000000000001','post','ready',2,now(),now(),true)
 or (select count(*) from public.live_recents_references where owner_id<>a)<>1
 then raise exception 'Trim fence compaction or owner isolation failed'; end if;
end$$;
-- Even a legacy preference cannot let a guest receive durable producer events.
insert into public.live_recents_preferences(owner_id,enabled) values ('00000000-0000-0000-0000-000000000003',true);
set local role service_role;
do $$
declare a uuid:='00000000-0000-0000-0000-000000000003'; g uuid;
begin
 select generation into g from public.live_recents_preferences where owner_id=a;
 if public.live_recents_record(a,g,'20000000-0000-0000-0000-000000000099','post','ready',1,now(),now(),true,0,0,null)
 then raise exception 'Guest producer accepted'; end if;
end$$;
reset role;
rollback;
\echo 'Disposable role/retention/replay fixture passed. Drop the scratch database and cluster when finished.'
