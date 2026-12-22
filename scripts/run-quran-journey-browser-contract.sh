#!/usr/bin/env bash
set -euo pipefail
# A disposable local project with ONLY the two scoped migrations.
# Never link Supabase or load repository/production environment secrets.
repo="$(pwd)"
scratch="$(mktemp -d)"
stack="$scratch/stack"
harness="$scratch/harness"
mkdir -p "$stack" "$harness/app/components" "$harness/app/lib" "$harness/utils/supabase"
cleanup(){ if [[ -n "${next_pid:-}" ]]; then kill "$next_pid" 2>/dev/null || true; fi; (cd "$stack" && npx --yes supabase@2.79.0 stop --no-backup >/dev/null 2>&1) || true; rm -rf "$scratch"; }
trap cleanup EXIT
cd "$stack"
npx --yes supabase@2.79.0 init
mkdir -p supabase/migrations
cp "$repo/supabase/migrations/20261111001000_quran_reading_events.sql" supabase/migrations/
npx --yes supabase@2.79.0 migration new quran_journey_history
mapfile -t generated < <(find supabase/migrations -name '*_quran_journey_history.sql' -type f)
[[ "${#generated[@]}" -eq 1 ]]
cp "$repo/supabase/schema-review/quran-journeys.sql" "${generated[0]}"
printf 'CLI-generated migration: %s\n' "$(basename "${generated[0]}")"
npx --yes supabase@2.79.0 start
npx --yes supabase@2.79.0 status -o env >"$scratch/local.env"
# Read only the local CLI-generated endpoint/keys, not environment secrets.
set -a; source "$scratch/local.env"; set +a
export JOURNEY_API_URL="$API_URL" JOURNEY_SERVICE_KEY="$SERVICE_ROLE_KEY" JOURNEY_DB_URL="$DB_URL" JOURNEY_WEB_URL="http://127.0.0.1:3219"
export NEXT_PUBLIC_SUPABASE_URL="$API_URL" NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="${PUBLISHABLE_KEY:-$ANON_KEY}"
export NEXT_PUBLIC_QURAN_JOURNEYS_REQUIRE_RPC=1
for path in AnalyticsTimeline.tsx AnalyticsTimeline.module.css QuranAnalyticsChart.tsx QuranJourneyControls.tsx useQuranJourneyActivity.ts; do cp "$repo/app/components/$path" "$harness/app/components/"; done
for path in quran-analytics-data.ts interactive-chart-data.mjs interactive-chart-data.d.mts quran-journey-client.ts quran-journey-runtime.ts quran-journey-queue.mjs quran-journey-queue.d.mts quran-journey-comparison.mjs quran-journey-comparison.d.mts; do cp "$repo/app/lib/$path" "$harness/app/lib/"; done
cp "$repo/utils/supabase/client.ts" "$harness/utils/supabase/client.ts"
cp "$repo/scripts/fixtures/quran-journey-browser-page.tsx.txt" "$harness/app/page.tsx"
printf '%s\n' 'export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body style={{margin:0,fontFamily:"system-ui"}}>{children}</body></html>}' >"$harness/app/layout.tsx"
printf '%s\n' '{"name":"journey-local-harness","private":true,"dependencies":{"next":"15.5.26","react":"19.1.0","react-dom":"19.1.0"}}' >"$harness/package.json"
cp "$repo/tsconfig.json" "$harness/tsconfig.json"
ln -s "$repo/node_modules" "$harness/node_modules"
cd "$harness"
"$repo/node_modules/.bin/next" dev --hostname 127.0.0.1 --port 3219 >"$scratch/next.log" 2>&1 &
next_pid=$!
for i in $(seq 1 90); do if curl -fsS "$JOURNEY_WEB_URL" >/dev/null 2>&1; then break; fi; if ! kill -0 "$next_pid" 2>/dev/null; then cat "$scratch/next.log"; exit 1; fi; sleep 1; done
if ! curl -fsS "$JOURNEY_WEB_URL" >/dev/null; then cat "$scratch/next.log"; exit 1; fi
cd "$repo"
node scripts/quran-journey-browser.test.mjs
# Retain only generated migration bytes/name, no local keys or browser storage.
mkdir -p "$repo/journey-migration-candidate"
cp "$stack/${generated[0]}" "$repo/journey-migration-candidate/"
