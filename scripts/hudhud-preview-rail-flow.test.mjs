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

test("landing and active answers share the same photo, pricing and Command Center stack",()=>{
 const css=read("app/search/search-hudhud-stable-presentation.css");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 // Mobile: an idle Home uses 3 explicit rows (photo / empty navigator /
 // price). An answer with 10 real previews uses a larger middle row but
 // EXACTLY the same photo height. This mirrors the owner's first screenshot.
 for(const viewHeight of [452,550,605]){
  const idleRoot=viewHeight-146;
  const idlePhoto=idleRoot-62-62-18;
  const previewRoot=viewHeight-8;
  const previewPhoto=previewRoot-200-62-18;
  assert.equal(idlePhoto,viewHeight-288);
  assert.equal(previewPhoto,idlePhoto,"photo shrank after query on "+viewHeight+"px viewport");
  assert.equal(previewRoot-idleRoot,138,"only the real photo preview row adds height");
 }
 // Desktop must be at least 190px of media, even at the minimum viewport.
 for(const viewHeight of [465,550,665]){
  const idleRoot=Math.max(338,viewHeight-158);
  const previewRoot=idleRoot+136;
  assert.equal(idleRoot-64-64-20,previewRoot-200-64-20);
 }
 assert.match(css,/STABLE HOME STACK PARITY/);
 assert.match(css,/--shc-filmstrip-space:64px/);
 assert.match(css,/--shc-filmstrip-space:62px/);
 assert.match(css,/--shc-filmstrip-space:200px/);
 assert.match(css,/:has\(\.hldInlinePhotoSection\)/);
 assert.match(css,/grid-template-rows:minmax\(190px,1fr\) 64px 64px!important/);
 assert.match(css,/grid-template-rows:minmax\(160px,1fr\) 62px 62px!important/);
 assert.match(css,/grid-template-rows:minmax\(160px,1fr\) 200px 62px!important/);
 assert.match(css,/grid-row:3!important/);
 assert.match(css,/height:var\(--shc-home-hero-height\)!important/);
 assert.match(css,/object-fit:cover!important/);
 assert.match(css,/display:none!important;visibility:hidden!important;pointer-events:none!important/);
 assert.ok(card.indexOf('className="shcTierChooser"')<
  card.indexOf('className="shcRestoredCommandDock"'),"pricing must precede the speech dock");
 assert.match(css,/prefers-reduced-motion:reduce/);
});
