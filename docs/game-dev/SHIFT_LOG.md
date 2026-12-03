# Keemy's Adventure World — Game-only Shift Log

## 2026-12-03 · CST (America/Chicago) · HudHud cinematic play / game integration

**Working branch:** `game/hudhud-requested-cinematic-stage-20261203` from read-only current `main` @ `f14ac272c9eb66e4e5709be1d36182b624663526`  
**Site and protected historical branch:** no production writes, no main writes, no deploy promotion.  
**Detailed handoff:** [HudHud cinematic play 2026-12-03](shifts/2026-12-03-hudhud-requested-cinematic-stage.md)

### Implemented
- Only explicitly requested “One Muslim game” launches an embedded, playable version of current main WebGL game inside HudHud's existing image slot.
- Works from guest voice, guest typed, member spoken/typed query handlers; no auth required to open the scene.
- Black intro morph ONE Muslim.com → 1Muslim.Live, shrink-out and fade to game.
- Original membership buttons replace with game movement/actions outside the scene and restore after Exit; previous HudHud slideshow preserved.
- Normal full-size standalone game unchanged except optional `embedded` prop and scoped styles.
- Exact changed paths: `app/lib/hudhud-game-intent.ts`, `app/components/HudHudGameControls.tsx`, `app/components/SharedGameLobby.tsx`, `app/components/SharedGameLobby.module.css`, `app/search/SearchHudHudCardStack.tsx`, `app/search/search-hudhud-game-stage.css`, `app/search/SearchMemberHome.tsx`, `app/search/SearchGuestLanding.tsx`, `app/search/SearchGuestHudHudHome.tsx`, `scripts/hudhud-game-intent.test.mjs`, `.github/workflows/game-hudhud-requested-preview.yml`, and game-only documentation.

### Verification
- Source-executed matcher tests: **19/19** passed on fetched GitHub code.
- Node CI and final Vercel preview: see respective workflow/deployment live status; not marked verified until confirmed.
- Full native iPhone/mobile play, guest voice recognition, flight/damage/arrow controls, and visual quality: **not yet tested**.

### Preserve / future
- Built against latest current site Home with fixed photo, pricing controls, Command Center and Explore. No profile/feed/Search site styling files changed; only a new game-scoped stylesheet added.
- Oct 28 Rome lion, long Nile physics, RealMecca/Nabawi advanced world development branches **not merged here**. Do not claim these are running on the new embedded view until selectively integrated and tested.
- Prior Bot A/B work: `game/world-engine-rome-lion-20261028-0200-a`, `game/living-worlds-future-sky-couriers-20261028-0130-b`; see detailed handoff.
- **Next:** Build/CI verification, iPhone guest walkthrough, preserve canvas memory and smooth motion, clean game-only cherry-picks of independently developed worlds, review integration against then-current site branch. Never merge/deploy to production without explicit approval.

### 2026-12-03 follow-up
- `9c8b3ac9`: embedded Raise Hand state toggles indefinitely until tapped to lower (standalone game behavior untouched).
- `fb787904`: external button changes its label and pressed state to Lower Hand while raised.
- 19/19 real source-body intent checks passed in isolated runner; GitHub Actions game smoke **completed successfully** on `b9915145`; Vercel build at `b9915145` was validated after fixing a prebuild static contract mismatch. Any later HEAD preview must be rechecked.
