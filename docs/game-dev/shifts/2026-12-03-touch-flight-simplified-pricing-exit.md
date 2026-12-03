# Game shift — Screenshot corrections: touch-to-fly, two pricing controls, smooth Exit

**When:** December 3, 2026 at 3:01:31 PM CST (America/Chicago) · 2026-12-03T21:01:31.551Z UTC  
**Owner:** Game / HudHud embedded-play preview; Physics and Home transition; Bot A handoff to Living Worlds  
**Source game-only branch:** `game/hudhud-analog-pricing-preview-20261203` @ `17e2b4a5b72e24387add9778e6404f1506fc73ca`  
**Current work branch:** `game/hudhud-touch-flight-preview-20261203` (fetch new head SHA before integration)  
**Latest verified read-only `main`:** `014667308f011c4376cb93db34453c8d9832aee0`; it has **two newer website commits** than the source game branch.  
**Protected site:** `8fa597b1a235aedad1dfe61b37fda0ed8362f346`, preserved/read-only.  
**Game reference:** `fix/profile-scroll-match-umma-20261027` (historical initial preview), not copied into this preview.  
**Prior handoffs:** [Analog/Pricing initial](2026-12-03-analog-pricing-in-card-transition.md); [HudHud request-to-play](2026-12-03-hudhud-requested-cinematic-stage.md). The independently developed Bot A/B Egypt/Nile/Rome/world handoffs remain intact on their own branches.

## User images and final instructions
Two screenshots from the current mobile game preview and media branding show marked controls. The owner approved **removal of Shield, Hand, Jump/Up and Down buttons**; keep the circular pressure-sensitive analog. Render Boost as a **selected, illuminated pricing-style button** until tapped again, and Blaster as one shot per tap. Move flying/jumping onto the **game picture**, while leaving the picture clean: one tap on the canvas jumps on ground; double-tap and **hold** on picture begins flying/up; releasing holds altitude; another hold climbs; quick tap (single or double) triggers the **same consistent descent rate**. Ten seconds after gameplay starts, show touch instruction; once player actually performs double-hold, show success instructions. Closing should smoothly return real membership cards to their **exact original size and row geometry** without a final snap. Don't change the separately requested 1Muslim.Live photo watermark.

## Paths, before → after, implementation evidence
| File | Actual code changed | Status |
|---|---|---|
| `app/lib/game-touch-flight.ts` **new** | `GAME_TOUCH_DOUBLE_TAP_MS` 355, `GAME_TOUCH_HOLD_MS` 200, `GAME_TOUCH_DRAG_PX` 13, `GAME_TOUCH_DESCENT_UNITS_PER_SECOND` 10; robust `gameTouchIsSecondTap`, `gameTouchWasDrag`, `gameFlightVerticalSpeed`. | Implemented |
| `app/components/SharedGameLobby.tsx` | Embedded canvas pointer-down/move/up/cancel interpreter: drag turns camera, tap from ground jumps, second tap + 200ms hold enables flight & ascent, release zeroes vertical speed for stable hover, single hold in flight climbs, single/double quick tap descends at -10 world units/sec. Embedded altitude no longer auto-respawns at 170 units (1200 local max). Kept standalone game input/physics path unchanged. Added `onFlightTutorialStep` callback. | Code implemented; physical device untested |
| `app/components/HudHudGameControls.tsx` | Deleted Shield, Raise/Lower Hand, Up/Down controls and unused hold handler. Only two independent `Boost` and `Blaster` action buttons, and right-hand analog pad with mini × Exit. Boost gets pressed/blue-selected state; fire dispatches exactly once per click to existing game `fireShot` with its 380ms rate-limit. | Implemented |
| `app/search/search-hudhud-game-stage.css` | Real pricing button matching: 3 equal columns with `rgba(250,252,253,.92)`, `#dce8eb`, radius 16px; selected blue Boost. Game row shrunk ~92px; **during `closing`** grid row and whole Home stage interpolate over 1.25s to the existing 64px/148px desktop or 62px/137px mobile, including the expanded-offer variants, before state becomes `off` at 2.3s. Original membership row uses grid, not flex. Scoped new tutorial badge to image card. | Implemented; visual device check needed |
| `app/search/SearchHudHudCardStack.tsx` | After 10s of ready `playing`, shows “Tap to jump · double-tap and HOLD to fly” unless flight mastered; first actual double-hold shows “You’re flying! Release to hover · hold to rise · tap to descend.” Hints only over in-card image, don't block touch. | Implemented |
| `scripts/hudhud-game-touch-flight.test.mjs` **new** | Threshold boundaries, drag vs hold, hover 0 vertical movement, unified descent speed and rise speed. | Node smoke via game CI |
| `scripts/hudhud-game-pricing-controls.test.mjs` | Updated screenshots and new controls + image-only intro, touch gestures, exact original pricing dimensions, 10s lesson. | Source-based smoke |
| `.github/workflows/game-hudhud-requested-preview.yml` | Adds `game/hudhud-touch-flight-preview-*` branch and executes touch flight/math, pricing layout, analog math and guest-intent tests. | Triggered on push |
| `docs/game-dev/SHIFT_LOG.md`, this document | Persistent shift handoff. | Committed |

