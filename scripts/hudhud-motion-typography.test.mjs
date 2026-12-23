import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";

const css=readFileSync(new URL("../app/hudhud/hudhud-storyboard.css",import.meta.url),"utf8");
const stage=readFileSync(new URL("../app/hudhud/HudHudFocusStage.tsx",import.meta.url),"utf8");
const motion=css.split("/* HudHud Motion Type 2.2")[1];

test("motion remains attached to the already-working narration boundary",()=>{
 assert.ok(motion,"Styles should be part of the production storyboard stylesheet");
 assert.match(stage,/activeChar>=start&&activeChar<cursor/);
 assert.match(stage,/hudStoryWordActive/);
 assert.match(motion,/\.hudStoryTranscript \.hudStoryWordActive/);
 assert.match(motion,/@keyframes hudTypeWordInk/);
});

test("short answers fade non-speaking words, but entire answer remains visible",()=>{
 assert.match(motion,/hudStorySceneanswer \.hudStoryTranscript:has/);
 assert.match(motion,/opacity:\.58/);
 assert.match(motion,/opacity:1/);
 assert.doesNotMatch(motion,/display:\s*none|visibility:\s*hidden|animation:[^;]*(blink|flash|flicker)/i);
});

test("long answers remain readable and Qur'an rendering is untouched",()=>{
 assert.match(motion,/hudStoryScenepassage/);
 assert.match(motion,/opacity:\.86/);
 assert.doesNotMatch(motion,/hudVerseArabic|hudVerseEnglish|hudStorySceneverse/);
 assert.match(stage,/HudHudVerseCard/);
});

test("reduced-motion, high-contrast, selected theme and Safari selectors fall back safely",()=>{
 assert.match(motion,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(motion,/@media\(forced-colors:active\)/);
 assert.match(motion,/@supports selector\(:has\(\*\)\)/);
 assert.match(motion,/--theme-accent/);
 assert.match(motion,/animation:none!important/);
 assert.match(motion,/opacity:1!important/);
});

test("small contained drift cannot move the composer or media player",()=>{
 assert.match(motion,/\.hudFocusContent \.hudStoryTakeaway/);
 assert.match(motion,/translate3d\(0,-3px,0\)/);
 assert.doesNotMatch(motion,/hudComposer|hudStoryHero|HudHudChatWindow|deepwatch-player/);
});
