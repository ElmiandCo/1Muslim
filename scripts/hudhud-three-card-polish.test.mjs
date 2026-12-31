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
 assert.match(mid,/saveVisualizer\(pending\)/);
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
 assert.match(cards,/scale\(\$\{lifted\?"1\.035":"1"\}\)/);
 assert.match(cards,/layout\.reorder\(kind,layout\.order\.indexOf\(target\)\)/);
 assert.match(cards,/prefers-reduced-motion: reduce/);
 assert.match(styles,/\[data-reordering="true"\]/);
});

test("arrow and drag reorder share the same lifted FLIP glide",()=>{
 const cards=read("app/search/HudHudHomeThreeCards.tsx");
 assert.match(cards,/const move=useCallback\(\(kind:Card,delta:number\)=>reorder/);
 assert.match(cards,/layout\.reorder\(kind,layout\.order\.indexOf\(target\)\)/);
 assert.match(cards,/boxShadow:lifted\?"0 18px 40px rgba\(8,24,20,.22\)"/);
 assert.match(cards,/if\(reduced\|\|Math\.abs\(dx\)<1&&Math\.abs\(dy\)<1\)continue/);
 assert.match(cards,/duration:560/);
 assert.match(cards,/layout\.move\(kind,-1\)/);
 assert.match(cards,/layout\.move\(kind,1\)/);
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
 assert.match(css,/Scroll sizing writes pixel tracks directly/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(css,/data-three-focus="media"/);
});

test("Home pinch axis, scroll sizing and card stacking stay continuous and contained",async()=>{
 const gestures=await import("../app/lib/hudhud-home-card-gestures.mjs");
 const cards=read("app/search/HudHudHomeThreeCards.tsx");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-home-three-cards.css");
 assert.equal(gestures.pinchAxis(4,40),"vertical");
 assert.equal(gestures.pinchAxis(48,6),"horizontal");
 assert.equal(gestures.pinchAxis(2,2),null);
 const low=gestures.scrollCardHeight("media",0.2);
 const mid=gestures.scrollCardHeight("media",0.45);
 const high=gestures.scrollCardHeight("media",0.7);
 assert.ok(low<mid&&mid<high);
 assert.ok(high-low<220);
 assert.equal(gestures.scrollCardHeight("media",1,320),320);
 assert.equal(gestures.resizedCardHeight("speech",150,40,90),150);
 assert.match(cards,/useThreeCardGestures/);
 assert.match(cards,/pinchAxis\(dx,dy\)/);
 assert.match(cards,/hudhud:reset-media-framing/);
 const media=read("app/search/hudhud-media-gestures.ts");
 assert.match(media,/pinchAxis\(second\.x-first\.x,second\.y-first\.y\)/);
 assert.match(media,/dataset\.threeCards==="true"/);
 assert.match(media,/hudhud:reset-media-framing/);
 assert.doesNotMatch(home,/setMediaExpanded\(previous=>!previous\)/);
 assert.doesNotMatch(cards,/setDetailExpanded\(state=>!state\)/);
 assert.match(css,/data-nano-transparent="true"\] >/);
 assert.match(css,/hhAmbientVeil/);
 assert.match(css,/isolation:isolate/);
 assert.match(css,/grid-row:var\(--three-speech-slot\)!important/);
 assert.match(css,/overflow:hidden/);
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

test("desktop two-pane grid and overlay rules cannot collapse the three-card Home composer",()=>{
 const css=read("app/search/hudhud-desktop-workspace.css");
 const layer=css.slice(css.indexOf("@layer homePanes"));
 const selectors=[...layer.matchAll(/\.hhPanes\[data-desktop-layout(?:=side|=stack)?\]([^{]*)\{/g)];
 assert.ok(selectors.length>=11,"retain side, stack, media and voice placement rules");
 for(const [,rest] of selectors)assert.ok(rest.includes(':not([data-three-cards="true"])'),rest);
 assert.match(layer,/grid-template-columns:calc\(var\(--split\)/);
 assert.match(layer,/grid-template-columns:repeat\(100,minmax\(0,1fr\)\)/);
 const three=read("app/search/hudhud-home-three-cards.css");
 assert.match(three,/grid-template-rows:var\(--three-card-rows\)!important/);
 assert.match(three,/grid-row:var\(--three-details-slot\)!important/);
});

test("three-card scroll and pinch effects cannot resize the reused two-pane Shop root",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const cards=read("app/search/HudHudHomeThreeCards.tsx");
 assert.match(stack,/useThreeHomeCards\(dragStorageKey,triple\)/);
 assert.match(stack,/useThreeCardGestures\(dragStorageKey,triple,threeCards\)/);
 assert.match(cards,/pane\.dataset\.threeCards!=="true"/);
 assert.match(cards,/root\.style\.removeProperty\("--three-"\+kind\+"-track"\)/);
 assert.match(cards,/root\.style\.height===ownedHeight\)root\.style\.height=previousHeight/);
 const shop=read("scripts/hudhud-shop-showcase.smoke.mjs");
 assert.match(shop,/const \{input,button\}=await activeComposer\(\)/);
 assert.match(shop,/restoredComposer\.threeCard,initialComposer\.threeCard/);
});
