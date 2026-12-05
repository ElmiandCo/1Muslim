# 1Muslim.Live game — verified integration handoff

## 2026-12-04 · SHIFT A production integration from current main
**Time:** Friday, December 4, 2026, America/Chicago (CST)  
**Owner instruction:** Bring the approved advanced 3D game into **current production**, preserving latest HudHud Home and all other site updates.  
**Source game branch:** `game/realistic-avatar-nabawi-portals-fx-20261204` @ `69598c9a308916e9cfc3b582e38771cd3b73c530` (plus earlier `game/hudhud-touch-flight-preview-20261203`).  
**Main starting base:** `main` @ `549382b5b236ff27ef7b37c503232c6975e08544`; latest Vercel production was this SHA.  
**Integration work branch:** `integration/game-realistic-hudhud-on-current-main-20261204` (fetch HEAD SHA before proceeding).  
**Protected historical site:** `8fa597b` was **not** used as a merge source.  
**Recent site commits:** 82 commits ahead of the game preview; protected current Home, cinematic photo styling, pricing, speech, bilingual support, Messenger, profile, Qur’an and Explore.  
**Safety:** This is a targeted integration on the *current main*. We did NOT merge the stale game preview's Search Home or styling into the new site.

### Existing game baseline and code changes
GitHub current `main` had last changed `app/components/SharedGameLobby.tsx` on 2026-10-25. The game source branch included all the existing physics/meeting worlds plus these upgrades. Only the game's file and module CSS were replaced, while untouched Jurassic, Future, existing Belt Boyz office and other scene modules remain exactly as on `main`.

| Path | Actual implementation and before → after |
|---|---|
| `app/components/SharedGameLobby.tsx` | Updated the existing 3D WebGL engine in place: adult articulated avatars, blended walking/flight/turn/landing/shooting, improved blaster particles and sound, 12 collapsible non-sacred training buildings with repaired colliders after 5 min, modern schematic Nabawi with real entrance openings, new bright cloud banks, multi-world portal transition/return routes, flight gesture input and game-only controls bridge. |
| `app/components/SharedGameLobby.module.css` | Retains original game/meeting styles; adds mobile portal destination cards and embedded scene rules. |
| `app/lib/game-avatar-rig.ts` (new) | `gameAvatarPose`, `drawGameMan`: procedural human-proportion mesh animation with smooth pose combinations and LOD. Not a photogrammetric scan or imported motion capture. |
| `app/lib/game-nabawi-landmark.ts` (new) | Modern Masjid an-Nabawi **inspired** architectural schematic: green/white domes, minarets, decorative courtyard, six labeled **navigable** gates with matching collision cutouts, white light, clouds, and in-game map. Not a surveyed blueprint or historical 7th-century design. Sacred buildings are immune to blaster damage. |
| `app/lib/game-touch-flight.ts`, `app/lib/game-analog-motion.ts` (new) | Deterministic tap/double-hold flight, hover and descent speed; pressure-sensitive analog joystick. |
| `app/lib/hudhud-game-intent.ts` (new) | Explicit named game request matching, local game-open event, controls event bridge; negations and informational queries do not launch. |
| `app/components/HudHudGameControls.tsx` (new) | Only Boost, Blaster and analog controls with mini ×, exactly aligned to member pricing button slots. |
| `app/search/HudHudInCardGame.tsx` (new) | Loads the genuine WebGL game lazily inside **existing Home image only** on request; black brand morph **inside** photo, 10s flight coach, smooth exit back to old photo. |
| `app/search/SearchHudHudCardStack.tsx` | Only **42 additive lines** to main: imports, game request lifecycle, data attr, in-photo game component, pricing-area controls. Existing photo, speaker, touch/swipe test contracts, paywall/membership, Messenger and Command Center untouched. No old Home code copied. |
| `app/search/SearchGuestHudHudHome.tsx`, `app/search/SearchMemberHome.tsx` | Very small explicit typed/voice game-command interception before AI/search, no login required for guest preview. |
| `app/search/search-hudhud-game-integration.css` (new) | Game-only scoped animated overlay in the *current* latest Home grid; does not alter the non-game state. Pricing buttons return smoothly on exit without final snap. |
| `scripts/game-production-integration.test.mjs`, `scripts/game-avatar-nabawi-worlds.test.mjs`, `.github/workflows/game-current-production-integration.yml` | Live source and pose/gate/intent/price/mic no-regression tests on integration branch and PR. |

### Tests, evidence and remaining unknowns
- GitHub dedicated **Current-production 1Muslim Games no-regression smoke** at `68acc9c308`: **passed**, including six gate tests and adult pose/launch tests.
- Vercel preview: Next prebuild unit tests, TypeScript and production build must be green at the actual integration SHA; earlier commits failed due a site CSS touch regex and a browser timer type, both fixed in integration branch, **do not ignore final SHA status**.
- Actual device gameplay (especially Safari responsive rendering, flight blends, full six-gate visits, multi-player collisions, speech recognition continuity, user-experience), real-world mosque layout fidelity, and server-authoritative destruction are **not verified**.
- Heavy game assets load only following an explicit game launch (dynamic import). Existing Home photos, price tiles, Qur’an, Messenger, story rendering are preserved for all other requests.
- Unintegrated old developer worlds (Ancient Egypt long Nile, Roman lion etc) remain separately developed. Portal entries for those worlds remain clearly **unavailable** until tested and integrated, not falsely displayed as ready.
- Modern mosque model is an architectural *approximation*, not a literal blueprint.

### Per-world status and next work
- Today: adult avatar, 6-entry modern Nabawi-inspired landmark, breakable training district, cloud FX and game portal.
- Future: existing city untouched, upgraded avatar/shared particle FX and current game portal.
- Jurassic: existing game world untouched, upgraded avatar and return portal.
- Time of Muhammad ﷺ: early Makkah/Madinah world untouched, upgraded avatar, retained existing prayer postures; separate modern landmark only in Today.
- Other worlds: existing code and branch work preserved; not silently merged.

**Rollback / integration:** This branch was created from SHA `549382b5`, with only game engine files and small additive Home hooks. The integration PR should be inspected and merged into latest main only after full Vercel build and GitHub smoke pass. Vercel production deploy is triggered by main merge. If a regression is found, revert the targeted integration merge commit, leaving new unrelated production features intact. Keep site layout and all recent commits when resolving conflicts.
