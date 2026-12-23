#!/usr/bin/env bash
# Only run in the same disposable container, after the sequential fixture.
set -euo pipefail
export PGDATABASE=live_recents_test PGUSER=postgres
psql_cmd=(psql -X -q -v ON_ERROR_STOP=1)
run_sql() { "${psql_cmd[@]}" "$@"; }
scalar() { run_sql -Atc "$1"; }
[[ "$(scalar "select current_database() || ':' || current_user")" == "live_recents_test:postgres" ]]
[[ "$(scalar "select count(*) from auth.users where id in ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002')")" == 2 ]]
[[ "$(scalar "select count(*) from public.live_recents_preferences")" == 0 ]]
work=$(mktemp -d)
hold_pid= peer_pid=
cleanup() {
  if [[ -n "$hold_pid" ]]; then kill "$hold_pid" 2>/dev/null || true; fi
  if [[ -n "$peer_pid" ]]; then kill "$peer_pid" 2>/dev/null || true; fi
  rm -rf "$work"
}
trap cleanup EXIT
# Seed a synthetic owner with 49 completed references, one pinned, one active.
run_sql <<'SQL'
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.live_recents_set_consent(true);
reset role;
set role service_role;
do $$
declare a uuid:='00000000-0000-0000-0000-000000000001';
 g uuid; i int; ts timestamptz:=clock_timestamp()-interval '1 hour';
begin
 select generation into g from public.live_recents_preferences where owner_id=a;
 for i in 1..50 loop
  if not public.live_recents_record(a,g,('30000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,
   'post','ready',1,ts+i*interval '1 second',ts+i*interval '1 second',true,0,0,null)
  then raise exception 'seed post rejected'; end if;
 end loop;
 if not public.live_recents_record(a,g,'40000000-0000-0000-0000-000000000001',
  'image','running',1,ts,ts,true,null,null,10)
 then raise exception 'seed active job rejected'; end if;
end$$;
reset role;
set role authenticated;
do $$begin
 if not public.live_recents_set_pin('30000000-0000-0000-0000-000000000001',true)
 then raise exception 'seed pin rejected'; end if;
end$$;
SQL
generation=$(scalar "select generation from public.live_recents_preferences where owner_id='00000000-0000-0000-0000-000000000001'")
[[ "$generation" =~ ^[a-f0-9-]{36}$ ]]
# Keep a real PostgreSQL transaction open on a FIFO. Only release it after a
# separate connection is proven to be blocked on its owner-row lock.
start_hold() {
  mkfifo "$work/in"
  exec 3<>"$work/in"
  PGAPPNAME=recents_hold run_sql <"$work/in" >"$work/hold.log" 2>&1 3>&- &
  hold_pid=$!
}
await_value() {
  local query=$1
  for ((i=0;i<100;i++)); do
    if [[ "$(scalar "$query")" == 1 ]]; then return 0; fi
    sleep 0.1
  done
  cat "$work/hold.log" "$work/peer.log" 2>/dev/null || true
  echo "Timed out observing concurrent PostgreSQL sessions" >&2
  return 1
}
await_hold() {
  await_value "select count(*) from pg_stat_activity where application_name='recents_hold' and state='idle in transaction' and (query like '%hold insert rejected%' or query like '%live_recents_set_consent(true,true)%')"
}
await_peer_lock() {
  await_value "select count(*) from pg_stat_activity where application_name='recents_peer' and wait_event_type='Lock' and exists(select 1 from pg_stat_activity h where h.application_name='recents_hold' and h.pid=any(pg_blocking_pids(pg_stat_activity.pid)))"
}
finish_hold() {
  printf 'commit;\n\\q\n' >&3
  exec 3>&-
  if ! wait "$hold_pid"; then cat "$work/hold.log"; return 1; fi
  hold_pid=
  if ! wait "$peer_pid"; then cat "$work/peer.log"; return 1; fi
  peer_pid=
  cat "$work/hold.log" "$work/peer.log"
  rm "$work/in"
}
# Race 1: a real producer locks the owner and writes a new completed row;
# another session attempts two new posts and must wait, then trim to 50.
start_hold
cat >&3 <<'SQL'
begin;
set local role service_role;
do $$
declare a uuid:='00000000-0000-0000-0000-000000000001'; g uuid;
begin
 select generation into g from public.live_recents_preferences where owner_id=a;
 if not public.live_recents_record(a,g,'30000000-0000-0000-0000-000000000051',
 'post','ready',1,now(),now(),true,0,0,null) then raise exception 'hold insert rejected'; end if;
end$$;
SQL
await_hold
PGAPPNAME=recents_peer run_sql >"$work/peer.log" 2>&1 3>&- <<'SQL' &
begin;
set local role service_role;
do $$
declare a uuid:='00000000-0000-0000-0000-000000000001'; g uuid; i int;
begin
 select generation into g from public.live_recents_preferences where owner_id=a;
 for i in 52..53 loop
  if not public.live_recents_record(a,g,('30000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,
   'post','ready',1,now(),now(),true,0,0,null)
  then raise exception 'peer insert rejected'; end if;
 end loop;
end$$;
commit;
SQL
peer_pid=$!
await_peer_lock
finish_hold
run_sql <<'SQL'
do $$begin
 if (select count(*) from public.live_recents_references where not pinned and status in ('ready','failed','cancelled'))<>50
 or not exists(select 1 from public.live_recents_references where activity_id='30000000-0000-0000-0000-000000000001' and pinned)
 or not exists(select 1 from public.live_recents_references where activity_id='40000000-0000-0000-0000-000000000001' and status='running')
 or exists(select 1 from public.live_recents_references where activity_id in ('30000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000003'))
 then raise exception 'concurrent trim/pin/active invariant failed'; end if;
 if (select count(*) from public.live_recents_removed where activity_id in ('30000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000003'))<>2
 then raise exception 'Concurrent trim did not retain both replay fences'; end if;
end$$;
set role service_role;
do $$
declare a uuid:='00000000-0000-0000-0000-000000000001'; g uuid;
begin
 select generation into g from public.live_recents_preferences where owner_id=a;
 if public.live_recents_record(a,g,'30000000-0000-0000-0000-000000000002','post','ready',9,now(),now(),true)
 or public.live_recents_record(a,g,'30000000-0000-0000-0000-000000000003','post','ready',9,now(),now(),false)
 then raise exception 'Concurrent trim replay accepted'; end if;
end$$;
reset role;
SQL
# Race 2: clear rotates the generation while a stale producer waits. The
# producer must return false rather than restore the cleared history.
start_hold
cat >&3 <<'SQL'
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select public.live_recents_set_consent(true,true);
SQL
await_hold
PGAPPNAME=recents_peer run_sql -v oldgen="$generation" >"$work/peer.log" 2>&1 3>&- <<'SQL' &
begin;
set local role service_role;
select set_config('test.old_generation', :'oldgen', true);
do $$begin
 if public.live_recents_record('00000000-0000-0000-0000-000000000001',current_setting('test.old_generation')::uuid,
  '30000000-0000-0000-0000-000000000099','post','ready',1,now(),now(),true,0,0,null)
 then raise exception 'stale producer restored cleared history'; end if;
end$$;
commit;
SQL
peer_pid=$!
await_peer_lock
finish_hold
[[ "$(scalar "select count(*) from public.live_recents_references")" == 0 ]]
[[ "$(scalar "select count(*) from public.live_recents_removed")" == 0 ]]
[[ "$(scalar "select generation from public.live_recents_preferences where owner_id='00000000-0000-0000-0000-000000000001'")" != "$generation" ]]
echo 'Concurrent owner trim and clear-generation races passed.'
