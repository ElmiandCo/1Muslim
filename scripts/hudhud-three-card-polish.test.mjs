import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";

const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("retired guest-only maintenance no longer prevents regular sign-in",()=>{
 const maintenance=read("app/lib/guest-maintenance.ts");
 const layout=read("app/layout.tsx");
 const search=read("app/search/page.tsx");
 assert.match(maintenance,/export const GUEST_MAINTENANCE = false;/);
 assert.doesNotMatch(layout,/MaintenanceAccountNotice|if\(GUEST_MAINTENANCE\)/);
 assert.match(search,/onSignIn=\{\(\)=>openAuth\("signin"\)\}/);
 assert.match(search,/onSignUp=\{\(\)=>openAuth\("signup"\)\}/);
});

test("middle card uses the original live visualizer and speech handlers",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const mid=read("app/search/HudHudHomeVisualizer.tsx");
 assert.match(home,/<HudHudHomeVisualizer listening=\{listening\}/);
 assert.match(mid,/import HudHudVoiceRibbon/);
 assert.match(mid,/onPointerUp=\{onUp\}/);
 assert.match(mid,/onTalk\?\.\(\)/);
 assert.match(mid,/saveVisualizer\(next\)/);
 assert.doesNotMatch(mid,/Ready to respond|Speak or type to begin/);
});

test("solar preset includes both warm yellow and red and broadcasts to existing visualizers",()=>{
 const palette=read("app/components/hudhud-visualizer-preference.ts");
 assert.match(palette,/name:"Solar",colors:\["#ffe375"/);
 assert.match(palette,/#d92046/);
 assert.match(palette,/VISUALIZER_CHANGE/);
});

test("moving a card keeps the photo visible and does not auto-scroll the page",()=>{
 const cards=read("app/search/HudHudHomeThreeCards.tsx");
 const styles=read("app/search/hudhud-home-three-cards.css");
 assert.doesNotMatch(cards,/hhThreeDragButton|Drag to reorder|⠿/);
 assert.match(cards,/Move "\+kind\+" card up/);
 assert.match(cards,/Move "\+kind\+" card down/);
 assert.match(cards,/node\.animate\(\[/);
 assert.doesNotMatch(cards,/window\.scrollBy\(/);
 assert.match(cards,/fill:"none"/);
 assert.match(styles,/\[data-reordering="true"\]/);
});

test("third card uses black surfaces and white accessible conversation text",()=>{
 const css=read("app/search/hudhud-home-three-cards.css");
 assert.match(css,/background:#030405!important;color:#fff!important/);
 assert.match(css,/\.hhThirdBubble p\{color:#fff!important/);
 assert.match(css,/\.hhThirdComposer input\{color:#fff!important/);
});

test("all six card orders keep speech compact, media visible and details independent",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-home-three-cards.css");
 assert.match(home,/data-three-order=\\{triple\\?threeCards\\.order\\.join\\("-"\\)/);
 assert.match(home,/data-three-details-collapsed=/);
 assert.match(home,/data-three-details-expanded=/);
 assert.match(css,/--three-speech-track:142px/);
 assert.match(css,/transition:none!important/);
 assert.match(css,/\\.shcStableRoot\\{\\s*visibility:visible!important;\\s*opacity:1!important/);
 const permutations=[
  ["media","speech","details"],["media","details","speech"],
  ["speech","media","details"],["speech","details","media"],
  ["details","media","speech"],["details","speech","media"]
 ];
 for(const order of permutations){
  const selector='[data-three-order="'+order.join("-")+'"]';
  const declaration='grid-template-rows:'+order.map(kind=>'var(--three-'+kind+'-track)').join(" ")+'!important';
  assert.ok(css.includes(selector+"{"+declaration+"}"),"wrong rows: "+order.join(","));
  assert.equal(order.filter(kind=>kind==="media").length,1);
  assert.equal(order.filter(kind=>kind==="speech").length,1);
 }
});
