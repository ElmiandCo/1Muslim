# Game-only Shift B / HudHud Home Control Refinement — Analog + Pricing Cards

**Time:** 2026-12-03T20:47:36.586Z UTC · Thursday, December 3, 2026 at 2:47:36 PM CST (America/Chicago, CST)  
**Bot/shift:** Game integration and UI controls, coordination with World Engine and Living Worlds  
**Base branch:** `game/hudhud-requested-cinematic-stage-20261203` @ `25ff6469ee0c7f458a78d93c6238b9a965d56bfb`  
**Work branch:** `game/hudhud-analog-pricing-preview-20261203` (inspect current branch HEAD before cherry-picking; branch is deliberately NOT main)  
**Current read-only main (at shift start):** `014667308f011c4376cb93db34453c8d9832aee0` (2 later main commits than original game-preview base).  
**Protected site reference:** `8fa597b1a235aedad1dfe61b37fda0ed8362f346` (historical checkpoint; never overwritten).  
**Frozen initial preview reference:** `fix/profile-scroll-match-umma-20261027` (do not patch).  
**Prior handoff:** [2026-12-03 first HudHud cinematic stage](2026-12-03-hudhud-requested-cinematic-stage.md); earlier Bot A/B gameplay remains on `game/world-engine-rome-lion-20261028-0200-a` and other game branches.

## User references and requested behavior
Three mobile screenshots showed: (1) the *original* white/blue outlined Security Access / Unlocked / Pro pricing cards; (2) a dark crowded actions and four-square arrow pad covering the controls area; (3) the reference circular, analog touch joystick and separate action examples. Required: exact existing pricing-card visual language; **small actions on the left; pressure-sensitive circular analog movement on the right; Jump/Up and Down alongside; a compact × exit; brand intro black confined to the picture, never the whole page; matching smooth, slightly bouncy 2–3s enter/exit; return original slideshow/pricing**.

## Implemented vs. planned
| Changed path | Components/functions | Before → after |
|---|---|---|
| `app/lib/game-analog-motion.ts` **added** | `gameAnalogVector(dx,dy,radius)`, `GAME_ANALOG_DEAD_ZONE` | New normalized 2-axis continuous 0–1 analog pressure with a 13% dead zone, diagonal clamp and NaN protection. |
| `app/lib/hudhud-game-intent.ts` | `HudHudGameControl` type | Adds `type:"analog"` with vector + active flag; preserves explicit launch rules and existing action/key bridge. |
| `app/components/SharedGameLobby.tsx` | `SharedGameLobby({embedded,onSceneReady,onSceneError})`, control listener, render loop | Embedded joystick uses `analogMovement` as the **real movement vector**; proportional speed preserved. Reset on blur/unmount. First successfully rendered frame triggers readiness callback before removing black card. WebGL failure triggers error callback. Unembedded standalone controls and gameplay remain untouched. |
| `app/components/HudHudGameControls.tsx` | `AnalogStick`, `Action`, `Hold`, `HudHudGameControls` | Replaces four directional buttons and dark header with 3 clean pricing-inspired cards: left actions (Fly, Shield, Boost, Blaster, Hand), center circular joystick, right Up/Down; Exit is a small ×. Pointer capture, pointer-cancel/release, keyboard arrows, visibility and blur cleanup. Keeps existing persistent Raise/Lower Hand toggle. |
| `app/search/SearchHudHudCardStack.tsx` | HudHud game phase and photo card | Removes `createPortal` full-screen black overlay. Image card itself hosts branded ONE→1, .com→.Live animation; intro 1,950ms + 410ms reveal after first render. Exit repeats black-in-card brand and bouncy controls/pricing swap over 2,300ms. Original HudHud slideshow/photo/pricing remain mounted. WebGL errors show inside image card rather than blank black frame. |
| `app/search/search-hudhud-game-stage.css` | Game-only `shcGame*` scoped selectors | Completely replaces dark panel with small white/blue pricing-card designs. Photo remains bounded and rounded; controls slide/bounce within row; pricing fades back in on close. Three-region fixed Home and Explore boundaries remain unchanged outside game. |
| `scripts/hudhud-game-analog.test.mjs` **added** | Node analog math tests | Covers no drift, dead zone, full speed, proportional speed, clipped diagonal, invalid inputs. |
| `scripts/hudhud-game-pricing-controls.test.mjs` **added** | Source/layout regression tests | Guards in-card transition, analog/alt/action order, exit X, original pricing return, and WebGL readiness. |
| `.github/workflows/game-hudhud-requested-preview.yml` | Branch-specific CI | Adds dedicated analog-preview branch trigger and runs analog/layout tests alongside original guest/member intent smoke. |
| `docs/game-dev/SHIFT_LOG.md` / this note | Handoff | Persistent audit and integration instructions. |

## Verification and limitations
- GitHub Actions smoke workflow triggered on branch at `b276bb9c0eb55e05f9ce48bc36a5b14979bb1e91` **completed successfully**, including node analog unit tests and source-level layout assertions.
- Vercel preview builds run for each branch commit; confirm **latest HEAD** is READY before claiming built preview. No user-device screenshots/browser simulation performed here.
- Main site's separate prebuild test suite and Next.js TypeScript check are run during Vercel build. Do not claim these passed on later docs commits until checked.
- Intent remains explicit; no automatic game launch and no guest sign-in required merely to render the game. FPS, real voice, collision, blaster/shield, iOS analog pressure, Safari pointer capture and WebGL browser behavior must be tested interactively.
- WebGL may be unavailable on devices; the in-card error message is implemented for renderer initialization failures, with × exit.

## Per-world and no-regression state
- **Today, Future, Jurassic and main's historical game worlds:** render loop/game geometry not changed, only optional external analog input and first-frame signal; existing world routing remains as on prior preview. Mobile rendering/collider validation still required.
- **Time of Muhammad / Makkah, Masjid an-Nabawi, Belt Boyz office:** no geometry, scene data, meeting UI, collision or other world file modified by this shift.
- **Egypt long Nile, Rome lion, portal/arena, full expanded worlds:** preserved in earlier separate game branches, NOT newly integrated. Do not claim they are in this particular preview.
- **Profile, feed, Qur'an, GoLive, general pricing, HudHud narrator outside game, main, frozen production:** no changes.

## Dependencies / safe integration / rollback
- The new `app/lib/game-analog-motion.ts` is required by `HudHudGameControls.tsx`; include this dependency if cherry-picking.
- For integration, diff against the then-current main/production site layout, cherry-pick **only the listed game-scoped paths or minimal targeted hunks**. Avoid copying the entire old Search Home, layout, CSS, page, feed or profile files. Preserve newer production changes and any current Home design.
- Do not fast-forward or merge this full branch to main. This branch descends from the prior game-preview branch and has not assimilated newer main commits. No production deploy/promotion was authorized.
- Roll back by discarding this separate branch or reverting its game-only commits. No production rollback needed.

## Next shift
1. Check latest exact commit's CI and Vercel READY preview, run guest and member HudHud play command and inspect screenshot against the three user references.
2. Confirm no black screen outside image card and all controls fit at widths 320/375/390; original pricing and HudHud slides return after 2.3 seconds.
3. Real device: drag analog partially/full/diagonally, release outside pad, multitouch Up/Down, fly/boost/fire/shield, tap × and reopen repeatedly; check WebGL context leaks.
4. Build separate world-only patches from verified Bot A/B branches after review; don't mix Egypt/Rome integrations into this CSS-focused preview without explicit owner direction.
