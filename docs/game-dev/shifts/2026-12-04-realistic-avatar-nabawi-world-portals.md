# SHIFT A handoff — Adult avatar, flight poses, Masjid an-Nabawi, VFX, world portals

**Run:** 2026-12-05T03:01:53.627Z UTC · Friday, December 4, 2026 at 9:01:53 PM CST (America/Chicago, CST)  
**Owner-approved request:** Implement the user's rendered hero/flight/worlds concept **in game code and playable gameplay**, not as another illustration.  
**Repository:** `ElmiandCo/1Muslim`  
**Starting game base:** `game/hudhud-touch-flight-preview-20261203` @ `168b55c7fb0001c2bb05abddb7ac6a0e63cc8f26`  
**Working game-only branch:** `game/realistic-avatar-nabawi-portals-fx-20261204` (fetch exact new HEAD SHA before next shift)  
**Main reference inspected without write:** `main` @ `549382b5b236ff27ef7b37c503232c6975e08544`; site is 82 commits ahead of previous game preview base at shift start.  
**Historic protected ref:** `8fa597b` (read-only), **not targeted for merge**.  
**Prior Bot A/B game history:** `game/world-engine-rome-lion-20261028-0200-a`, `game/living-worlds-nabawi-congregation-20261027-1440`, `game/unified-worlds-visual-physics-v2-20261108`. Compared relevant existing main and game-preview modules; independent world geometry has NOT been auto-merged.  
**Branch isolation:** only game engine, game CSS, independent game modules, tests, CI and `docs/game-dev`. No site deployment/promotion, no main edits.

## User request and implementation truth
The user asked for a realistic adult male character, comprehensive walking/flying/turning/landing/shooting motion combinations, better blaster VFX and building damage, architecturally grounded Masjid an-Nabawi with multiple walkable entrances, sunlight/clouds, and a better walk-through world portal.

**This is an incremental procedurally articulated 3D upgrade, not a photorealistic scanned/rigged humanoid.** The existing WebGL engine has no supplied GLB/FBX character animation assets. We added smooth ellipsoid/cylinder anatomy and coordinated procedural poses without replacing all worlds or suggesting scanned motion capture is already present.

## Exact modified paths / features
| Path | Functions or modules | Before → after / evidence |
|---|---|---|
| `app/lib/game-avatar-rig.ts` (new) | `gameAvatarPose`, `drawGameMan` | Adult proportions with skin, hair/beard, clothed shoulder/waist, elbow/knee/boots, a 3D gun, shooting pose, stride, takeoff, hover, forward cruise, banking with yaw turn, rise/descend and touchdown crouch; LOD facial detail variants. |
| `app/components/SharedGameLobby.tsx` | `makeRenderer` adds `sphere` and `limb`, `avatar` dispatches rig | New reusable 12×16-division sphere and 16-sector cylinder GPU vertex buffers. Reuses the original cube shader/render function for every world and all existing player physics/controls. Character uses measured movement, turning and flight transition timestamps, culls peers beyond 260 units; restores prior ruku/sujud/sitting rendering in historical world (no prayer regression). |
| `app/lib/game-nabawi-landmark.ts` (new) | `NABAWI_GATES`, `NABAWI_WALLS`, `NABAWI_ROOFS`, `NABAWI_SOLIDS`, `drawNabawiLandmark`, `findNabawiGate` | Interpretive modern rectangular mosque site, SIX distinct open entrances, physical wall strips with gates cut out, raised roof slabs for landing, marble, colonnades, ivory domes, SE green dome, six minarets, courtyard shade canopies, warm light and stable soft-white shafts/cloud banks. Render/collision coordinates match. **Schematic, not a surveyed blueprint**. |
| `app/components/SharedGameLobby.tsx` | Modern Today landmark, collisions, existing `fireShot` | Replaces older blocky solid mosque with navigable gate openings. Holy area near mosque excluded from blaster fire; all sacred geometry nondestructible. Ground-floor navigation and roof landing supported through shared solid volumes. |
| `app/components/SharedGameLobby.tsx` | `shotFx`, `showShotFx`, `playShotSound`, projectile render, `hitArchitecture` | Vivid projectile core plus 4 motion trails, localized spark/fragment particles, muzzle flash, click-to-shoot oscillator audio (browser permission permitting), synced five-hit damage state. Twelve **designated satellite-district training buildings** lose collision and swap to rubble; rebuild at 5min. Prior 80 props retain their own damage logic; remote `structure-break` accepts restricted `building-0..11` IDs. No false claim of authoritative combat. |
| `app/components/SharedGameLobby.tsx` | `WORLD_TRAVEL`, `travelWorld`, `portalTransition`, near-portal detection | Portal walk-through opens only connected Today, Future, Jurassic and historical Makkah world selectors. Moses / Roman Judea are labeled unavailable (not falsely enterable). Scoped 720ms departure and 1050ms arrival animation with a glow/vortex. Return portals also appear in Jurassic and historical Makkah; existing Future portal retained. |
| `app/components/SharedGameLobby.module.css` | `.modal`, `.picker`, `.worldOption`, `.portalTransition`, `.root[data-embedded=true]` | Premium small responsive world cards with availability colors, portal animation and reduced-motion fallbacks; crucially allows portal selector ONLY when encountered even in otherwise HUD-clean HudHud photo mode. |
| `app/components/SharedGameLobby.tsx` | Shared in-world atmosphere | Additional nearby bright white volumetric-looking ellipsoid cloud banks throughout playable Earth skies, blue-tinted on Future; no moon/EVA/space clouds. Soft bright decorative light above mosque; light is not asserted as a supernatural event. |
| `app/components/SharedGameLobby.tsx` | `worldMapOpen` existing world map | Adds discoverable modern mosque marker and six-gate interpretive inset plus labeled, accessible entrances; marks breakable training-building district. No real-world navigation claim. |
| `scripts/game-avatar-nabawi-worlds.test.mjs` (new) | 5 Node test groups | Pose blending, procedural body/limb geometry, six collision-clear gates, near/far architectural draw culling, and game-only preservation / portal no-regression. |
| `.github/workflows/game-hudhud-requested-preview.yml` | Isolated branch CI | Trigger dedicated world/avatar branch and run legacy HudHud intent, touch flight, pricing/analog and new game rig/plan tests. |
| This note + `docs/game-dev/SHIFT_LOG.md` | Persistent game-only handoff | No-regression contract, exact changed paths, verified vs not, integration/rollback. |

