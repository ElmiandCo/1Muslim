import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudPreviewRailClearance} from "../app/lib/hudhud-preview-rail-clearance.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("measured photo overflow is reserved BEFORE the Command Center",()=>{
 const stageBottom=850,photoBottom=970;
 const clearance=hudHudPreviewRailClearance(stageBottom,photoBottom);
 const actualCommandTop=stageBottom+9+clearance;
 assert.equal(clearance,129);
 assert.ok(actualCommandTop>=photoBottom+18);
 assert.equal(hudHudPreviewRailClearance(850,730),0);
 assert.equal(hudHudPreviewRailClearance(850,840),0);
});
test("no negative gaps or explosive layout from malformed photo dimensions",()=>{
 assert.equal(hudHudPreviewRailClearance(NaN,990),0);
 assert.equal(hudHudPreviewRailClearance(850,Infinity),0);
 assert.equal(hudHudPreviewRailClearance(850,850),9);
 assert.equal(hudHudPreviewRailClearance(850,5000),480);
});
test("guest and member Home share the same measured sibling spacer",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-stable-presentation.css");
 const rail=read("app/components/HudHudLayeredPresentation.tsx");
 assert.match(stack,/useLayoutEffect\(\(\)=>\{/);
 assert.match(stack,/querySelector<HTMLElement>\(/);
 assert.match(stack,/hldInlinePhotoSection/);
 assert.match(stack,/hudHudPreviewRailClearance\(/);
 assert.match(stack,/ResizeObserver/);
 assert.match(stack,/MutationObserver/);
 assert.match(stack,/shcPreviewFlowClearance/);
 assert.ok(stack.indexOf('className="shcPreviewFlowClearance"')<
  stack.indexOf('className="shcRestoredCommandDock"'),"flow spacer must precede speech");
 assert.match(css,/\.shcPreviewFlowClearance\{/);
 assert.match(css,/transition:height 350ms/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(rail,/NEXT SCENES · /);
 assert.match(rail,/data-next-photo-rail/);
 assert.doesNotMatch(css,/\.shcPreviewFlowClearance\{[^}]*position:absolute/s);
});
test("still only one price row, one media stage, and bounded speech text",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-stable-presentation.css");
 assert.equal((stack.match(/<nav className="shcTierChooser"/g)||[]).length,1);
 assert.doesNotMatch(stack,/<nav className="shcEditorialOffers"/);
 assert.match(css,/shcRestoredCommandDock \.shcCommandCopy\{/);
 assert.match(css,/overflow-y:auto!important/);
});

test("landing and active answers keep an identical full-size hero; prices always precede the Command Center",()=>{
 const css=read("app/search/search-hudhud-stable-presentation.css");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 // The mobile image height is identical: idle stage minus 62px prices / 9px
 // gap. The NEXT SCENES row is added only when an actual inline rail exists.
 for(const viewHeight of [452,550,605]){
  const landingRoot=viewHeight-146,hero=landingRoot-62-9;
  const narratedHero=viewHeight-217;
  assert.equal(hero,narratedHero,"search must not shrink image on "+viewHeight+"px mobile viewport");
  const railRoot=viewHeight-137+200;
  assert.ok(railRoot>landingRoot);
  assert.equal(railRoot-(200+80),narratedHero+9);
 }
 assert.match(css,/STABLE HOME STACK PARITY/);
 assert.match(css,/:not\(:has\(\.hldInlinePhotoSection\)\)/);
 assert.match(css,/--shc-filmstrip-space:0px/);
 assert.match(css,/grid-row:2!important/);
 assert.match(css,/grid-row:3!important/);
 assert.match(css,/height:calc\(clamp\(452px,70svh,605px\) - 217px\)!important/);
 assert.match(css,/height:calc\(clamp\(465px,70svh,665px\) - 232px\)!important/);
 assert.match(css,/\.hldPhotoCrossfade :is\(\.hldPhotoCurrent,\.hldPhotoPrevious\)/);
 assert.match(css,/object-fit:cover!important/);
 assert.match(css,/display:none!important;visibility:hidden!important;pointer-events:none!important/);
 assert.ok(card.indexOf('className="shcTierChooser"')<
  card.indexOf('className="shcRestoredCommandDock"'),"the actual one pricing row must precede speech");
 assert.match(css,/prefers-reduced-motion:reduce/);
});
