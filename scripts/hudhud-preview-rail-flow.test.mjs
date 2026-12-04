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
