# 1Muslim.Live game — verified integration handoff

## 2026-12-04 · Natural voice/typed requests to open the single 1Muslim game
- **Shift:** HudHud game intent repair, America/Chicago (CST); **starting production main:** `de95d29958d025727a2720bf75aa0baffc3b7377` (previous 3D game merge), **working branch:** `game/hudhud-natural-play-intents-20261204` (fetch current branch SHA before selective merge).
- **Before:** Shared `isHudHudGameLaunchRequest` required the literal “One Muslim”/“1Muslim”/“Keemy's Adventure” name. Conversational “Can I play a game?”, “Could you open the game?”, “Let's play” and “Can I play something?” went to AI/search instead of opening existing in-card WebGL game.
- **After:** The same single predicate recognizes explicit, object-grounded natural commands: open/start/load/launch/play a/the game, named world, `wanna/want to play`, “let's play”, “can I/we play”, “can you play with me”, “can I play something”, “I need a game”, and some game availability requests that ask to play. Generic requests open the *one available 1Muslim game*, not an invented game catalog.
- **Safety and specificity:** “Don't open/play”, “not now”, “tomorrow/later”, questions about why/how to play or what the game is, quoted commands, past-tense “we were playing”, and unrelated “play music/Qur'an/chess” remain in the normal HudHud conversation. Does not launch merely for the word `game` or a brand mention.
- **Exact files:** `app/lib/hudhud-game-intent.ts` (`isHudHudGameLaunchRequest`, normalizer/intent patterns, no event/wiring changes); `scripts/game-production-integration.test.mjs` (expanded positive/negative test inputs). No engine, gameplay, pricing, Qur'an, Messenger, profile, feed, Home CSS, or guest/member component modifications.
- **Integration:** Both `SearchMemberHome.tsx` and `SearchGuestHudHudHome.tsx` call the shared matcher before AI, and `SearchHudHudCardStack.tsx` also honors explicit game commands. Game stage and Exit remain as production currently. Branch created directly from then-current main; merge ONLY these two game-specific files and this game-dev handoff.
- **Verification:** First PR smoke detected the false-positive “We were playing some games yesterday”, which was corrected by requiring a present-tense `play/try` game object or an explicit “I feel like playing” desire. Latest GitHub Actions game smoke and Vercel deployment must both pass before reporting READY. Full iPhone microphone recognition and gameplay smoke still unverified.
- **Rollback:** Revert this specific intent-only PR/merge to restore exact old activation phrase; 3D gameplay and Home remain unaffected. **Next shift:** test guest and signed-in live voice on actual Safari, including “can you open a game”, “I wanna play”, “can I play something” and “don't launch”.
- **Related:** [Game engine / current site integration handoff](#2026-12-04--shift-a-production-integration-from-current-main).

---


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
