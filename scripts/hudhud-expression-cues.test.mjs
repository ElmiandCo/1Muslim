import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {
 planHudHudExpressionCue,shouldShowHudHudExpressionCue,HUDHUD_EXPRESSION_CUES
} from "../app/lib/hudhud-expression-cues.ts";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("decorative warmth appears only when the narrated passage truly supports it",()=>{
 const good=planHudHudExpressionCue("It was a heartfelt act of kindness.");
 assert.equal(good?.kind,"heart");
 assert.equal(good?.symbol,"♥");
 assert.equal(planHudHudExpressionCue("Adolf Dassler founded Adidas in Germany."),null);
 assert.equal(planHudHudExpressionCue("In a heartwarming story, the community helped." ,{noVisuals:true}),null);
 assert.equal(planHudHudExpressionCue("A heartfelt story about a tragedy."),null);
 assert.equal(planHudHudExpressionCue("Allah teaches compassion in the Qur'an."),null);
 assert.equal(planHudHudExpressionCue("An authentic Hadith says kindness matters.",{religiousEvidence:true}),null);
});

test("funny and surprising narrative flourishes are sparse and source-neutral",()=>{
 assert.equal(planHudHudExpressionCue("Here's a joke about a very forgetful computer.")?.kind,"smile");
 assert.equal(planHudHudExpressionCue("What an amazing discovery about the planet.")?.kind,"wonder");
 assert.equal(planHudHudExpressionCue("The 45th president spoke yesterday."),null);
 assert.equal(planHudHudExpressionCue("An election was discussed alongside a fun fact."),null);
 assert.equal(planHudHudExpressionCue("Here is a joke.",{latestUserWords:"Tell me about the war."}),null);
 assert.equal(planHudHudExpressionCue("A heartwarming story.",{latestUserWords:"Explain a Qur'an verse."}),null);
 assert.equal(planHudHudExpressionCue("It involves a bombing, but here's a joke."),null);
});

test("explicit volume/frustration feedback is not a judgment of the person",()=>{
 assert.equal(planHudHudExpressionCue("Okay, I'll be brief.",{latestUserWords:"You're too loud."})?.kind,"quiet");
 assert.equal(planHudHudExpressionCue("Okay, I'll be brief.",{latestUserWords:"Please lower your volume."})?.kind,"quiet");
 assert.equal(planHudHudExpressionCue("Okay, I'll be brief.",{latestUserWords:"Shut up."})?.kind,"gentle");
 assert.equal(planHudHudExpressionCue("Here is an explanation.",{latestUserWords:"You are rude."}),null);
 assert.equal(planHudHudExpressionCue("That is funny.",{latestUserWords:"Too loud",speaking:false}),null);
 assert.equal(planHudHudExpressionCue("That is funny.",{userInteracting:true}),null);
});

test("one short cue has a cooldown, no new slides, no aggressive flashes",()=>{
 for(const cue of Object.values(HUDHUD_EXPRESSION_CUES)){
  assert.equal(cue.role,"decorative");
  assert.ok(cue.durationMs>=1600&&cue.durationMs<=2800);
  assert.ok(cue.minimumGapMs>=8000);
  assert.equal(shouldShowHudHudExpressionCue(cue,10000,0),cue.minimumGapMs<=10000);
  assert.equal(shouldShowHudHudExpressionCue(cue,20000,16000),false);
  assert.equal(shouldShowHudHudExpressionCue(cue,40000,10000),true);
 }
 assert.equal(shouldShowHudHudExpressionCue(null,1000,0),false);
});

test("UI component is a small, passive overlay, not an unreviewed media source",()=>{
 const component=read("app/components/HudHudExpressionOverlay.tsx");
 const style=read("app/components/hudhud-expression-overlay.css");
 assert.match(component,/pointer-events|hudExpressionCue/);
 assert.match(component,/shouldShowHudHudExpressionCue/);
 assert.match(component,/aria-hidden="true"/);
 assert.match(component,/document.hidden/);
 assert.match(style,/pointer-events:none/);
 assert.match(style,/prefers-reduced-motion:reduce/);
 assert.match(style,/transition:opacity 1s/);
 assert.doesNotMatch(component,/fetch\(|localStorage|sessionStorage|new Audio|speechSynthesis|MediaRecorder|sendBeacon/);
 assert.doesNotMatch(component,/onClick|onPointer|onTouch|setInterval/);
});

test("shared HudHud Home/fullscreen image presenter mounts expressions without replacing sourced images",()=>{
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const focus=read("app/hudhud/HudHudFocusStage.tsx");
 assert.match(layer,/import HudHudExpressionOverlay/);
 assert.match(layer,/import \{planHudHudExpressionCue\}/);
 assert.match(layer,/expressionCue=planHudHudExpressionCue\(scene\?\.narration/);
 assert.match(layer,/religiousEvidence:Boolean\(verseData\|\|scene\?\.kind==="hadith"\)/);
 assert.match(layer,/expressionNoVisuals=mediaKind!=="photo"/);
 assert.match(layer,/userInteracting:expressionInteracting/);
 assert.match(layer,/<HudHudExpressionOverlay cue=\{expressionCue\}/);
 assert.match(layer,/sceneKey=\{presentationKey\+"\|"\+chosen\}/);
 assert.match(home,/<HudHudLayeredPresentation line=\{line\}/);
 assert.match(focus,/<HudHudLayeredPresentation line=\{latest\}/);
 assert.match(layer,/hldPhotoCrossfade/);
 assert.match(layer,/previousPicture\?\.src/);
 assert.doesNotMatch(layer,/setExpressionScene\(|localStorage\.setItem\(.*expression/);
});
