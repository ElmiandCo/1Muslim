import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const page=read("app/search/page.tsx");
const member=read("app/search/SearchMemberHome.tsx");
const rail=read("app/search/SearchFeatureRails.tsx");
const css=read("app/search/search-feature-rails.css");
const guest=read("app/search/search-guest-editorial.css");

test("landing is still the original animated HudHud card Home, not classic results",()=>{
 assert.ok(page.includes("const homeMode=!fullResultsOpen"),"only explicit results open changes Home mode");
 assert.ok(page.includes('account==="member"&&!showAuth&&!fullResultsOpen'),'signed-in users keep SearchMemberHome');
 assert.ok(page.includes('<SearchGuestHudHudHome question={guestQuestion.text}'),"guest replies use animated presentation cards");
 assert.ok(page.includes('{homeMode&&<SearchFeatureRails layout="editorial"'),"Explore is Home-only");
 assert.ok(member.includes('<SearchHudHudCardStack'),"members keep the animated HudHud cards");
 assert.ok(member.includes('Read full answer &amp; verified sources'),"members can still open the detailed answer");
 assert.ok(page.includes('const commit=(value:string,historyAction:"replace"|"push"="replace")'),"full results remain an explicit transition");
 assert.ok(page.includes('setFullResultsOpen(true)'),"full Results is still reachable");
 assert.ok(page.includes('className="dsCategoryBar"'),"full Results retains its tabs");
 assert.ok(page.includes('{!guestLanding&&<header className='),"guest landing omits the entire old header");
 assert.ok(page.includes('const guestLanding=homeMode&&!showAuth&&account==="guest";'),"guest-only guard");
 assert.ok(page.includes('    </header>}'),"the results/auth header remains rendered outside guest landing");
});

test("Explore photo cards stay in a capped horizontal scroll rail even when shells change",()=>{
 assert.ok(css.includes(".dsExploreFeatureSection .dsImageExploreRail{"),"feature rail has its own layout");
 assert.match(css,/flex-flow:row nowrap;/);
 assert.match(css,/overflow-x:auto;/);
 assert.match(css,/overflow-y:hidden;/);
 assert.match(css,/scroll-snap-type:x mandatory;/);
 assert.match(css,/\.dsExploreFeatureSection \.dsImageExploreRail>\.dsGalleryCard\{/);
 assert.match(css,/flex:0 0 clamp\(112px,30vw,154px\);/);
 assert.match(css,/min-height:118px;/);
 assert.match(css,/max-height:118px;/);
 assert.match(css,/@media\(max-width:600px\)/);
 assert.match(css,/height:108px;min-height:108px;max-height:108px;/);
 assert.match(css,/\.dsExploreFeatureSection \.dsImageExploreRail>\.dsGalleryCard\{[\s\S]*?overflow:hidden;/);
});

test("photo image crops and titles stay inside their own cards, attribution stays usable",()=>{
 assert.match(css,/object-fit:cover;/);
 assert.match(css,/\.dsExploreFeatureSection \.dsImageExploreRail \.dsGalleryCaption\{/);
 assert.match(css,/inset:auto 9px 8px;/);
 assert.match(css,/\.dsExploreFeatureSection \.dsImageExploreRail>\.dsGalleryQuickCard>\.dsGallerySource\{/);
 assert.match(rail,/onClick=\{\(\)=>onPhotoQuery\(photoQuickHudHudQuery\(photo\)\)\}/);
 assert.match(rail,/aria-label=\{"View original photo source for "/);
 assert.match(rail,/<\/nav>/);
 assert.match(rail,/data-deepwatch-preview/);
 assert.match(rail,/<span className="dsGalleryCaption">/);
});

test("guest utility header stays intact without duplicate wordmark, search bar or category tabs",()=>{
 assert.match(guest,/\.dsPage\.dsHomeMode\.dsGuestEditorialFit \.dsHomeUtilities\{/);
 assert.match(guest,/padding:calc\(4px \+ env\(safe-area-inset-top,0px\)\)/);
 assert.match(page,/className="dsUtilityButton dsGuestVoice"/);
 assert.match(page,/className="dsGuestJoin"/);
 assert.match(page,/className="dsGuestSignIn"/);
 assert.match(page,/guestLanding&&<button type="button" className="dsUtilityButton dsGuestHudHudLaunch"/);
 assert.match(page,/aria-label="Ask HudHud using voice or text"/);
 assert.match(page,/onClick=\{\(\)=>void openHudHud\(\)\}/);
 assert.match(page,/\{!guestLanding&&<header className=/);
 assert.match(page,/!guestLanding&&!showAuth&&showSuggestions/);
 assert.match(page,/\{showAuth&&authMode!=="shahada"&&<SearchAuthFlow/);
 assert.match(page,/const homeMode=!fullResultsOpen/);
 assert.match(guest,/\.dsGuestHudHudLaunch:focus-visible/);
 assert.match(guest,/@media\(max-width:650px\)/);

});

test("the repair does not target HudHud narration layers, pricing, audio or account logic",()=>{
 const isolatedGuestFix=guest.slice(guest.indexOf("/* Signed-out Home uses the existing top utilities only"));
 assert.ok(isolatedGuestFix.startsWith("/* Signed-out Home uses the existing top utilities only"));
 for(const s of [css.slice(css.indexOf("/* Search Home Explore rail isolation")),isolatedGuestFix]){
  assert.doesNotMatch(s,/\.hldDeck|\.hldMedia|\.hldText|\.shcStack|\.shcVoiceFloat|\.hudVoiceToggle/);
  assert.doesNotMatch(s,/position:fixed|width:100vw|height:100vh/i);
 }
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
