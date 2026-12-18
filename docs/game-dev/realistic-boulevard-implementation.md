# 1Muslim.Live Game — Realistic Boulevard implementation brief
Owner references: Dec 4, 2026 current blocky-city gameplay vs. bright golden-hour mosque boulevard image.

## Definition of done
Produce an ACTUAL, traversable third-person 3D Muslim city adventure that closely approaches the bright reference aesthetic. Do NOT treat a background photo or a filtered low-poly city as acceptance. Keep existing production gameplay, prayer worlds, quests, multiplayer, HudHud activation, permission and payment behavior working. One coordinated game owner integrates.

## Delivery tracks
1. **World art**: central natural-stone boulevard (real PBR texture/normal/roughness), landscaped planters, dense palms/flowers, wrought-iron lanterns, ornate ivory stone colonnades, monumental mosque-inspired structure with minarets and emerald dome. Avoid claiming real architectural surveys; mark the fictional reference-inspired setting clearly.
2. **Humanoid**: adult, naturally proportioned human, back-facing white kufi, original emerald/ivory/gold garments. Rights-cleared rigged GLB with hips/spine/head/arms/knees/feet. Real idle→walk→run→turn→jump→land blend tree; garment weight and silhouette animation. Never claim procedural mesh is realistic human asset.
3. **Lighting**: daytime-first sky, bright natural sun, ambient bounce, physically-based materials, contact shadows, subtle atmospheric fog; no dark midnight for the default preview. 60fps capable desktop and stable 30fps midrange phone are aspirational targets to MEASURE, not reported wins.
4. **Controls/physics**: third-person damped camera and controller, kinematic capsule, floor/curb/stairs/slope handling, acceleration, braking, jump, obstacle collision, no clipping; WASD/arrow and accessible mobile touch controls.
5. **Audio**: after explicit user gesture, stone/soil footsteps synchronized to locomotion, clothes, wind/palm rustle, distant birds, market chatter and selected fountain ambience. Separate mute and privacy-safe mic; never play an actual adhan casually as ambient sound when not prayer time. No network audio clips without provenance.
6. **Asset provenance**: maintain a manifest recording source, license and attribution for every third-party character, animation, texture, model and SFX. Prefer original or clearly licensed content. No generated historical claims or religious publication.
7. **Validation**: automated game controller/permission/unit regressions, exact-head TS/build and Vercel READY; browser-rendered mobile/desktop screenshots and FPS capture; preserve prior worlds/multiplayer. Production main release only through designated Delivery/owner coordinator.

## Current independently playable technical slice (draft PR #1943)
A new isolated **/preview/cinematic-boulevard** route renders a daylight 3D scene with authored procedural adult figure, walk/run/jump, PBR-like stone materials, instanced pavement, passable arcade arches, mosque/domes/minarets, 3D foliage, light and fog, shadowed sun, mobile controls and consent-gated synthesized footsteps. This is a functional art-direction prototype, not high-fidelity finished assets. No external imagery/assets or audio supplied; photoreal quality still needs professional rigged meshes and materials.

## Visual acceptance benchmark
Compare a browser screenshot from a 390×844 real preview with the user's image: bright BLUE sky, ivory arcade + landscape density, green-domed mosque centered, 1.7–1.9 m person viewed from behind with credible clothing, no cubic trees/cars or flat gray asphalt, consistent shadows/stone details, no cartoon/toy appearance. Reject if overall result still resembles the original low-poly screenshot; do not call it exact until visual comparison is credible.