## Architectural reference and humility
Saudi Ministry of Hajj and Umrah's information about Prophet's Mosque and Saudi Press Agency gate overview both describe the modern mosque with multiple named gates: Al-Salam, Ar-Rahmah, Jibril, Al-Nisa and others. The simplified game model uses six navigable entrance positions and a modern green dome/courtyard umbrella idiom. The gates are **schematic game-world coordinates**, not a surveyed, publicly valid or visitor-guidance floor plan; scale/distance from Makkah is compressed for gameplay. No modern green dome is claimed in the original 7th-century settlement.

References: https://haj.gov.sa/en/Al-Madinah-Al-Munawwarah/Information-About-the-Prophets-Mosque and https://www.spa.gov.sa/en/N2528510 .

## Tests, verified vs unverified
- **Verified earlier:** GitHub Actions dedicated game smoke after new rig/Nabawi/portal test introduction at `3011941056` completed **success**; Vercel compiled the engine/rig/physics/FX versions, e.g. `2bdee3cd87` reached **READY**, subsequent commits need individual final build verification.
- **Source-level:** `scripts/game-avatar-nabawi-worlds.test.mjs` includes live Node imports and measured gate collision assertions (not visual-only).
- **Unverified:** Real iPhone gameplay, FPS after many remote avatars, procedural pose attractiveness, all 6 gate entrances with collision from inside and outside, 5-hit multiplayer damage in simultaneous clients, hardware WebGL on low-end phones, live sound permissions, actual photo-realism, and full spatial accuracy of mosque. Do not claim these are proven.
- Server authority **not implemented/verified**; damaging buildings syncs via existing broadcast. Disconnected clients may not reconstruct damage, and nonreliable channels may drop updates.
- No new GLB models/motion-capture clips were provided. Future major realism pass should add licensed character GLB and retargeted animation state machine only when safe for mobile and authorized.

## World-by-world progress (this branch only)
- **Today / modern city:** procedural adult avatar, improved sky, navigable modern Nabawi landmark, 12 destructible training buildings, portal selector and interactive entry.
- **Future:** shared adult avatar/shot FX, sky tint and existing Future City scene untouched; walk-through existing Future portal selects destinations.
- **Jurassic:** shared adult avatar/shot FX and new return portal near x24,z0; dinosaurs, terrain, colliders unchanged.
- **Time of Muhammad ﷺ:** shared avatar/FX, existing early Makkah + Madinah interpretive world unchanged; historical prayer poses retained; return portal near x28,z115. Modern landmark only in Today's world.
- **Moses/Parted Sea, Ancient Egypt, Roman Judea/Colosseum, Space/other advanced worlds:** older Bot A/B feature branches remain separate. Their source was not flattened/merged here. Displayed as unavailable when not actually connected to shared game hub. No false “completed” claim.
- **Belt Boyz roofless council, multiplayer voice, unrelated Home and membership/Explore:** untouched by this shift; renderer additions are optional per-avatar rendering only.

## Safe selective integration and rollback
- This branch descends from the **Dec 3 game preview**, which is **dozens of commits behind** contemporary main. **DO NOT merge this entire branch into main or the protected site.** Instead fetch newest main, current Home/photo/pricing/Command Center/Explore contracts and review game-only changes; cherry-pick/test targeted `SharedGameLobby.tsx`, its module CSS and the two imported game helper modules. Do not copy older Search Home/page/layout/GoLive/feed/profile/Qur'an components. Rebase integration only with conflicts resolved against newest website. Next Bot B should work on scenery/world files in separate branch and not overwrite the physics renderer.
- Before any production promotion: owner approval, exact commit diff review, CI and Next.js build, iPhone Safari guest touch play, all gate approaches, protected scenery, flight/landing, multiplayer shot synchronization, and performance.
- Rollback this work: discard the independent branch or revert its game-only commits. No production rollback required; main and protected baseline unchanged.

## Next shift TODO
1. Confirm last commit's GitHub smoke and Vercel preview reached READY, inspect browser screenshots and test actual game on a phone (look/flight/turn/land/blast).
2. Walk through all six mosque entrances and open the gate-map inset, verify collision roof and non-destructible guard.
3. Fire five hits at a labeled satellite training building while a second player watches; assert both peers see rubble and collision drop, then 5min rebuild. Improve server-authoritative persistence in a **separate reviewed task**.
4. Profile GPU draw calls with 1/5/15 peers. Optimize lower LOD and potentially replace procedural adult rig with an actual rigged GLB/retargeted animations if performance permits.
5. Integrate remaining World Engine/Living Worlds Egypt/Rome/Judea branches **selectively** and update the available portal list only after those worlds demonstrably work.
