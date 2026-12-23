#!/usr/bin/env bash
set -euo pipefail
db=member_safety_test
A=00000000-0000-4000-8000-000000000003
B=00000000-0000-4000-8000-000000000004
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
# Block wins: a follow submitted while the block transaction holds the symmetric
# pair lock must fail after the block commits, not slip through a stale snapshot.
psql -X -U postgres -d "$db" -v ON_ERROR_STOP=1 >"$tmp/block.log" 2>&1 <<SQL &
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','$B',true);
insert into public.dm_blocks(blocker_id,blocked_id) values('$B','$A');
\! touch "$tmp/block_ready"
select pg_sleep(2);
commit;
SQL
pid=$!
for n in $(seq 1 100); do test -f "$tmp/block_ready" && break; sleep .05; done
test -f "$tmp/block_ready" || { cat "$tmp/block.log"; exit 1; }
if psql -X -U postgres -d "$db" -v ON_ERROR_STOP=1 >"$tmp/follow-denied.log" 2>&1 <<SQL
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','$A',true);
insert into public.profile_follows values('$A','$B');
commit;
SQL
then echo 'Concurrent follow bypassed block';exit 1;fi
wait "$pid"
grep -q 'Member interaction unavailable' "$tmp/follow-denied.log" || { cat "$tmp/follow-denied.log"; exit 1; }
# Follow wins first: the subsequent block must atomically remove its edge.
psql -X -U postgres -d "$db" -v ON_ERROR_STOP=1 <<SQL
delete from public.dm_blocks where blocker_id='$B' and blocked_id='$A';
SQL
psql -X -U postgres -d "$db" -v ON_ERROR_STOP=1 >"$tmp/follow.log" 2>&1 <<SQL &
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','$A',true);
insert into public.profile_follows values('$A','$B');
\! touch "$tmp/follow_ready"
select pg_sleep(2);
commit;
SQL
pid=$!
for n in $(seq 1 100); do test -f "$tmp/follow_ready" && break; sleep .05; done
test -f "$tmp/follow_ready" || { cat "$tmp/follow.log"; exit 1; }
psql -X -U postgres -d "$db" -v ON_ERROR_STOP=1 <<SQL
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','$B',true);
insert into public.dm_blocks(blocker_id,blocked_id) values('$B','$A');
commit;
SQL
wait "$pid"
test "$(psql -X -U postgres -d "$db" -Atc "select count(*) from public.profile_follows where (follower_id='$A' and following_id='$B') or (follower_id='$B' and following_id='$A')")" = 0
echo "Both block/follow concurrency orders passed"
