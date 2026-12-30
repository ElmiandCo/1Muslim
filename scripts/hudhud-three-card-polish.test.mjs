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
 assert.doesNotMatch(cards,/⠿/);
 assert.match(cards,/Move "\+kind\+" card up/);
 assert.match(cards,/Move "\+kind\+" card down/);
 assert.match(cards,/node\.animate\(\[/);
 assert.match(cards,/window\.scrollBy\(/);
 assert.match(cards,/layout\.reorder\(kind,layout\.order\.indexOf\(target\)\)/);
 assert.match(styles,/\[data-reordering="true"\]/);
});

test("drag reorder keeps the image card and its photo in the media slot",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-home-three-cards.css");
 const cards=read("app/search/HudHudHomeThreeCards.tsx");
 assert.match(home,/data-three-order=\{triple\?threeCards\.order\.join\("-"\)/);
 assert.match(css,/grid-row:var\(--three-media-slot\)!important/);
 assert.match(css,/\.shcStableRoot\{visibility:visible!important;opacity:1!important\}/);
 assert.match(css,/data-three-order="details-speech-media"/);
 assert.match(cards,/fill:"none"/);
 assert.match(cards,/onPointerUp=\{drop\}/);
});

test("conversation card drops undo and redo, keeps recents, and sends an attached photo",()=>{
 const cards=read("app/search/HudHudHomeThreeCards.tsx");
 const route=read("app/api/hudhud/photo-ask/route.ts");
 assert.doesNotMatch(cards,/Reset conversation card|Refresh latest question|Speak your question|>♩</);
 assert.match(cards,/aria-label="Recent topics"/);
 assert.match(cards,/aria-label="Add a photo"/);
 assert.match(cards,/one-files-private/);
 assert.match(cards,/\/api\/hudhud\/photo-ask/);
 assert.match(route,/one-files-private/);
 assert.match(route,/input_image/);
});

test("member name shows the live microphone dot and scroll focus resizes cards",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const name=read("app/search/SearchDraggableDisplayName.tsx");
 const css=read("app/search/hudhud-home-three-cards.css");
 assert.match(home,/micState=\{listening\?"live"/);
 assert.match(name,/styles\.micDot/);
 assert.match(css,/data-three-focus="speech"\]\{--three-speech-track:168px\}/);
 assert.match(css,/prefers-reduced-motion:reduce/);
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
