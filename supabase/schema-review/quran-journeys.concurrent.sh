#!/usr/bin/env bash
set -euo pipefail
# This script requires the disposable local service after quran-journeys.test.sql.
db=(psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 5432 -U postgres -d journey_contract -Atq)
identity="set role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',false);"
old=$("${db[@]}" -c "$identity select public.quran_journey_enroll_v1(auth.uid())->'current'->>'id';" | tail -1)
[[ "$old" =~ ^[0-9a-f-]{36}$ ]]
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
try_restart(){ "${db[@]}" -c "$identity select public.quran_journey_restart_v1(auth.uid(),'$old','$1');" >"$dir/$1.out" 2>"$dir/$1.err"; }
set +e
try_restart 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' & a=$!
try_restart 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' & b=$!
wait "$a"; ar=$?
wait "$b"; br=$?
set -e
if ! { [[ "$ar" -eq 0 && "$br" -ne 0 ]] || [[ "$br" -eq 0 && "$ar" -ne 0 ]]; }; then
 cat "$dir"/*.err; echo "Expected one successful restart"; exit 1
fi
grep -q quran_journey_changed "$dir"/*.err
result=$("${db[@]}" -c "select count(*) filter(where ended_at is null)||':'||count(*) from public.quran_reading_journeys where user_id='33333333-3333-4333-8333-333333333333';")
[[ "$result" == "1:2" ]]
echo "Concurrent restart contract passed."
