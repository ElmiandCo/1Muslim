#!/usr/bin/env bash
# Files-only synthetic WebKit/Chromium acceptance, no outbound network or real credentials.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(id -u)" == 0 ]]; then echo "Refusing root browser run" >&2; exit 1; fi
if [[ "$(ip -o link show | awk -F ': ' '{print $2}')" != lo ]] || [[ -n "$(ip route show default)" ]] || [[ -n "$(ip -6 route show default)" ]]; then
 echo "Browser fixture must run in a loopback-only network namespace" >&2; exit 1
fi
if [[ -e .env.local || -e .env.production.local || -e .env.production || -e .env ]]; then
 echo "Refusing an environment containing local secrets" >&2; exit 1
fi
test "$NEXT_PUBLIC_SUPABASE_URL" = http://127.0.0.1:3211
test "$HUDHUD_RELEASE_FIXTURE" = 1
./node_modules/.bin/next build
scratch="$(mktemp -d)"
pid=""
cleanup(){ if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi; rm -rf "$scratch"; }
trap cleanup EXIT
./node_modules/.bin/next start --hostname 127.0.0.1 --port 3210 >"$scratch/next.log" 2>&1 &
pid=$!
ready=false
for ((i=0;i<60;i++)); do
 if curl --noproxy '*' --max-time 2 -fsS http://127.0.0.1:3210/search >/dev/null 2>&1; then ready=true; break; fi
 if ! kill -0 "$pid" 2>/dev/null; then cat "$scratch/next.log" >&2; exit 1; fi
 sleep 1
done
if [[ "$ready" != true ]]; then echo "Next fixture did not start" >&2; cat "$scratch/next.log" >&2; exit 1; fi
timeout 300s node scripts/release-files-recorder.browser.mjs
