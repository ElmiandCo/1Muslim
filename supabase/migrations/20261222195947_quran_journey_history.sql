-- Bismillah. Review candidate #2258. Do NOT apply automatically.
-- Create a CLI-generated migration from this exact reviewed SQL after the isolated
-- PostgreSQL contract suite and the coordinated application cutover are approved.
-- The legacy events table is retained as the distinct-verse/day lifetime projection.
-- Enrollment is explicit, per account, after all readers/writers are upgraded.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
create schema quran_journey_private;
revoke all on schema quran_journey_private from public, anon, authenticated;
grant usage on schema quran_journey_private to authenticated;
-- Only a reviewed database operator may open first enrollment after the app cutover.
create table quran_journey_private.rollout (
 singleton boolean primary key default true check(singleton),
 enrollment_enabled boolean not null default false
);
insert into quran_journey_private.rollout(singleton) values(true);
alter table quran_journey_private.rollout enable row level security;
revoke all on quran_journey_private.rollout from public,anon,authenticated;
create function quran_journey_private.enrollment_enabled() returns boolean
language sql stable security definer set search_path='' as $$ select auth.uid() is not null and coalesce((select r.enrollment_enabled from quran_journey_private.rollout r where r.singleton),false) $$;

create table public.quran_reading_journeys (
 user_id uuid not null references auth.users(id) on delete cascade,
 id uuid not null default gen_random_uuid(),
 previous_id uuid,
 legacy_cutover_at timestamptz,
 started_at timestamptz not null,
 started_on date not null,
 ended_at timestamptz,
 ended_on date,
 date_basis text not null check(date_basis in ('legacy-calendar','utc')),
 primary key(user_id,id),
 foreign key(user_id,previous_id) references public.quran_reading_journeys(user_id,id) deferrable initially deferred,
 check(previous_id is null or previous_id<>id),
 check(id<>'00000000-0000-0000-0000-000000000000'::uuid),
 check(legacy_cutover_at is null or previous_id is null),
 check((ended_at is null)=(ended_on is null)),
 check(ended_at is null or ended_at>=started_at)
);
create unique index quran_journeys_one_active on public.quran_reading_journeys(user_id) where ended_at is null;
create index quran_journeys_owner_start on public.quran_reading_journeys(user_id,started_at desc);

create table public.quran_journey_events (
 user_id uuid not null,
 journey_id uuid not null,
 verse_key text not null check(verse_key ~ '^[1-9][0-9]{0,2}:[1-9][0-9]{0,2}$'),
 read_on date not null,
 captured_at timestamptz not null,
 primary key(user_id,journey_id,verse_key,read_on),
 foreign key(user_id,journey_id) references public.quran_reading_journeys(user_id,id) on delete cascade
);
create index quran_journey_events_calendar on public.quran_journey_events(user_id,journey_id,read_on,verse_key);
alter table public.quran_reading_journeys enable row level security;
alter table public.quran_journey_events enable row level security;
revoke all on public.quran_reading_journeys,public.quran_journey_events from public,anon,authenticated;
grant select on public.quran_reading_journeys,public.quran_journey_events to authenticated;
create policy quran_journeys_read_own on public.quran_reading_journeys for select to authenticated using ((select auth.uid())=user_id);
create policy quran_journey_events_read_own on public.quran_journey_events for select to authenticated using ((select auth.uid())=user_id);

-- Never accept a caller-supplied user ID. Serializes enrollment, reset, record,
-- explicit erasure and legacy client writes for this account. Hash collisions
-- only serialize unrelated transactions; ownership still checked separately.
create function quran_journey_private.lock_owner() returns uuid
language plpgsql security invoker set search_path='' as $$
declare owner_id uuid := auth.uid();
begin
 if owner_id is null then raise exception 'authentication_required' using errcode='28000'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text,2258));
 return owner_id;
end $$;

