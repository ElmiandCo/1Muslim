import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {HUDHUD_MAX_INPUT_WORDS,HUDHUD_MAX_INPUT_CHARS,HUDHUD_ACK_DELAY_MS,hudHudWordCount,limitHudHudInput,chooseHudHudThinkingAck,hudHudComposerHeight} from "../app/lib/hudhud-conversation-flow.ts";

test("200 words accepted; 201st clipped for typed and recognized speech",()=>{
 const text=Array.from({length:200},(_,i)=>"word"+i).join(" ");
 assert.equal(hudHudWordCount(text),200);
 assert.equal(limitHudHudInput(text),text);
 assert.equal(hudHudWordCount(limitHudHudInput(text+" overflow tail")),200);
 assert.equal(limitHudHudInput("  سلام   عليكم  "), "  سلام   عليكم  ");
});
test("hard character limit and Unicode whitespace remain bounded",()=>{
 assert.equal(HUDHUD_MAX_INPUT_WORDS,200);
 assert.equal(HUDHUD_MAX_INPUT_CHARS,1600);
 assert.ok(limitHudHudInput("a".repeat(2100)).length<=HUDHUD_MAX_INPUT_CHARS);
 assert.equal(hudHudWordCount("السلام\nعليكم\twarahmatullah"),3);
});
test("thinking acknowledgments rotate and 'Bismillah' only comes in religious context",()=>{
 assert.ok(HUDHUD_ACK_DELAY_MS>=650);
 const casual=Array.from({length:4},(_,i)=>chooseHudHudThinkingAck("What's on the screen?",i));
 assert.equal(new Set(casual).size,4);
 assert.ok(casual.every(x=>!x.includes("Bismillah")));
 assert.equal(chooseHudHudThinkingAck("What does the Quran say?",0),"Bismillah.");
 assert.notEqual(chooseHudHudThinkingAck("What does the Qur'an say?",1),"Bismillah.");
});
test("interface is bounded, responsive and voice ack is canceled before narration",()=>{
 const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 assert.match(page,/limitHudHudInput/);
 assert.match(page,/chooseHudHudThinkingAck/);
 assert.match(page,/clearThinkingAck\(\)/);
 assert.match(page,/HUDHUD_ACK_DELAY_MS/);
 assert.match(page,/<textarea ref=\{input\}/);
 assert.match(page,/aria-label="Ask HudHud"/);
 assert.match(page,/hudHudWordCount\(draft\)/);
 assert.match(page,/onKeyDown=/);
 const css=readFileSync(new URL("../app/hudhud/hudhud.css",import.meta.url),"utf8");
 assert.match(css,/\.hudInputPill textarea/);
 assert.match(css,/@media\s*\(prefers-reduced-motion:reduce\)/);
});

