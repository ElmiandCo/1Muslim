import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const css=readFileSync("app/search/hudhud-command-scroll-viewport.css","utf8");
const layout=readFileSync("app/layout.tsx","utf8");
const home=readFileSync("app/search/SearchHudHudCardStack.tsx","utf8");
const source=readFileSync("app/search/search-hudhud-cards.css","utf8");
const extract=(tail)=>{
 const selector=".shcStableRoot .shcStack[data-command-center=\"true\"] "+tail;
 const index=css.indexOf(selector);
 assert.ok(index>=0, "Missing scoped "+tail+" selector");
 const brace=css.indexOf("{",index),end=css.indexOf("}",brace);
 assert.ok(brace>=0&&end>brace,"Malformed CSS rule");
 return css.slice(brace+1,end);
};
test("dedicated stylesheet is loaded by the app without editing shared presenter",()=>{
 assert.match(layout,/import "\.\/search\/hudhud-command-scroll-viewport\.css";/);
 assert.match(home,/className="shcVoiceCopy shcCommandCopy"/);
 assert.match(home,/ref=\{commandScroll\}/);
 assert.match(home,/role="region" aria-label="HudHud key passages and complete written answer"/);
 assert.match(home,/tabIndex=\{0\}/);
});
test("outer white glass card remains bounded in its original stage",()=>{
 const entrance=extract(".shcVoiceEntrance");
 assert.match(entrance,/height:\s*55%/);
 assert.match(entrance,/max-height:\s*62%/);
 assert.match(entrance,/overflow:\s*hidden/);
 const frame=extract(".shcVoiceFloat");
 for(const required of [/height:\s*100%/,/min-height:\s*0/,/max-height:\s*100%/,/overflow:\s*hidden/])
  assert.match(frame,required);
 assert.match(source,/\.shcStableRoot\s*\{/);
 assert.doesNotMatch(css,/\b(body|html)\s*\{/);
});
test("long full answers and source text scroll only within the focusable text region",()=>{
 const scroll=extract(".shcCommandCopy");
 for(const required of [/flex:\s*1\s+1\s+0%/,/height:\s*0/,/min-height:\s*0/,/overflow-y:\s*auto/,/overscroll-behavior:\s*contain/,/-webkit-overflow-scrolling:\s*touch/,/touch-action:\s*pan-y/])
  assert.match(scroll,required);
 assert.match(home,/hudHudCommandScrollDelta/);
 assert.match(home,/manualReadUntil\.current/);
 assert.match(home,/commandWindow\.before/);
 assert.match(home,/commandWindow\.after/);
});
test("reduced-motion uses immediate inner scrolling while preserving reading access",()=>{
 assert.match(css,/@media\s*\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/scroll-behavior:\s*auto/);
});
