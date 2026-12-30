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

test("moving a card uses two arrow buttons, a lifted FLIP animation, and bounded scrolling",()=>{
 const cards=read("app/search/HudHudHomeThreeCards.tsx");
 const styles=read("app/search/hudhud-home-three-cards.css");
 assert.doesNotMatch(cards,/hhThreeDragButton|Drag to reorder|⠿/);
 assert.match(cards,/Move "\+kind\+" card up/);
 assert.match(cards,/Move "\+kind\+" card down/);
 assert.match(cards,/node\.animate\(\[/);
 assert.match(cards,/window\.scrollBy\(/);
 assert.match(styles,/\[data-reordering="true"\]/);
});

test("three Home panes follow day white and night black theme surfaces",()=>{
 const css=read("app/search/hudhud-home-three-cards.css");
 assert.match(css,/Day panes stay white; night panes stay black/);
 assert.match(css,/data-three-cards="true"\]>\.shcStableRoot/);
 assert.match(css,/data-night="true"\]>\.hhThirdCard/);
 assert.match(css,/background:#fff!important;color:#14211c!important/);
 assert.match(css,/background:#030405!important;color:#f4f7f5!important/);
 assert.match(css,/\.hhThirdComposer input\{color:#14211c!important/);
 assert.match(css,/\[data-night="true"\] \.hhThirdComposer input\{color:#fff!important/);
});
