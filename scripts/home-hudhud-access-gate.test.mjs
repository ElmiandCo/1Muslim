import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const gate=read("app/search/HomeHudHudAccessGate.tsx");
const css=read("app/search/home-hudhud-access-gate.css");
const home=read("app/search/page.tsx");

test("Search Home reuses the Home-style compact HudHud welcome decision before questions",()=>{
 assert.match(home,/import HomeHudHudAccessGate/);
 assert.match(home,/accessChoice==="show"/);
 assert.match(home,/<HomeHudHudAccessGate onYes=/);
 assert.ok(home.indexOf('accessChoice==="show"')<home.indexOf('if(account==="member"&&!showAuth&&!fullResultsOpen'));
 assert.match(gate,/className="hgePhotoCard"/);
 assert.match(gate,/className="hgeQuranCard"/);
 assert.match(gate,/className="hgeDecision"/);
 assert.match(gate,/id="hgeQuestion"/);
 assert.match(gate,/Welcome to 1Muslim\.Live/);
 assert.match(gate,/HUDHUD SAYS/);
 assert.match(gate,/1Muslim<small>\.Live<\/small>/);
 assert.ok(gate.indexOf('className="hgeDecision"')<gate.indexOf('className="hgeDeck"'),
  "Show paid and free options before decorative art on a phone");
 assert.match(css,/\.hgeDecision\{[\s\S]*?border-radius:22px/);
 assert.match(css,/\.hgeDecisions\{[\s\S]*?grid-template-columns:1fr 1fr/);
 assert.match(gate,/allowNativeFallback:false/);
 assert.match(read("app/lib/hudhud-ai-voice-player.ts"),/if\(options\?\.allowNativeFallback!==true\)return Promise\.resolve\(false\)/);
 assert.match(css,/\.hgePhotoCard/);
 assert.match(css,/\.hgeQuranCard/);
 assert.match(css,/@media\(max-width:560px\)/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});

test("unpaid visitors can explore membership or enter free Search without any charge",()=>{
 assert.match(gate,/Explore membership/);
 assert.match(gate,/Continue to Search/);
 assert.match(gate,/className="hgeFreePill">Free/);
 assert.match(gate,/onClick=\{\(\)=>choose\(true\)\}/);
 assert.match(gate,/onClick=\{\(\)=>choose\(false\)\}/);
 assert.match(home,/if\(pay\)\{router\.push\("\/membership\?plan=security"\);return\}/);
 assert.match(home,/setAccessChoice\("done"\)/);
 assert.match(home,/sessionStorage\.setItem\(accessChoiceKey,"answered"\)/);
 assert.match(home,/sessionStorage\.getItem\(key\)==="answered"/);
 assert.match(gate,/Continue to Search and your available free HudHud responses/);
 assert.doesNotMatch(gate,/onClick=\{\(\)=>.*(?:fetch\("\/api\/stripe\/checkout|checkout\.sessions\.create)/);
 assert.doesNotMatch(gate,/fetch\("\/api\/discover\/ask"/);
});

test("verified paid members bypass the gate, and status errors never lock the app",()=>{
 assert.match(home,/fetch\("\/api\/stripe\/status",\{cache:"no-store",signal:controller\.signal\}\)/);
 assert.match(home,/if\(status\.unlocked===true\|\|status\.securityAccess===true\)\{if\(active\)setAccessChoice\("done"\);return\}/);
 assert.match(home,/if\(!response\.ok\)\{if\(active\)setAccessChoice\("done"\);return\}/);
 assert.match(home,/catch\{if\(active\)setAccessChoice\("done"\);return\}/);
 assert.match(home,/identity="member:"\+user\.id\+":"\+\(user\.last_sign_in_at\|\|"session"\)/);
 assert.match(home,/params\.get\("q"\)\?\.trim\(\)\|\|params\.get\("auth"\)/);
 assert.match(home,/accessChoice==="checking"/);
 assert.doesNotMatch(home,/window\.location\.reload\(\)/);
});

test("direct HudHud entry asks the same question before microphone / narration can mount",()=>{
 const direct=read("app/hudhud/page.tsx");
 assert.match(direct,/function HudHudPageInner\(\)\{/);
 assert.match(direct,/export default function HudHudPage\(\)\{/);
 assert.match(direct,/if\(choice==="show"\)return <HomeHudHudAccessGate/);
 assert.match(direct,/return <HudHudPageInner\/>/);
 assert.match(direct,/if\(choice==="checking"\)return <main className="hgeChecking"/);
 assert.match(direct,/sessionStorage\.getItem\(key\)==="answered"/);
 assert.match(direct,/if\(pay\)\{router\.push\("\/membership\?plan=security"\);return\}/);
 assert.match(direct,/data\.unlocked===true\|\|data\.securityAccess===true/);
});


test("Home access stays readable while HudHud keeps the image slot above pricing and compact talk box",()=>{
 const fixed=read("app/search/search-fixed-home-media.css");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(fixed,/Photo-first invariant for ALL Search Home replies/);
 assert.match(fixed,/data-card-drag-enabled="false"\]\[data-command-passage="true"\]\[data-presenting="true"\]:has\(\.hldDeck\[data-media="none"\]\)/);
 assert.match(fixed,/grid-template-rows:minmax\(190px,1fr\) 64px 148px!important/);
 assert.match(fixed,/height:clamp\(465px,70svh,665px\)!important/);
 assert.match(fixed,/\.shcStack>\.shcPhotoEntrance/);
 assert.match(fixed,/\.shcCommandCopy p/);
 assert.match(fixed,/color:#1b302e!important/);
 assert.match(stack,/data-command-passage=\{hasReply&&commandCenter\?"true":"false"\}/);
 assert.match(stack,/data-card-drag-enabled=\{allowCardDrag\?"true":"false"\}/);
 assert.match(fixed,/\.shcPhotoEntrance,\.shcTierChooser,\.shcVoiceEntrance\)\{\s*opacity:1!important;visibility:visible!important/);
 assert.match(fixed,/\.shcEditorialOffers\{\s*display:none!important/);
});

test("premium choices remain accessible, animated and intentionally non-transactional",()=>{
 assert.match(gate,/data-busy=\{selectedAction!==null\?"true":"false"\}/);
 assert.match(gate,/data-selected=\{selectedAction==="membership"/);
 assert.match(gate,/data-selected=\{selectedAction==="free"/);
 assert.match(gate,/aria-busy=\{selectedAction==="free"\}/);
 assert.match(gate,/disabled=\{selectedAction!==null\}/);
 assert.match(gate,/if\(choiceLock\.current\)return;/);
 assert.match(gate,/window\.setTimeout\(\(\)=>\{[\s\S]*?if\(pay\)onYes\(\);else onNo\(\);[\s\S]*?\},220\)/);
 assert.match(gate,/window\.clearTimeout\(choiceTimer\.current\)/);
 assert.match(css,/\.hgeDecisions>\.hgeChoiceButton\{/);
 assert.match(css,/\.hgeChoiceIcon/);
 assert.match(css,/\.hgeChoiceText/);
 assert.match(css,/\.hgeChoiceArrow/);
 assert.match(css,/\.hgeFreePill/);
 assert.match(css,/\.hgeDecisions>\.hgeChoiceButton:active/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/@media\(forced-colors:active\)/);
 assert.match(css,/@media\(max-width:415px\)/);
 assert.doesNotMatch(gate,/fetch\(["']\/api\/stripe\/checkout/);
});
