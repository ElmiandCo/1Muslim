import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read=p=>fs.readFileSync(p,"utf8");
const css=read("app/search/hudhud-command-safe-motion.css");
const loader=read("app/search/SearchHudHudIdleHint.tsx");
const stack=read("app/search/SearchHudHudCardStack.tsx");
const member=read("app/search/SearchMemberHome.tsx");
const old=read("app/search/search-member-home.css");

test("member Home actually loads scoped command containment stylesheet",()=>{
 assert.match(member,/SearchHudHudIdleHint/);
 assert.match(loader,/import "\.\/hudhud-command-safe-motion\.css"/);
 assert.match(css,/\.smhPage\.dsPage\.dsHomeMode\.smhEditorialFit/);
 assert.doesNotMatch(css,/(?:^|\n)\s*\.shcVoiceEntrance\s*\{/);
});

test("outer magnetic card is never reanimated into pricing on intro",()=>{
 assert.match(old,/animation:smhNarrationDock 940ms/);
 assert.match(css,/\.shcStack\[data-has-reply="false"\] \.shcVoiceEntrance\s*\{\s*animation:none!important/);
 assert.match(css,/\.shcStack\[data-has-reply="false"\] \.shcVoiceFloat\s*\{\s*animation:shcSafeGlassIntro 1050ms/);
 assert.match(css,/@keyframes shcSafeGlassIntro/);
 assert.match(css,/translate3d\(0,10px,0\)/);
 assert.match(css,/translate3d\(0,-2px,0\)/);
});

test("the actual command-center stack is height-bounded and scrollable",()=>{
 assert.match(stack,/data-has-reply="false"/);
 assert.match(stack,/data-command-center=\{commandCenter\?"true":"false"\}/);
 assert.match(css,/\.shcStack\[data-command-center="true"\] \.shcVoiceEntrance\s*\{/);
 assert.match(css,/max-height:clamp\(170px,30dvh,310px\)!important/);
 assert.match(css,/overflow:hidden!important/);
 assert.match(css,/transition:height 1000ms cubic-bezier/);
 assert.match(css,/\.shcStack\[data-command-center="true"\] \.shcVoiceEntrance \{ transition:none!important; \}/);
 assert.match(css,/\.shcStack\[data-command-center="true"\] \.shcCommandCopy\s*\{/);
 assert.match(css,/min-height:0!important/);
 assert.match(css,/overflow-y:auto!important/);
 assert.match(css,/-webkit-overflow-scrolling:touch/);
 assert.match(stack,/role="region" aria-label="HudHud key passages and complete written answer"/);
 assert.match(stack,/aria-live="off" tabIndex=\{0\}/);
});

test("larger text and in-flow recognized speech do not overwrite sources or mic state",()=>{
 assert.match(css,/font-size:clamp\(17px,2\.0vw,21px\)!important/);
 assert.match(css,/\.shcSpeechTether\s*\{/);
 assert.match(css,/max-height:210px/);
 assert.match(css,/shcHeardFlowIn 1000ms/);
 assert.match(stack,/\{commandCenter&&speechEchoVisible&&speechEcho&&/);
 assert.match(stack,/\{liveTranscript\.trim\(\)\?"Listening · your words":"You said · HudHud heard"\}/);
 assert.doesNotMatch(css,/position:fixed/);
 assert.match(css,/@media \(prefers-reduced-motion:reduce\),\(update:slow\)/);
});
