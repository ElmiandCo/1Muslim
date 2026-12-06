import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudSpokenListCue} from "../app/lib/hudhud-spoken-list-cue.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("Each genuine numbered or bullet speech passage owns just one precise 3D cue",()=>{
 assert.deepEqual(hudHudSpokenListCue("1. Performing the ritual with intention","passage"),{
  order:"1",title:"Performing the ritual with intention"});
 assert.deepEqual(hudHudSpokenListCue("2) The next step\nExplain it further","passage"),{
  order:"2",title:"The next step"});
 assert.deepEqual(hudHudSpokenListCue("• Make your intention clear","passage"),{
  order:"•",title:"Make your intention clear"});
 assert.deepEqual(hudHudSpokenListCue("- Purification comes first","passage"),{
  order:"•",title:"Purification comes first"});
 assert.equal(hudHudSpokenListCue("Islam to me means peace","passage"),null);
 assert.equal(hudHudSpokenListCue("1. A verse is verified","verse"),null);
 assert.equal(hudHudSpokenListCue("No matching source image available","passage"),null);
});
test("A numbered Command Center narration is also a complete upper slide heading",()=>{
 const cases=[
  ["1. Dr. Jane studies cells",{order:"1",title:"Dr. Jane studies cells"}],
  ["1. Prof. Ahmed explains geometry",{order:"1",title:"Prof. Ahmed explains geometry"}],
  ["١. الخطوة الأولى",{order:"١",title:"الخطوة الأولى"}],
  ["۲) گام دوم",{order:"۲",title:"گام دوم"}],
  ["1. X",{order:"1",title:"X"}],
  ["1. **[Dr. Jane](https://example.org) studies cells**",{order:"1",title:"Dr. Jane studies cells"}],
  ["2) The next step\\nExplain it further",{order:"2",title:"The next step"}],
 ];
 for(const [spoken,expected] of cases)
  assert.deepEqual(hudHudSpokenListCue(spoken,"passage"),expected,spoken);
 assert.equal(hudHudSpokenListCue("1. Dr. Jane studies cells","verse"),null);
 assert.equal(hudHudSpokenListCue("An ordinary paragraph","passage"),null);
});

test("Narrated words rise from their existing lower baseline to the heading with readable timing",()=>{
 const css=read("app/search/hudhud-extended-spoken-3d-beats.css");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(css,/shcSpeechNow\[data-active-speaker="hudhud"\]:has\(>\.shcLiveCaption\)/);
 assert.match(css,/\.shcLiveNarratedText\{/);
 assert.match(css,/\.shcCinemaStage\{/);
 assert.match(css,/\.shcMessengerSpokenWords\[data-live-words\]:not\(\[data-live-words="0"\]\)/);
 assert.match(css,/overflow:visible!important; \/\* The old 100px word box chopped off tall words/);
 assert.match(css,/padding:0 9px clamp\(67px,15%,115px\)/);
 assert.match(css,/@keyframes shcUnbrokenSpeechRise\{[\s\S]*?100%\{transform:translate3d/);
 assert.match(css,/@keyframes shcUnbrokenSpeechRead\{[\s\S]*?72%\{opacity:1\}[\s\S]*?100%\{opacity:0\}/);
 assert.match(card,/Date\.now\(\),9,6200/);
 assert.match(card,/className="shcNarrationControl"/);
 assert.match(card,/className="shcCommandResizeHandle"/);
});
test("Source-accurate 3D point appears on upper photo with diagonal 3.8s white ascent",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const comp=read("app/search/HudHudNumberedBeat.tsx");
 const css=read("app/search/hudhud-extended-spoken-3d-beats.css");
 assert.match(card,/const spokenBeat=scene\?hudHudSpokenListCue\(scene\.narration,scene\.kind\):null/);
 assert.match(card,/HudHudNumberedBeat key=\{sceneIndex\+":"\+spokenBeat\.order\}/);
 assert.match(card,/hasPhoto=\{Boolean\(imageUrl\|\|selectedGallery\.length\)\}/);
 assert.match(comp,/shcNumberedBeatWhite/);
 assert.match(comp,/shcNumberedBeatDigit/);
 assert.match(comp,/shcNumberedBeatTitle/);
 assert.match(css,/animation:shcNumberedWhiteLift 3\.8s/);
 assert.match(css,/animation:shcNumberedWordsRise 3\.8s/);
 assert.match(css,/height:78%/); // upper real-photo half remains
});
test("No stock 'no matching image' text; quiet layered orb persists and fades on source arrival",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const comp=read("app/search/HudHudNumberedBeat.tsx");
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/search/hudhud-extended-spoken-3d-beats.css");
 assert.doesNotMatch(card,/<span>No matching source image available<\/span>/);
 assert.doesNotMatch(layer,/<span>No matching source image available<\/span>/);
 assert.match(layer,/HudHudPresentationOrb visible=\{Boolean\(alwaysVisualStage&&mediaKind==="none"\)\}/);
 assert.match(layer,/HudHudNumberedBeat key=\{chosen\+":"\+spokenBeat.order\}/);
 assert.match(css,/:is\(\.shcPhotoFloat,\.hldMedia\) \.shcNumberedBeatWords/);
 assert.match(card,/HudHudPresentationOrb visible=\{Boolean\(hasReply&&!imageUrl&&!pillarCard&&!selectedGallery\.length/);
 assert.match(comp,/hudV2Sphere/);
 assert.match(comp,/hudV2OrbitSwarm/);
 assert.match(css,/transition:opacity 1100ms ease,transform 1100ms/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(card,/pillarCard\?<HudHudPillarStage card=\{pillarCard\}/);
});