test("native keyboard lifts only the floating composer; the slide stage remains fixed",()=>{
 const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/hudhud/hudhud.css",import.meta.url),"utf8");
 assert.match(page,/const visual=window\.visualViewport/);
 assert.match(page,/setViewport\(\{height:layoutHeight,keyboardLift:editing&&occluded>=110\?occluded:0\}\)/);
 assert.match(page,/--hudKeyboardLift/);
 assert.doesNotMatch(page,/height:visual\.height,top:visual\.offsetTop/);
 assert.match(css,/\.hudPage \.hudComposerArea\{\s*position:absolute/);
 assert.match(css,/bottom:var\(--hudKeyboardLift,0px\)/);
 assert.match(css,/\.hudPage \.hudMain\{padding-bottom/);
 assert.match(page,/document\.addEventListener\("focusin",focusChange\)/);
 assert.match(page,/document\.addEventListener\("focusout",focusChange\)/);
 assert.match(page,/orientationchange/);
});
test("typed, pasted and dictated drafts grow smoothly to viewport-safe height",()=>{
 const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/hudhud/hudhud.css",import.meta.url),"utf8");
 assert.equal(hudHudComposerHeight(25,700),44,"short question is a single line");
 assert.equal(hudHudComposerHeight(110,700),110,"two to four wrapped lines grow naturally");
 assert.equal(hudHudComposerHeight(220,700),220,"longer draft shows more lines");
 assert.equal(hudHudComposerHeight(999,700),320,"bound tall composer");
 assert.equal(hudHudComposerHeight(999,360),216,"iPhone keyboard reduces safe available height");
 assert.equal(hudHudComposerHeight(999,0),320,"invalid viewport uses safe fallback");
 assert.match(page,/node\.style\.height="auto"/);
 assert.match(page,/hudHudComposerHeight\(contentHeight,/);
 assert.match(page,/window\.visualViewport\?\.height\|\|window\.innerHeight/);
 assert.match(page,/node\.style\.overflowY=contentHeight>height\?"auto":"hidden"/);
 assert.match(page,/setComposerExpanded\(height>62\)/);
 assert.match(page,/node\.selectionStart===node\.value\.length/);
 assert.match(page,/setDraft\(normalized\)/);
 assert.match(page,/className=\{"hudInputPill"\+\(composerExpanded/);
 assert.match(css,/\.hudPage \.hudInputPill textarea\{/);
 assert.match(css,/max-height:320px/);
 assert.match(css,/transition:height \.2s cubic-bezier/);
 assert.match(css,/backdrop-filter:blur\(20px\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/forced-colors:active/);
 assert.match(page,/className="hudComposerContextSr"/);
 assert.match(page,/window\.matchMedia\("\(hover: hover\) and \(pointer: fine\)"\)/,
  "touch keyboard Enter should type a newline, while desktop Enter sends");
});

test("photo remains the source-backed hero with compact but accessible narration controls",()=>{
 const stage=readFileSync(new URL("../app/hudhud/HudHudFocusStage.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/hudhud/hudhud-storyboard.css",import.meta.url),"utf8");
 const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 assert.match(stage,/scene\.kind!=="gallery"&&scene\.kind!=="image"/);
 assert.match(stage,/aria-label="Stop HudHud narration"/);
 assert.doesNotMatch(stage,/>Stop narration<\/button>/);
 assert.match(css,/\.hudStoryHeroDescription\{/);
 assert.match(css,/\.hudStoryControls button\{/);
 assert.match(page,/aria-label="Hear HudHud's reply"/);
 assert.match(page,/parseHudHudLocalAction\(message\)/);
 assert.match(page,/HUDHUD_VOICE_INPUT_EVENT/);
 assert.match(stage,/Image source: \{image\.source\}/);
});

test("HudHud layered presentation persists while typing and overlays real photos with readable text",()=>{
 const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/hudhud/hudhud.css",import.meta.url),"utf8");
 assert.match(page,/function HudHudWelcome\(\)/);
 assert.match(page,/<h1>HudHud<\/h1>/);
 assert.match(page,/>YOUR INTELLIGENT ASSISTANT<\/p>/);
 assert.doesNotMatch(page,/hudWelcomeBird|hudDoveBody|hudDoveWing/);
 assert.doesNotMatch(css,/hudWelcomeBird|hudWelcomeFloat/);
 assert.match(page,/<h1>HudHud<\/h1>/);
 assert.match(page,/<HudHudPresentationAtmosphere\/>/);
 assert.match(page,/<HudHudWelcome\/>/);
 assert.doesNotMatch(page,/!lines\.some\(line=>line\.role==="assistant"\)&&!busy&&!focused&&!draft\.trim\(\)/);
 assert.match(page,/HUDHUD_PARTICLE_POINTS/);
 assert.match(page,/className="hudPresentationParticles"/);
 assert.match(css,/\.hudPage \.hudPresentationAtmosphere/);
 assert.match(css,/\.hudPage \.hudPresentationParticles>i/);
 assert.match(css,/\.hudPage \.hudPresentationOrbit/);
 assert.match(css,/\.hudPage \.hudPresentationWaveFar/);
 assert.match(css,/\.hudPage \.hudMain:has\(\.hudFocusCard:not\(\.hudFocusIdle\)/);
 assert.match(css,/\.hudPage \.hudFocusContent \.hudStorySceneimage \.hudStoryHero>img/);
 assert.match(css,/object-fit:contain/);
 assert.match(css,/\.hudPage \.hudFocusContent \.hudStorySceneimage \.hudStoryHeroDescription strong/);
 assert.match(css,/\.hudPage \.hudFocusContent \.hudStorySceneimage \.hudStoryHeroDescription small/);
 assert.match(page,/className="hudMicAccessHint" role="status"/);
 assert.match(page,/className="hudMicAccessGlyph"/);
 assert.match(page,/className="hudMicAccessCopy"/);
 assert.match(page,/Microphone access is off\. You can still type\./);
 assert.match(page,/onClick=\{\(\)=>void requestMicrophonePermission\(\)\}/);
 assert.match(page,/microphone\|speech recognition\|voice recognition/i);
 assert.match(css,/\.hudPage \.hudMicAccessHint\{/);
 assert.match(css,/\.hudPage \.hudMicAccessHint \.hudMicAccessCopy/);
 assert.match(css,/\.hudPage \.hudMicAccessHint button\{/);
 assert.match(css,/\.hudPage\.hudKeyboardOpen \.hudMicAccessHint/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/@media\(forced-colors:active\)/);
 assert.doesNotMatch(page,/Microphone access is blocked\. Allow it in your browser settings, or type instead\./);
});

test("full HudHud response floats on a readable card over a separate photo like welcome",()=>{
 const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 const stage=readFileSync(new URL("../app/hudhud/HudHudFocusStage.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/hudhud/hudhud-focus.css",import.meta.url),"utf8");
 assert.match(page,/<HudHudFocusStage lines=\{lines\} welcomeStyleCards/);
 assert.match(stage,/welcomeStyleCards\?:boolean/);
 assert.match(stage,/className="hudDeckPhotoCard"/);
 assert.match(stage,/hudWelcomeDeckLayout/);
 assert.match(stage,/hudCardMediaScene/);
 assert.match(stage,/cardPhoto\?\.imageUrl\|\|cardArtwork\.day/);
 assert.match(css,/\.hudPage \.hudWelcomeDeckLayout \.hudDeckPhotoCard\{/);
 assert.match(css,/\.hudPage \.hudWelcomeDeckLayout \.hudCardStack>\.hudFocusContent\{/);
 assert.match(css,/background:rgba\(255,255,255,\.985\)!important/);
 assert.match(css,/\.hudCardMediaScene>\.hudDeckPhotoCard/);
 assert.match(css,/\.hudStoryArticleScroll\{/);
 assert.match(css,/@media\(max-width:600px\)/);
 assert.match(css,/@media\(forced-colors:active\)/);
});
