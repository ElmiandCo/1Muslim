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

test("third card uses black surfaces and white accessible conversation text",()=>{
 const css=read("app/search/hudhud-home-three-cards.css");
 assert.match(css,/background:#030405!important;color:#fff!important/);
 assert.match(css,/\.hhThirdBubble p\{color:#fff!important/);
 assert.match(css,/\.hhThirdComposer input\{color:#fff!important/);
});

test("Dec 30: visualizer is a plain day or night canvas until swipe reveals smooth colored waves",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const visualizer=read("app/search/HudHudHomeVisualizer.tsx");
 const css=read("app/search/hudhud-home-three-cards.css");
 assert.match(home,/answer=\{latestAnswer\} night=\{night\}/);
 assert.match(visualizer,/data-revealed=\{revealed\?"true":"false"\}/);
 assert.match(visualizer,/setPreset\(next\);setRevealed\(true\)/);
 assert.match(visualizer,/setRevealed\(false\);onTalk\?\.\(\)/);
 assert.match(visualizer,/Swipe or tap to speak/);
 assert.match(css,/data-revealed="false"/);
 assert.match(css,/data-revealed="true"/);
 assert.match(css,/@keyframes hhMiddleWaveFlow/);
});
test("Dec 30: conversation controls are simplified and arrows follow reordered media",()=>{
 const cards=read("app/search/HudHudHomeThreeCards.tsx");
 const css=read("app/search/hudhud-home-three-cards.css");
 assert.match(cards,/className="hhThirdCollapse"/);
 assert.match(cards,/<ThreeCardReorderGrip kind="details" layout=\{layout\}\/>/);
 assert.doesNotMatch(cards,/Reset conversation card|Refresh latest question|Recent topics|>♩</);
 assert.doesNotMatch(cards,/<nav className="hhThirdCardHistory"/);
 assert.match(css,/grid-row:var\(--three-media-slot\)!important/);
 assert.match(css,/\.hhThreeGrip\{/);
 assert.match(css,/border:0!important/);
});
test("Dec 30: tapping orb toggles mic without pausing a playing presentation",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 assert.match(card,/aria-pressed=\{listening\}/);
 assert.match(card,/togglePanelMicrophone\(false\)/);
 assert.doesNotMatch(guest,/if\(welcomeActive\|\|speaking\|\|storyboard\?\.playing\)stop\(\)/);
 assert.doesNotMatch(member,/if\(speechActive\.current\)stopAudio\(\);/);
});
