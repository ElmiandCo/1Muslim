# Game Shift — HudHud-requested cinematic embedded 1Muslim game

**Date/time:** 2026-12-03, America/Chicago (CST, UTC−06:00)  
**Shift:** Game integration / HudHud cinematic player  
**Repository:** `ElmiandCo/1Muslim`  
**Working branch:** `game/hudhud-requested-cinematic-stage-20261203`  
**Starting branch + SHA:** `main` @ `f14ac272c9eb66e4e5709be1d36182b624663526` (read-only, newer live Search Home baseline)  
**Protected historical reference:** `8fa597b1a235aedad1dfe61b37fda0ed8362f346` (read-only); original game preview reference `fix/profile-scroll-match-umma-20261027` @ `c856491131bb0c8056693652f8e5e58a26836831`.  
**Prior Bot A/B handoff reviewed:** `game/world-engine-rome-lion-20261028-0200-a/docs/game-dev/shifts/2026-10-28-rome-lion-0200-a.md`, citing Bot B `game/living-worlds-future-sky-couriers-20261028-0130-b`. Advanced Rome and Ancient Egypt source is **not** on current main and was **not** merged here.

## Scope and intent
User requests seamless, intentional **HudHud-only** launch into the game inside the **existing Search Home photo area**, a black 1Muslim.Live intro, gameplay actions outside the picture in the membership-pricing area, and an Exit Game transition back to the prior slideshow and price cards. It must work for visitors without signing in; no autoplay or generic AI-query launch. The live site and protected layouts must not change in normal mode.

## Exact paths changed
| Path | What changed | Runtime status |
| --- | --- | --- |
| `app/lib/hudhud-game-intent.ts` | Explicit game intent matcher, isolated open/control event bridge. Rejects ordinary website requests, explanatory questions and negation. | Implemented |
| `app/components/HudHudGameControls.tsx` | Outside-picture mobile hold-to-move arrow pad, jump/up/down, Fly/Land, Boost, Blaster, Shield, Raise Hand and Exit Game. | Implemented; interaction testing pending |
| `app/components/SharedGameLobby.tsx` | Opt-in `embedded` prop, external control subscription and cleanup, drag-to-look canvas; standalone game retains defaults. | Implemented; visual/mobile testing pending |
| `app/components/SharedGameLobby.module.css` | Embedded mode shows only the existing third-person 3D canvas and hides legacy HUD/joystick/menu overlays. | Implemented |
| `app/search/SearchHudHudCardStack.tsx` | Lazy game stage in existing photo box, black full-viewport `createPortal` logo transition, game phase state, replacement controls, remembered Home cards on exit. No default game mount. Disabled Command Center tap-to-speak while in game. | Implemented |
| `app/search/search-hudhud-game-stage.css` | Isolated game-only black intro (ONE→1; .com→.Live), smooth morph/fade, extra game-control grid row, responsive sizing while playing. Restore original layout on Exit. | Implemented, needs visual inspection |
| `app/search/SearchMemberHome.tsx` | Typed/recognized explicit game commands launch local game; stops HudHud audio; avoids paid AI/search request. | Implemented |
| `app/search/SearchGuestLanding.tsx` | Guest typed launch before changing search result state; no sign-in gate. | Implemented |
| `app/search/SearchGuestHudHudHome.tsx` | Guest spoken launch before query/answer fetch; guard in query effect for other guest entry paths. | Implemented |
| `scripts/hudhud-game-intent.test.mjs` | 19 explicit vs nonlaunch prompts and event-name guards. | Committed; separate workflow execution pending |
| `.github/workflows/game-hudhud-requested-preview.yml` | Dedicated smoke test workflow for this game-only branch. | Committed |

## Before → after
- **Before:** Search Home photo/presentation and three membership buttons stay visible; separate full game route has on-picture map/joystick/HUD; game not dispatched by HudHud on request.
- **After, only on explicit request:** Local event starts three-second full-black expanding/shrinking brand `ONE Muslim.com`→`1Muslim.Live`, mounts current main WebGL character scene inside photo frame, converts pricing area into external controls, and allows Exit Game to fade back into slideshow and original tiers without page navigation.
- **Guest access:** Voice or text request handled locally with no auth requirement for rendering; microphone/network/browser permissions remain subject to actual environment and must be tested.
- **Accessibility/mobile:** Touch pointer capture and key controls; prefers-reduced-motion styles; exact iPhone viewport, WebGL load and 3D controls unverified.

## Test evidence
- Code Mode fetched actual `app/lib/hudhud-game-intent.ts` from this branch, executed its function body against 19 positive/negative voice/text prompts: **19/19 matched expected results**. This is a targeted source-execution smoke, not a full integration test.
- Dedicated Node smoke file committed; workflow scheduled by GitHub push. Report actual Actions outcome separately; don't claim it passed until checked.
- Vercel Git automatically builds isolated **preview** on new branch commits. Inspect the exact last commit deployment and full build logs before declaring READY.
- No browser, native mobile, real guest auth/network or voice-on-device test performed.
- Existing independent game physics/water/shield/arena code on the Oct 28 advanced game branches is NOT in this branch. No claims that five-hit lion, Nile palms or multiplayer authority are present here.

## Per-world status
- **Today / original WebGL lobby:** reused as it exists in current main, embedded mode layered onto image. No core geometry modified.
- **Jurassic / Future / Time of Muhammad:** preserved by reusing main's engine and scene modules without overwriting them. Not integration tested in embedded view.
- **Moses / Time of Jesus:** currently listed in standalone main game world picker; not fully connected there; no new integration here.
- **Ancient Egypt / Rome / Nabawi advanced scenes:** source preserved in separate `game/world-engine-rome-lion-20261028-0200-a` and related Bot B branches, **not** selectively imported. No claim that worlds were combined. Belt Boyz roofless hall is untouched.

## Regression risk, dependencies, and rollback
- Browser WebGL may be unavailable on some devices; hidden game canvas displays no in-scene error in embedded mode. Provide an external graceful fallback in follow-up if needed.
- Remaining risk: frequent React state updates from game engine are independent of Home slideshow, but perf on mobile and subscriber cleanup require real interaction testing.
- No profile, feed, search ranking, Qur'an, GoLive, membership entitlements, app page, frozen CSS or main branch files modified in the source branch.
- Selective integration: work from then-current site SHA, carefully apply this commit series (only the paths above); do **not** merge old full game branch. Review component conflicts and rerun full build + guest and signed-in tests. Roll back by reverting these branch-only commits or dropping the branch. No production deploy, merge or promotion authorized.

## Next-shift TODO and handoff to Bot A/B
1. Verify final commit Vercel preview is READY and GitHub Actions Node smoke passes. Fix errors on **this isolated branch** only.
2. Test guest: visit `/search` not signed in; say/type `I want to play the One Muslim game`; ensure no AI fetch and no sign-in; confirm black morph and 3-second transition.
3. Test mobile: tap/move arrows, fly up/down, persistent Raise/Lower Hand, shoot, shield, exit; ensure canvas and pricing controls don't overlap Command Center or Explore. Verify double taps do not trigger old jump, no drag/mic interaction conflict.
4. Test signed-in and guests exiting during intro, after 1 minute, and while previous HudHud slideshow is paused. Watch for WebGL/context leaks after repeated open/exit.
5. Evaluate additional game worlds from preserved branches separately via game-only reviewed patches. Never paste older `SharedGameLobby.tsx` wholesale into newer Home.
6. Bot B may improve world visuals in own branch; Bot A should make physics/LOD fixes only to current integration target, with targeted tests and per-world status updates.