create function quran_journey_private.valid_verse(k text) returns boolean
language plpgsql immutable strict security invoker set search_path='' as $$
declare chapter int; verse int;
 counts int[] := array[7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
begin
 if k !~ '^[1-9][0-9]{0,2}:[1-9][0-9]{0,2}$' then return false; end if;
 chapter:=pg_catalog.split_part(k,':',1)::int;
 verse:=pg_catalog.split_part(k,':',2)::int;
 return chapter between 1 and 114 and verse between 1 and coalesce(counts[chapter],0);
end $$;

-- This guard is intentionally invoker (not definer): an old browser with the
-- authenticated role may no longer write/delete legacy rows after enrollment.
-- The private definer RPC's lifetime projection and privileged account deletion
-- still work. Old clients must refresh; never silently assign a stale event to
-- a different journey. No changes for accounts not yet enrolled.
create function quran_journey_private.guard_legacy() returns trigger
language plpgsql security invoker set search_path='' as $$
declare owner_id uuid;
begin
 if tg_op='DELETE' then owner_id:=old.user_id; else owner_id:=new.user_id; end if;
 if current_user in ('authenticated','anon') then
  if auth.uid() is null or owner_id is distinct from auth.uid() then
   raise exception 'authentication_required' using errcode='28000';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text,2258));
  if exists(select 1 from public.quran_reading_journeys j where j.user_id=owner_id) then
   raise exception 'quran_journey_client_upgrade_required' using errcode='55000';
  end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
create trigger quran_journey_guard_legacy before insert or update or delete on public.quran_reading_events
for each row execute function quran_journey_private.guard_legacy();

-- Read-only state. Merely viewing analytics does not enroll the account.
create function public.quran_journey_state_v1() returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare owner_id uuid := auth.uid(); active public.quran_reading_journeys%rowtype; prior public.quran_reading_journeys%rowtype;
begin
 if owner_id is null then raise exception 'authentication_required' using errcode='28000'; end if;
 select * into active from public.quran_reading_journeys j where j.user_id=owner_id and j.ended_at is null;
 if not found then return jsonb_build_object('current',null,'previous',null,'enrollment_enabled',quran_journey_private.enrollment_enabled()); end if;
 if active.previous_id is not null then
  select * into prior from public.quran_reading_journeys j where j.user_id=owner_id and j.id=active.previous_id;
 end if;
 return jsonb_build_object('current',to_jsonb(active)-'user_id','previous',case when prior.id is null then null else to_jsonb(prior)-'user_id' end,'enrollment_enabled',quran_journey_private.enrollment_enabled());
end $$;

