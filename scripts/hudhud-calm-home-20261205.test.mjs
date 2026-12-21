import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("calm Home holds one still, swipes or scrolls manually; no autoplay photograph carousel",()=>{
 const source=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(source,/idleType:"still" as const/);
 assert.match(source,/preferMotion:false/);
 assert.match(source,/if\(elapsed>=30_000\)/);
 assert.match(source,/data-calm-stage=\{idleCalmExpanded/);
 assert.match(source,/onWheel=\{event=>/);
 assert.match(source,/cycleIdlePhoto\(event\.deltaY>0\?1:-1\)/);
 assert.match(source,/cycleIdlePhoto\(direction\)/);
});
test("card transform respects quiet delay, movement cadence and reduced motion",()=>{
 const css=read("app/search/hudhud-calm-game.css");
 assert.match(css,/4500ms/);assert.match(css,/shcCalmIdleReframe 15s/);
 assert.match(css,/object-fit:cover/);assert.match(css,/prefers-reduced-motion/);
});
