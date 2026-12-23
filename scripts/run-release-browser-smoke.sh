#!/usr/bin/env bash
# Coordinator acceptance runner: reuse the existing local Next production
# build with placeholder public configuration. No provider or live requests.
# Run as an ordinary user inside a fresh network namespace with ONLY lo up.
# Install pinned Playwright + engines BEFORE entering the namespace.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(id -u)" == 0 ]]; then echo "Refusing root browser execution" >&2; exit 1; fi
if [[ "$(ip -o link show | awk -F ': ' '{print $2}')" != lo ]] || [[ -n "$(ip route show default)" ]] || [[ -n "$(ip -6 route show default)" ]]; then
  echo "Requires a loopback-only network namespace" >&2; exit 1
fi
if [[ ! -s .next/BUILD_ID || ! -x node_modules/.bin/next ]]; then
  echo "Reuse the existing CI build; do not rebuild in this runner" >&2; exit 1
fi
if [[ -e .env.local || -e .env.production.local || -e .env.production || -e .env ]]; then
  echo "Refusing local secret-bearing environment files" >&2; exit 1
fi
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3211
export NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE=off
export NEXT_PUBLIC_SUPABASE_ANON_KEY=ci-placeholder-anon-key
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=ci-placeholder-publishable-key
export NEXT_TELEMETRY_DISABLED=1
export PORT=3210 HUDHUD_RELEASE_FIXTURE=1 HUDHUD_SMOKE_URL=http://127.0.0.1:3210
unset HUDHUD_SMOKE_CASE HUDHUD_SMOKE_ENGINE HUDHUD_SHOP_FIXTURE HUDHUD_SMOKE_OUTPUT HUDHUD_CHROME HUDHUD_PLAYWRIGHT
node --test scripts/release-browser-fixture.test.mjs scripts/release-shop-auth-fixture.test.mjs
scratch="$(mktemp -d)"
pid=""
cleanup(){ if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi; rm -rf "$scratch"; }
trap cleanup EXIT
node_modules/.bin/next start --hostname 127.0.0.1 --port "$PORT" >"$scratch/next.log" 2>&1 &
pid=$!
ready=false
for ((i=0;i<60;i++)); do
 if curl --noproxy '*' --max-time 2 -fsS "$HUDHUD_SMOKE_URL/search" >/dev/null 2>&1; then ready=true; break; fi
 if ! kill -0 "$pid" 2>/dev/null; then break; fi
 sleep 1
done
if [[ "$ready" != true ]]; then echo "Isolated Next server did not become ready" >&2; exit 1; fi
timeout 240s node scripts/hudhud-home-conversation.browser.mjs webkit
timeout 240s node scripts/hudhud-home-conversation.browser.mjs chromium
timeout 600s node scripts/hudhud-shop-showcase.smoke.mjs
if [[ "${HUDHUD_RELEASE_CAMPAIGNS:-0}" == 1 ]]; then
  timeout 240s node scripts/release-shop-campaign.browser.mjs
fi
printf '%s\n' "PASS: isolated Home and Shop browser fixture suites"
