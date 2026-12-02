import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {
 HOME_TOP_ENTRY_DELAY_MS,HOME_TOP_ENTRY_SCROLL_MS,HOME_TOP_ENTRY_BOUNCE_START,
 homeTopEntryEasing,homeTopEntryScrollY
} from "../app/search/useSearchHomeTopEntry.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("owner-approved premium arrival starts at .35s and completes in exactly 1s",()=>{
 assert.equal(HOME_TOP_ENTRY_DELAY_MS,350);
 assert.equal(HOME_TOP_ENTRY_SCROLL_MS,1000);
 assert.equal(HOME_TOP_ENTRY_BOUNCE_START,.74);
});
test("smooth easing is bounded, deterministic and finishes at top without negative scroll",()=>{
 assert.equal(homeTopEntryEasing(-2),0);
 assert.equal(homeTopEntryEasing(0),0);
 assert.equal(homeTopEntryEasing(1),1);
 assert.equal(homeTopEntryEasing(5),1);
 for(let t=.1;t<=1;t+=.1) assert.ok(homeTopEntryEasing(t)>=homeTopEntryEasing(t-.1));
 assert.equal(homeTopEntryScrollY(500,0),500);
 assert.ok(homeTopEntryScrollY(500,.5)<200);
 assert.ok(homeTopEntryScrollY(500,.74)<20);
 assert.equal(homeTopEntryScrollY(500,1),0);
 assert.equal(homeTopEntryScrollY(-100,.5),0);
 assert.equal(homeTopEntryScrollY(100,Number.NaN),100);
});
test("one scroll launch, no animated bounce for reduced-motion; any manual gesture cancels",()=>{
 const hook=read("app/search/useSearchHomeTopEntry.ts");
 const css=read("app/search/search-home-top-entry.css");
 const host=read("app/search/SearchDraggableDisplayName.tsx");
 assert.match(host,/useSearchHomeTopEntry\(true\)/);
 assert.match(hook,/window\.matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches/);
 assert.match(hook,/window\.location\.hash/);
 assert.match(hook,/typingOrDialog\(\)/);
 for(const gesture of ["pointerdown","touchstart","wheel","keydown","visibilitychange"]){
  assert.match(hook,new RegExp('addEventListener\\("'+gesture+'"'));
  assert.match(hook,new RegExp('removeEventListener\\("'+gesture+'"'));
 }
 assert.match(hook,/cancelAnimationFrame\(frame\)/);
 assert.match(hook,/window\.scrollTo\(0,homeTopEntryScrollY\(from,progress\)\)/);
 assert.match(css,/\.smhPage\.dsHomeMode\[data-home-top-settle="true"\] \.smhHeader/);
 assert.match(css,/animation:smhTopEdgeSettle 220ms/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.doesNotMatch(css,/\.shcPhotoEntrance|\.shcVoiceEntrance|\.hldDeck/);
});