## Verification and constraints
- Source/maths tests and their GitHub Actions results: inspect latest commit's workflow. **Previous** game smoke at `b46ad656` completed successfully, subsequent TypeScript fix for removed `ZERO` vector landed as `8289b135`; rerun latest checks before describing final build as READY.
- Vercel preview deployment and Next.js `npm run build` run automatically on game branch. Check **latest HEAD** for READY and TypeScript/prebuild success. No human mobile/Chrome/iPhone touch interaction or optical screenshot verified, so report those as outstanding.
- Fast double-tap is intentionally NOT enough for takeoff: second tap must be held 200ms. Tap/drags are differentiated to avoid accidental jumps while aiming.
- Touch flight is client-side. No new multiplayer server synchronization or damage authority is claimed.
- The previously requested additional "after flying" message had no exact owner wording; current contextual success guidance is a provisional, editable copy line.

## Per-world no-regression status
- Existing independent world renderers, scene geometry, portal definitions, Nabawi, Belt Boyz, meetings, Egypt, Rome and elsewhere: no scene/terrain files were modified here.
- **Today, Future, Jurassic, Time of Muhammad:** embedded touch flight input runs through common game loop; real per-world physical behavior not individually verified.
- **Moses / RealMecca / Space / advanced Egypt Nile/Rome lion:** some exist only in older independent game-only branches, not merged into this preview; do not falsely claim they are live here.
- **Main, frozen production, non-game profile/feed/Qur’an/GoLive, unrequested photo-watermark animation:** untouched. No production merge/promotion.

## Integration / rollback / next shift
1. Test guest and member on mobile; double tap and hold to fly, finger lift hover, tap descent at same speed, single ground jump, drag camera, analog movement, boosted selected styling and one-shot blaster.
2. Tap ×; validate old white pricing cards smoothly regain exact original shape with no **last-frame** height jump, both with and without an offer/expanded Command Center, on narrow and desktop widths.
3. Test abrupt pointer cancel, orientation change, visibility blur, repeat open/exit and slow WebGL initialization. Prefer real touch and reduce-motion checks when available.
4. Cherry-pick only reviewed **game-only** changes on top of then-current site integration branch. This dedicated game branch has diverged from main. Do not merge entire branch, overwrite new Home/pricing/feed/search layout, or auto-deploy production. Rollback: abandon these preview commits/branch; production unaffected.
5. Bot A can separately integrate verified Nile/Rome physics from advanced branches; Bot B owns scenery. Neither should overwrite shared scene modules or site controls without reviewing latest handoff.
