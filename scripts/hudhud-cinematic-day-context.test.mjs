import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("Home retains black night but switches to pure white day for signed-in and guests",()=>{
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/search/SearchGuestLanding.tsx");
 const css=read("app/search/search-cinematic-black.css");
 assert.match(member,/night\?"smhCinematicNight smhNight":"smhCinematicDay"/);
 assert.match(guest,/night\?"smhCinematicNight smhNight":"smhCinematicDay"/);
 assert.match(css,/smhCinematicDay[^{]*\{[\s\S]*?background:#fff!important/);
 assert.match(css,/\.smhCinematicNight>\.smhCinematicBackdrop::before/);
});
test("one quiet double helix remains visible with subtle parallax orbs, without alternate shapes",()=>{
 const component=read("app/search/SearchCinematicRipples.tsx");
 const css=read("app/search/search-cinematic-black.css");
 assert.match(component,/smhFormHelix/);
 for(const alternate of ["smhFormInfinity","smhFormFlower","smhFormOrbit"])assert.doesNotMatch(component,new RegExp(alternate));
 for(const orb of ["smhDepthOrbNear","smhDepthOrbMiddle","smhDepthOrbFar"])assert.match(component,new RegExp(orb));
 assert.match(component,/className="smhCinematicBackdrop"/);
 assert.match(css,/hhHelixPerspective/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});

test("appearance sun/moon toggle updates the existing global theme event",()=>{
 const settings=read("app/components/GlobalSettingsCanvas.tsx");
 assert.match(settings,/gscThemeSwitch/);
 assert.match(settings,/1muslim-theme-mode/);
 assert.match(settings,/1muslim:theme-changed/);
 assert.match(settings,/setAppearanceMode\("day"\)/);
 assert.match(settings,/setAppearanceMode\("night"\)/);
});
test("Command Center background is transparent but text still has contrast",()=>{
 const css=read("app/search/search-cinematic-black.css");
 assert.match(css,/\.shcStack\[data-command-center="true"\]>.shcVoiceEntrance \.shcVoiceFloat\{[\s\S]*?background:transparent!important/);
 assert.match(css,/\.smhCinematicNight\.smhEditorialFit/);
 assert.match(css,/\.smhCinematicDay\.smhEditorialFit/);
});
test("Home transport lives below photograph; no second play badge",()=>{
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/search/search-cinematic-black.css");
 assert.match(stage,/const movieTransport=scenes\.length>0&&!unifiedTrack\?placeTransport/);
 assert.match(stage,/\{staticHomeMedia&&movieTransport\}/);
 assert.match(stage,/placeTransport\(<HudHudVisualTrack/);
 assert.match(stage,/\{!staticHomeMedia&&movieTransport\}/);
 assert.match(css,/\.hldText \.hldNarrationToggle\{[\s\S]*?display:none!important/);
 assert.match(css,/\.hldSlideNavigator\{[\s\S]*?background:transparent!important/);
});
test("one sourced visual snapshot answers screen-awareness questions without API",()=>{
 const module=read("app/lib/hudhud-live-screen-context.ts");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 assert.match(module,/export function hudHudAnswerVisibleScene/);
 assert.match(module,/what do you see/);
 assert.match(home,/setHudHudVisibleScene\(owner/);
 assert.match(member,/hudHudAnswerVisibleScene\(question\)/);
 assert.match(guest,/hudHudAnswerVisibleScene\(q\)/);
});
