# Keemy's Adventure World — Game-only Shift Log

## 2026-12-04 · SHIFT A · Adult 3D avatar / Masjid an-Nabawi / blaster destruction / world portals
- **Start base:** `game/hudhud-touch-flight-preview-20261203` @ `168b55c7fb0001c2bb05abddb7ac6a0e63cc8f26`; **work branch:** `game/realistic-avatar-nabawi-portals-fx-20261204`.
- **Main examined/read only:** `549382b5b236ff27ef7b37c503232c6975e08544`; historical protected ref `8fa597b` untouched. Do not wholesale-merge older Search Home from preview.
- **Implemented files:** `app/lib/game-avatar-rig.ts` (new rig and blended gait/takeoff/hover/flight bank/descent/shoot/land), `app/lib/game-nabawi-landmark.ts` (new non-destructible six-gate render + collision plan), `app/components/SharedGameLobby.tsx` (smooth sphere/cylinder meshes, pose state/LOD, portal actions, modern Nabawi, clouds, 5-hit training-building damage, blaster sounds/sparks/explosions, 5m repair, world map), `app/components/SharedGameLobby.module.css` (premium responsive portal chooser and transition), `scripts/game-avatar-nabawi-worlds.test.mjs`, `.github/workflows/game-hudhud-requested-preview.yml`, this handoff.
- **Verified at game-specific CI `3011941056`:** GitHub Actions **success** including avatar/entrance/LOD/source tests. Vercel code commit `2bdee3cd87` was **READY**. Later map/return-portal commits still require exact current HEAD build confirmation; iPhone gameplay FPS and realistic visuals unverified.
- **Important realism limitation:** adult character is an articulated 3D **procedural** model, not a photo-scanned skinned GLB/motion-capture asset. Modern Nabawi is a **schematic architectural homage**, not a surveyed blueprint, with genuine walkable collision openings. No claim of server-authoritative destruction.
- **Per-world:** Today has the new modern mosque, clouds, training buildings, shared adult rig; Future/Jurassic/Makkah preserve their existing scenes and use upgraded avatar/effects; Jurassic/Makkah now have visible return portals. Moses/Judea/Egypt extended worlds on other branches are explicitly marked **not connected** here; Belt Boyz and Masjid 7th-century worlds not overwritten.
- **Dependencies / integration:** import both new game helper modules; review only game-specific hunks when cherry-picking into then-current site. `main` is 82 commits newer than this game preview base. Never deploy/merge to production without owner approval.
- **Rollback:** discard this isolated branch; protected website and main are unchanged.
- **Next:** validate all six entrances, device frame rate, portal travel on mobile, return portal, 5 blaster hits and building regeneration on second browser, then consider real rigged 3D asset in next shift.
- **Full mandatory handoff:** [2026-12-04 adult avatar / Nabawi / portals / FX](shifts/2026-12-04-realistic-avatar-nabawi-world-portals.md).

---


## 2026-12-03 · Shift: two pricing controls, tap/double-hold flight, smooth Exit
- **Base:** `game/hudhud-analog-pricing-preview-20261203` @ `17e2b4a5b72e24387add9778e6404f1506fc73ca`; **work:** `game/hudhud-touch-flight-preview-20261203`.
- **Main/protected reference:** `main` @ `014667308f011c4376cb93db34453c8d9832aee0`; historical protected `8fa597b`, both untouched.
- **Code changed:** `app/lib/game-touch-flight.ts` (touch thresholds and constant descent speed), `app/components/SharedGameLobby.tsx` (embedded pointer jump/double-hold-to-fly/hover/descend and altitude), `app/components/HudHudGameControls.tsx` (only Boost, Blaster, analog, X), `app/search/SearchHudHudCardStack.tsx` (10s hint and flight success), `app/search/search-hudhud-game-stage.css` (exact Home pricing card style and closing geometry), `scripts/hudhud-game-touch-flight.test.mjs`, `scripts/hudhud-game-pricing-controls.test.mjs`, `.github/workflows/game-hudhud-requested-preview.yml`, and docs.
- **Before/after:** removed visible Shield/Hand/Up/Down; tap picture jumps, double-tap + hold flies, release truly hovers, single hold rises, short tap starts same-speed controlled descent. Boost visually latches; Blaster once/tap. Closing now animates to original Home stage/row height BEFORE game mode ends, preventing final snap.
- **Verification (checked):** dedicated GitHub Actions game smoke for `5bc28fa3` completed **success**; Vercel build for gameplay-code commit `8289b135` reached **READY** at `https://1muslim-443tn1ciq-elmiandco.vercel.app/search`. Later branch commits `59106c28` and `5bc28fa3` changed only game-development documentation; their separate Vercel build status can be checked independently. Physical iOS/Android/desktop game sessions remain unverified.
- **World status:** current Today/Julassic/Future/Time of Muhammad render/world modules untouched; Rome lion/Egypt long Nile separate earlier branches, NOT included here. Masjid an-Nabawi, roofless Belt Boyz office, Moses/Space scene sources unchanged.
- **Dependencies:** `app/lib/game-touch-flight.ts` and already existing `game-analog-motion.ts` + event bridge required. No server-authoritative damage claim.
- **Safe cherry-pick/rollback:** review only game-related hunks against current website branch; never merge this diverged branch wholesale. Rollback: discard game-preview branch; main/production unchanged.
- **Detailed handoff:** [Touch flight, simplified pricing controls & smooth close](shifts/2026-12-03-touch-flight-simplified-pricing-exit.md).
- **Next:** confirm exact latest Vercel READY and GitHub Actions; test preview on phone especially hover, analog, and no exit snap; then coordinate Bot A/B multiworld integration.

---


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
