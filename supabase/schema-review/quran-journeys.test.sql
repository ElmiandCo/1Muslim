-- Disposable PostgreSQL only. Creates synthetic accounts; never run on prod.
\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated,anon;
grant execute on function auth.uid() to authenticated,anon;
\ir ../migrations/20261111001000_quran_reading_events.sql
grant select,insert,delete on public.quran_reading_events to authenticated;
\ir ../migrations/20261222195947_quran_journey_history.sql
insert into auth.users values('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222'),('33333333-3333-4333-8333-333333333333');
insert into public.quran_reading_events(user_id,verse_key,read_on,created_at) values
 ('11111111-1111-4111-8111-111111111111','1:1',(clock_timestamp() at time zone 'UTC')::date-1,clock_timestamp()-interval '1 day'),
 ('11111111-1111-4111-8111-111111111111','1:2',(clock_timestamp() at time zone 'UTC')::date-1,clock_timestamp()-interval '1 day'),
 ('22222222-2222-4222-8222-222222222222','1:3',(clock_timestamp() at time zone 'UTC')::date,clock_timestamp());

set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
do $$begin
 if (public.quran_journey_state_v1()->>'enrollment_enabled')::boolean then raise exception 'rollout open by default'; end if;
 begin perform public.quran_journey_start_v1(auth.uid(),null,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'); raise exception 'enrollment allowed before rollout'; exception when sqlstate '55000' then null; end;
 begin update quran_journey_private.rollout set enrollment_enabled=true; raise exception 'unprivileged rollout mutation'; exception when insufficient_privilege then null; end;
end$$;
reset role;
update quran_journey_private.rollout set enrollment_enabled=true where singleton;
set role anon;
do $$begin
 begin perform public.quran_journey_state_v1(); raise exception 'anon RPC unexpectedly allowed'; exception when insufficient_privilege then null; end;
 begin perform count(*) from public.quran_journey_events; raise exception 'anon read unexpectedly allowed'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
do $$
declare old_id uuid; new_id uuid:='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; next_id uuid:='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'; state jsonb; captured timestamptz;
begin
 if public.quran_journey_state_v1()->'current'<>'null'::jsonb then raise exception 'read enrolled account'; end if;
 state:=public.quran_journey_enroll_v1(auth.uid()); old_id:=(state->'current'->>'id')::uuid;
 if (select count(*) from public.quran_journey_events where journey_id=old_id)<>2 then raise exception 'legacy import failed'; end if;
 if (public.quran_journey_enroll_v1(auth.uid())->'current'->>'id')::uuid<>old_id then raise exception 'enroll not idempotent'; end if;
 captured:=clock_timestamp();
 perform public.quran_journey_record_v1(auth.uid(),old_id,captured,array['1:1','1:1']);
 if (select count(*) from public.quran_journey_events where journey_id=old_id)<>3 then raise exception 'dedup failed'; end if;
 perform public.quran_journey_restart_v1(auth.uid(),old_id,new_id);
 if (select count(*) from public.quran_journey_events where journey_id=old_id)<>3 then raise exception 'reset erased history'; end if;
 if (select count(*) from public.quran_journey_events where journey_id=new_id)<>0 then raise exception 'new run not empty'; end if;
 state:=public.quran_journey_restart_v1(auth.uid(),old_id,new_id);
 if state->>'replayed'<>'true' then raise exception 'replay failed'; end if;
 if (state->'previous'->>'id')::uuid<>old_id then raise exception 'prior run missing'; end if;
 -- Same verse / same UTC day can be logged independently in both runs.
 perform public.quran_journey_record_v1(auth.uid(),new_id,clock_timestamp(),array['1:1']);
 if (select count(*) from public.quran_journey_events where verse_key='1:1' and read_on=(clock_timestamp() at time zone 'UTC')::date)<>2 then raise exception 'same day reset failed'; end if;
 -- An old buffered event captured before restart goes only to its original run.
 perform public.quran_journey_record_v1(auth.uid(),old_id,captured,array['1:4']);
 if (select count(*) from public.quran_journey_events where journey_id=old_id and verse_key='1:4')<>1 then raise exception 'late event lost'; end if;
 if (select count(*) from public.quran_journey_events where journey_id=new_id and verse_key='1:4')<>0 then raise exception 'late event relabeled'; end if;
 begin perform public.quran_journey_record_v1(auth.uid(),old_id,clock_timestamp(),array['1:5']); raise exception 'stale event allowed'; exception when sqlstate '55000' then null; end;
 begin perform public.quran_journey_record_v1(auth.uid(),new_id,clock_timestamp(),array['1:8']); raise exception 'invalid verse allowed'; exception when invalid_parameter_value then null; end;
 begin insert into public.quran_reading_events(user_id,verse_key,read_on) values(auth.uid(),'1:6',current_date); raise exception 'old writer allowed'; exception when sqlstate '55000' then null; end;
 begin delete from public.quran_reading_events where user_id=auth.uid(); raise exception 'old reset allowed'; exception when sqlstate '55000' then null; end;
 begin delete from public.quran_journey_events where journey_id=old_id; raise exception 'direct archive deletion allowed'; exception when insufficient_privilege then null; end;
 perform public.quran_journey_restart_v1(auth.uid(),new_id,next_id);
 state:=public.quran_journey_restart_v1(auth.uid(),old_id,new_id);
 if (state->'current'->>'id')::uuid<>next_id then raise exception 'old replay rewound run'; end if;
 begin perform public.quran_journey_restart_v1(auth.uid(),new_id,'cccccccc-cccc-4ccc-8ccc-cccccccccccc'); raise exception 'stale restart allowed'; exception when sqlstate '55000' then null; end;
 if (select count(*) from public.quran_reading_events where user_id=auth.uid())<>4 then raise exception 'lifetime projection changed unexpectedly'; end if;
 begin perform public.quran_journey_erase_v1(auth.uid(),next_id,'restart'); raise exception 'implicit erase allowed'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);
