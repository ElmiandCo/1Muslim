# Keemy's Adventure World — Game-only Shift Log

## 2026-12-03 · Shift: pricing-style embedded controls and in-card cinematic
- **Starting base:** `game/hudhud-requested-cinematic-stage-20261203` @ `25ff6469ee0c7f458a78d93c6238b9a965d56bfb`; **working branch:** `game/hudhud-analog-pricing-preview-20261203`.
- **Main compared read-only:** `014667308f011c4376cb93db34453c8d9832aee0` (2 commits ahead of prior base); protected reference `8fa597b`; never merge branch wholesale.
- **User screenshot correction:** pricing-card visual language; small left actions, middle circular proportional movement joystick, right Up/Down, small × exit. Brand black intro/exit remains bounded to photo card with 1.95s prepare + .41s reveal / 2.3s close, while game actions/old pricing crossfade and spring.
- **Implemented paths:** `app/components/HudHudGameControls.tsx`, `app/components/SharedGameLobby.tsx`, `app/lib/game-analog-motion.ts`, `app/lib/hudhud-game-intent.ts`, `app/search/SearchHudHudCardStack.tsx`, `app/search/search-hudhud-game-stage.css`, `scripts/hudhud-game-analog.test.mjs`, `scripts/hudhud-game-pricing-controls.test.mjs`, `.github/workflows/game-hudhud-requested-preview.yml` and game-only documentation. No production/main/profile/feed/Qur'an/GoLive files changed.
- **Verified:** GitHub Actions game-preview smoke at commit `b276bb9c` completed successfully. Check latest Vercel preview HEAD separately for build/TypeScript. Device/browser runtime unverified.
- **World status:** No geometry/world modules changed. Existing Today/Future/Jurassic/Time of Muhammad and stand-alone lobby preserved in source; earlier advanced Rome lion and Egypt long Nile remain on separate branches, NOT in this Home preview. Belt Boyz office and Masjid an-Nabawi untouched.
- **Dependency:** analog component needs `app/lib/game-analog-motion.ts` and `HUDHUD_GAME_CONTROL_EVENT` extended analog payload.
- **Integration/rollback:** review targeted game hunks against then-current site; don't merge full branch or overwrite page/layout; rollback simply abandon game-preview branch. No production deployment.
- **Next:** verify exact build READY, test on preview at 320–390px width (drag joystick, up/down, exit/reopen), then handoff to Bot A/B for selective multi-world integration.
- **Detailed handoff:** [2026-12-03 analog, pricing tiles and in-card cinematics](shifts/2026-12-03-analog-pricing-in-card-transition.md)

---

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