-- First enrollment retains every legacy row in the first run (including
-- malformed historical verse keys only if structurally valid; valid data
-- is copied exactly; invalid structural records fail closed rather than lost).
create function quran_journey_private.enroll(p_owner uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare owner_id uuid; active_id uuid; first_at timestamptz; first_on date; stamp timestamptz;
begin
 owner_id:=quran_journey_private.lock_owner();
 if p_owner is distinct from owner_id then raise exception 'quran_journey_owner_changed' using errcode='28000'; end if;
 select j.id into active_id from public.quran_reading_journeys j where j.user_id=owner_id and j.ended_at is null;
 if active_id is not null then return public.quran_journey_state_v1(); end if;
 if not quran_journey_private.enrollment_enabled() then raise exception 'quran_journey_enrollment_disabled' using errcode='55000'; end if;
 if exists(select 1 from public.quran_reading_journeys j where j.user_id=owner_id) then
  raise exception 'quran_journey_state_invalid' using errcode='55000';
 end if;
 stamp:=pg_catalog.clock_timestamp();
 select min(e.created_at),min(e.read_on) into first_at,first_on from public.quran_reading_events e where e.user_id=owner_id;
 insert into public.quran_reading_journeys(user_id,legacy_cutover_at,started_at,started_on,date_basis)
 values(owner_id,stamp,least(coalesce(first_at,stamp),stamp),coalesce(first_on,(stamp at time zone 'UTC')::date),
 case when first_on is null then 'utc' else 'legacy-calendar' end)
 returning id into active_id;
 insert into public.quran_journey_events(user_id,journey_id,verse_key,read_on,captured_at)
 select e.user_id,active_id,e.verse_key,e.read_on,e.created_at from public.quran_reading_events e where e.user_id=owner_id;
 return public.quran_journey_state_v1();
end $$;

-- A request UUID is the new run ID. A retry is idempotent even after a later
-- restart; it returns the actual current state, never rewinds the active run.
create function quran_journey_private.restart(p_owner uuid,p_expected uuid,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare owner_id uuid; active public.quran_reading_journeys%rowtype; replay public.quran_reading_journeys%rowtype; stamp timestamptz;
begin
 owner_id:=quran_journey_private.lock_owner();
 if p_owner is distinct from owner_id then raise exception 'quran_journey_owner_changed' using errcode='28000'; end if;
 if p_expected is null or p_request is null or (p_expected=p_request or p_request='00000000-0000-0000-0000-000000000000'::uuid) then raise exception 'invalid_restart_request' using errcode='22023'; end if;
 select * into replay from public.quran_reading_journeys j where j.user_id=owner_id and j.id=p_request;
 if found then
  if replay.previous_id is distinct from p_expected then raise exception 'restart_request_conflict' using errcode='55000'; end if;
  return public.quran_journey_state_v1()||jsonb_build_object('request_id',p_request,'replayed',true);
 end if;
 select * into active from public.quran_reading_journeys j where j.user_id=owner_id and j.ended_at is null;
 if not found or active.id is distinct from p_expected then raise exception 'quran_journey_changed' using errcode='55000'; end if;
 stamp:=pg_catalog.clock_timestamp();
 update public.quran_reading_journeys j set ended_at=stamp,ended_on=greatest((stamp at time zone 'UTC')::date,active.started_on,coalesce((select max(e.read_on) from public.quran_journey_events e where e.user_id=owner_id and e.journey_id=active.id),active.started_on)) where j.user_id=owner_id and j.id=active.id and j.ended_at is null;
 insert into public.quran_reading_journeys(user_id,id,previous_id,started_at,started_on,date_basis)
 values(owner_id,p_request,active.id,stamp,(stamp at time zone 'UTC')::date,'utc');
 return public.quran_journey_state_v1()||jsonb_build_object('request_id',p_request,'replayed',false);
end $$;

-- Explicit journey ID + original timestamp from the reader queue. Late
-- packets belonging to an ended journey are accepted only within its original
-- time interval. Never relabel an old packet with the new active ID.
create function quran_journey_private.record(p_owner uuid,p_journey uuid,p_captured_at timestamptz,p_verses text[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare owner_id uuid; run public.quran_reading_journeys%rowtype; stamp timestamptz; logged_on date; inserted_count int;
begin
 owner_id:=quran_journey_private.lock_owner();
 if p_owner is distinct from owner_id then raise exception 'quran_journey_owner_changed' using errcode='28000'; end if;
 if p_journey is null or p_captured_at is null or not pg_catalog.isfinite(p_captured_at) or p_verses is null or cardinality(p_verses) not between 1 and 200
 or exists(select 1 from unnest(p_verses) k where k is null or not quran_journey_private.valid_verse(k)) then
  raise exception 'invalid_quran_event' using errcode='22023';
 end if;
 select * into run from public.quran_reading_journeys j where j.user_id=owner_id and j.id=p_journey;
 if not found then raise exception 'quran_journey_not_found' using errcode='55000'; end if;
 stamp:=pg_catalog.clock_timestamp();
 if p_captured_at<run.started_at or p_captured_at>stamp or (run.ended_at is not null and p_captured_at>=run.ended_at) then
  raise exception 'quran_event_outside_journey' using errcode='55000';
 end if;
 logged_on:=(p_captured_at at time zone 'UTC')::date;
 insert into public.quran_journey_events(user_id,journey_id,verse_key,read_on,captured_at)
 select owner_id,p_journey,k,logged_on,p_captured_at from (select distinct unnest(p_verses) as k) keys
 on conflict(user_id,journey_id,verse_key,read_on) do nothing;
 get diagnostics inserted_count=row_count;
 -- Backward-compatible lifetime projection. Same verse/day across different
 -- runs remains one legacy row; actual run counts are stored above.
 insert into public.quran_reading_events(user_id,verse_key,read_on)
 select owner_id,k,logged_on from (select distinct unnest(p_verses) as k) keys
 on conflict(user_id,verse_key,read_on) do nothing;
 return jsonb_build_object('journey_id',p_journey,'accepted',true,'new_events',inserted_count,'read_on',logged_on);
end $$;

-- Separate explicit privacy erasure, NOT used by restart. A second deliberate
-- confirmation is required in UI; RPC independently checks phrase + expected
-- active run. Keeps an empty active run so stale queued packets cannot
-- repopulate erased history. No other profile/bookmark/badge records touched.
create function quran_journey_private.erase_history(p_owner uuid,p_expected uuid,p_confirmation text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare owner_id uuid; active_id uuid; stamp timestamptz;
begin
 owner_id:=quran_journey_private.lock_owner();
 if p_owner is distinct from owner_id then raise exception 'quran_journey_owner_changed' using errcode='28000'; end if;
 if p_expected is null or p_confirmation is distinct from 'DELETE MY QURAN HISTORY' then raise exception 'explicit_history_deletion_required' using errcode='22023'; end if;
 select id into active_id from public.quran_reading_journeys j where j.user_id=owner_id and j.ended_at is null;
 if active_id is distinct from p_expected then raise exception 'quran_journey_changed' using errcode='55000'; end if;
 delete from public.quran_reading_journeys j where j.user_id=owner_id;
 delete from public.quran_reading_events e where e.user_id=owner_id;
 stamp:=pg_catalog.clock_timestamp();
 insert into public.quran_reading_journeys(user_id,started_at,started_on,date_basis) values(owner_id,stamp,(stamp at time zone 'UTC')::date,'utc');
 return public.quran_journey_state_v1();
end $$;

-- An expected-owner assertion protects queued mutations across session changes.
create function quran_journey_private.assert_owner(p_owner uuid) returns void
language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or p_owner is distinct from auth.uid() then raise exception 'quran_journey_owner_changed' using errcode='28000'; end if;
end $$;


-- One transaction for a first reset; a stale legacy screen cannot reset a newer run.
create function quran_journey_private.start_run(p_owner uuid,p_expected uuid,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare owner_id uuid; state jsonb; replay public.quran_reading_journeys%rowtype; root public.quran_reading_journeys%rowtype; initial_id uuid;
begin
 owner_id:=quran_journey_private.lock_owner();
 if p_owner is distinct from owner_id then raise exception 'quran_journey_owner_changed' using errcode='28000'; end if;
 if p_request is null or p_request='00000000-0000-0000-0000-000000000000'::uuid then raise exception 'invalid_restart_request' using errcode='22023'; end if;
 if p_expected is not null then return quran_journey_private.restart(p_owner,p_expected,p_request); end if;
 select * into replay from public.quran_reading_journeys j where j.user_id=owner_id and j.id=p_request;
 if found then
  select * into root from public.quran_reading_journeys j where j.user_id=owner_id and j.id=replay.previous_id;
  if root.legacy_cutover_at is null then raise exception 'restart_request_conflict' using errcode='55000'; end if;
  return public.quran_journey_state_v1()||jsonb_build_object('request_id',p_request,'replayed',true);
 end if;
 if exists(select 1 from public.quran_reading_journeys j where j.user_id=owner_id) then raise exception 'quran_journey_changed' using errcode='55000'; end if;
 state:=quran_journey_private.enroll(p_owner);
 initial_id:=(state->'current'->>'id')::uuid;
 return quran_journey_private.restart(p_owner,initial_id,p_request);
end $$;

-- Scoped packets captured before cutover belong only to the original run.
-- Explicit erasure removes its cutover marker, so packets cannot resurrect it.
create function quran_journey_private.record_legacy(p_owner uuid,p_captured_at timestamptz,p_verses text[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare owner_id uuid; root public.quran_reading_journeys%rowtype; stamp timestamptz; logged_on date; inserted_count int;
begin
 owner_id:=quran_journey_private.lock_owner();
 if p_owner is distinct from owner_id then raise exception 'quran_journey_owner_changed' using errcode='28000'; end if;
 stamp:=pg_catalog.clock_timestamp();
 if p_captured_at is null or not pg_catalog.isfinite(p_captured_at) or p_captured_at>stamp
 or p_verses is null or cardinality(p_verses) not between 1 and 200
 or exists(select 1 from unnest(p_verses) k where k is null or not quran_journey_private.valid_verse(k)) then raise exception 'invalid_quran_event' using errcode='22023'; end if;
 logged_on:=(p_captured_at at time zone 'UTC')::date;
 if exists(select 1 from public.quran_reading_journeys j where j.user_id=owner_id) then
  select * into root from public.quran_reading_journeys j where j.user_id=owner_id and j.legacy_cutover_at is not null;
  if not found or p_captured_at>=root.legacy_cutover_at then raise exception 'quran_legacy_packet_outside_original_run' using errcode='55000'; end if;
  update public.quran_reading_journeys j set started_at=least(j.started_at,p_captured_at),started_on=least(j.started_on,logged_on) where j.user_id=owner_id and j.id=root.id;
  insert into public.quran_journey_events(user_id,journey_id,verse_key,read_on,captured_at)
  select owner_id,root.id,k,logged_on,p_captured_at from (select distinct unnest(p_verses) as k) keys
  on conflict(user_id,journey_id,verse_key,read_on) do nothing;
 end if;
 insert into public.quran_reading_events(user_id,verse_key,read_on,created_at)
 select owner_id,k,logged_on,p_captured_at from (select distinct unnest(p_verses) as k) keys
 on conflict(user_id,verse_key,read_on) do nothing;
 get diagnostics inserted_count=row_count;
 return jsonb_build_object('journey_id','00000000-0000-0000-0000-000000000000'::uuid,'accepted',true,'new_events',inserted_count,'read_on',logged_on);
end $$;

-- Exposed RPCs are invokers. Privileged internals live in a non-exposed
-- schema, have a fixed empty search_path, and independently derive auth.uid().
create function public.quran_journey_enroll_v1(p_owner uuid) returns jsonb language plpgsql security invoker set search_path='' as $$ begin perform quran_journey_private.assert_owner(p_owner); return quran_journey_private.enroll(p_owner); end $$;
create function public.quran_journey_restart_v1(p_owner uuid,p_expected uuid,p_request uuid) returns jsonb language plpgsql security invoker set search_path='' as $$ begin perform quran_journey_private.assert_owner(p_owner); return quran_journey_private.restart(p_owner,p_expected,p_request); end $$;
create function public.quran_journey_record_v1(p_owner uuid,p_journey uuid,p_captured_at timestamptz,p_verses text[]) returns jsonb language plpgsql security invoker set search_path='' as $$ begin perform quran_journey_private.assert_owner(p_owner); return quran_journey_private.record(p_owner,p_journey,p_captured_at,p_verses); end $$;
create function public.quran_journey_erase_v1(p_owner uuid,p_expected uuid,p_confirmation text) returns jsonb language plpgsql security invoker set search_path='' as $$ begin perform quran_journey_private.assert_owner(p_owner); return quran_journey_private.erase_history(p_owner,p_expected,p_confirmation); end $$;

create function public.quran_journey_start_v1(p_owner uuid,p_expected uuid,p_request uuid) returns jsonb language plpgsql security invoker set search_path='' as $$ begin perform quran_journey_private.assert_owner(p_owner); return quran_journey_private.start_run(p_owner,p_expected,p_request); end $$;
create function public.quran_journey_record_legacy_v1(p_owner uuid,p_captured_at timestamptz,p_verses text[]) returns jsonb language plpgsql security invoker set search_path='' as $$ begin perform quran_journey_private.assert_owner(p_owner); return quran_journey_private.record_legacy(p_owner,p_captured_at,p_verses); end $$;
revoke all on all functions in schema quran_journey_private from public,anon,authenticated;
grant execute on function quran_journey_private.enrollment_enabled(),quran_journey_private.start_run(uuid,uuid,uuid),quran_journey_private.record_legacy(uuid,timestamptz,text[]),quran_journey_private.assert_owner(uuid),quran_journey_private.enroll(uuid),quran_journey_private.restart(uuid,uuid,uuid),quran_journey_private.record(uuid,uuid,timestamptz,text[]),quran_journey_private.erase_history(uuid,uuid,text) to authenticated;
revoke all on function public.quran_journey_start_v1(uuid,uuid,uuid),public.quran_journey_record_legacy_v1(uuid,timestamptz,text[]),public.quran_journey_state_v1(),public.quran_journey_enroll_v1(uuid),public.quran_journey_restart_v1(uuid,uuid,uuid),public.quran_journey_record_v1(uuid,uuid,timestamptz,text[]),public.quran_journey_erase_v1(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.quran_journey_start_v1(uuid,uuid,uuid),public.quran_journey_record_legacy_v1(uuid,timestamptz,text[]),public.quran_journey_state_v1(),public.quran_journey_enroll_v1(uuid),public.quran_journey_restart_v1(uuid,uuid,uuid),public.quran_journey_record_v1(uuid,uuid,timestamptz,text[]),public.quran_journey_erase_v1(uuid,uuid,text) to authenticated;
commit;