do $$begin
 if exists(select 1 from public.quran_journey_events) then raise exception 'cross-account event exposure'; end if;
 if exists(select 1 from public.quran_reading_journeys) then raise exception 'cross-account run exposure'; end if;
 begin perform public.quran_journey_enroll_v1('11111111-1111-4111-8111-111111111111'); raise exception 'wrong owner enrolled'; exception when sqlstate '28000' then null; end;
 begin perform quran_journey_private.enroll('11111111-1111-4111-8111-111111111111'); raise exception 'private wrong owner enrolled'; exception when sqlstate '28000' then null; end;
 begin perform public.quran_journey_record_v1(auth.uid(),'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',clock_timestamp(),array['1:1']); raise exception 'cross-account record allowed'; exception when sqlstate '55000' then null; end;
 perform public.quran_journey_enroll_v1(auth.uid());
 if (select count(*) from public.quran_journey_events)<>1 then raise exception 'second account enrollment wrong'; end if;
end $$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
do $$begin
 perform public.quran_journey_erase_v1(auth.uid(),'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','DELETE MY QURAN HISTORY');
 if exists(select 1 from public.quran_journey_events) or exists(select 1 from public.quran_reading_events where user_id=auth.uid()) then raise exception 'explicit erasure incomplete'; end if;
 if public.quran_journey_state_v1()->'previous'<>'null'::jsonb then raise exception 'erased run still exposed'; end if;
 begin perform public.quran_journey_record_v1(auth.uid(),'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',clock_timestamp(),array['1:1']); raise exception 'erased run resurrected'; exception when sqlstate '55000' then null; end;
end $$;
reset role;
do $$begin
 if (select count(*) from public.quran_journey_events where user_id='22222222-2222-4222-8222-222222222222')<>1 then raise exception 'erase affected other account'; end if;
end $$;
insert into auth.users values('44444444-4444-4444-8444-444444444444');
set role authenticated;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',false);
do $$
declare req uuid:='ffffffff-ffff-4fff-8fff-ffffffffffff'; state jsonb; captured timestamptz:=clock_timestamp()-interval '2 days'; old_id uuid; current_id uuid;
begin
 perform public.quran_journey_record_legacy_v1(auth.uid(),captured,array['1:1']);
 state:=public.quran_journey_start_v1(auth.uid(),null,req);
 old_id:=(state->'previous'->>'id')::uuid; current_id:=(state->'current'->>'id')::uuid;
 if current_id<>req or (select count(*) from public.quran_journey_events where journey_id=old_id)<>1 or (select count(*) from public.quran_journey_events where journey_id=current_id)<>0 then raise exception 'first reset not atomic'; end if;
 state:=public.quran_journey_start_v1(auth.uid(),null,req);
 if state->>'replayed'<>'true' then raise exception 'first restart replay failed'; end if;
 begin perform public.quran_journey_start_v1(auth.uid(),null,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'); raise exception 'stale pre-enrollment reset accepted'; exception when sqlstate '55000' then null; end;
 perform public.quran_journey_record_legacy_v1(auth.uid(),captured,array['1:2']);
 if (select count(*) from public.quran_journey_events where journey_id=old_id)<>2 or (select count(*) from public.quran_journey_events where journey_id=current_id)<>0 then raise exception 'legacy offline packet not isolated'; end if;
 begin perform public.quran_journey_record_legacy_v1(auth.uid(),clock_timestamp(),array['1:3']); raise exception 'post-cutover legacy packet accepted'; exception when sqlstate '55000' then null; end;
 perform public.quran_journey_erase_v1(auth.uid(),current_id,'DELETE MY QURAN HISTORY');
 begin perform public.quran_journey_record_legacy_v1(auth.uid(),captured,array['1:2']); raise exception 'erased legacy data resurrected'; exception when sqlstate '55000' then null; end;
end $$;
reset role;
select 'SQL journey contracts passed' as result;
