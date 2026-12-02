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

test("guest Home root contains two separate classes so Safari can match the responsive styles",()=>{
 const root=page.match(/return <main ref=\{magneticRoot\} className=\{([\s\S]*?)\}>/);
 assert.ok(root,"guest Search Home's root class expression is present");
 assert.ok(root[1].includes('(homeMode&&!showAuth?" dsGuestEditorialFit ":"")'),"whitespace follows dsGuestEditorialFit");
 assert.ok(root[1].includes('(homeMode?"dsHomeMode dsIntro"'),"Home mode is a separate token");
 assert.doesNotMatch(root[1],/dsGuestEditorialFitdsHomeMode/);
 assert.match(guest,/\.dsPage\.dsHomeMode\.dsGuestEditorialFit \.dsGuestHomeSearch\{/);
 assert.match(guest,/\.dsPage\.dsHomeMode\.dsGuestEditorialFit \.dsGuestHomeSearch>svg\{/);
 assert.match(guest,/width:20px;height:20px;flex:0 0 20px;/);
 assert.match(page,/<svg width="20" height="20" viewBox="0 0 24 24"/);
 assert.match(page,/<svg width="23" height="23" viewBox="0 0 24 24"/);
 assert.match(guest,/\.dsPage\.dsHomeMode\.dsGuestEditorialFit \.dsGuestHomeSearch input\{/);
 assert.match(guest,/flex:1;min-width:0;max-width:100%;height:42px;/);
});

test("guest Home has ONE functional search input but no duplicate logo, nav, or HudHud button",()=>{
 assert.match(guest,/\.dsPage\.dsHomeMode\.dsGuestEditorialFit \.dsHomeUtilities\{/);
 assert.match(guest,/padding:calc\(4px \+ env\(safe-area-inset-top,0px\)\)/);
 assert.match(page,/className="dsUtilityButton dsGuestVoice"/);
 assert.match(page,/className="dsGuestJoin"/);
 assert.match(page,/className="dsGuestSignIn"/);
 assert.match(page,/guestLanding&&<form className="dsGuestHomeSearch" role="search"/);
 assert.match(page,/aria-label="Search 1Muslim with HudHud"/);
 assert.match(page,/aria-label="Ask HudHud or search 1Muslim"/);
 assert.match(page,/value=\{query\}/);
 assert.match(page,/onChange=\{event=>setQuery\(event\.target\.value\)\}/);
 assert.match(page,/setGuestQuestion\(old=>\(\{text,id:old\.id\+1\}\)\)/);
 assert.match(page,/sessionStorage\.setItem\(HOME_GALLERY_SEARCH_KEY,text\)/);
 assert.match(page,/type="submit" className="dsGuestHomeSend" disabled=\{!query\.trim\(\)\}/);
 assert.match(page,/aria-label="Clear guest search"/);
 assert.match(page,/!guestLanding&&<header className=/);
 assert.match(page,/!guestLanding&&!showAuth&&showSuggestions/);
 assert.match(page,/\{showAuth&&authMode!=="shahada"&&<SearchAuthFlow/);
 assert.match(page,/const homeMode=!fullResultsOpen/);
 assert.doesNotMatch(page,/dsGuestHudHudLaunch/);
 assert.doesNotMatch(guest,/dsGuestHudHudLaunch/);
 assert.match(guest,/\.dsGuestHomeSearch:focus-within/);
 assert.match(guest,/\.dsGuestHomeSend:disabled/);
 assert.match(guest,/@media\(max-width:650px\)/);
 assert.match(guest,/@media\(prefers-reduced-motion:reduce\)/);
 const search=page.slice(page.indexOf('{guestLanding&&<form className="dsGuestHomeSearch"'),page.indexOf('{!guestLanding&&<header'));
 assert.match(search,/event\.preventDefault\(\)/);
 assert.doesNotMatch(search,/setFullResultsOpen\(true\)/);
 assert.doesNotMatch(search,/router\.push\(/);
 assert.doesNotMatch(search,/\/api\/web-search/);
});

test("the repair does not target HudHud narration layers, pricing, audio or account logic",()=>{
 const isolatedGuestFix=guest.slice(guest.indexOf("/* Signed-out Home keeps its original account/sound utilities"));
 assert.ok(isolatedGuestFix.startsWith("/* Signed-out Home keeps its original account/sound utilities"));
 for(const s of [css.slice(css.indexOf("/* Search Home Explore rail isolation")),isolatedGuestFix]){
  assert.doesNotMatch(s,/\.hldDeck|\.hldMedia|\.hldText|\.shcStack|\.shcVoiceFloat|\.hudVoiceToggle/);
  assert.doesNotMatch(s,/position:fixed|width:100vw|height:100vh/i);
 }
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});


test("HudHud stage uses its EXISTING source-backed cards with a gentle 3-second image cadence",()=>{
 const visual=read("app/components/HudHudLayeredPresentation.tsx");
 const layeredCss=read("app/components/hudhud-layered-presentation.css");
 const cardCss=read("app/search/search-hudhud-cards.css");
 const existing=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(visual,/const relatedScenePhotos=useMemo\(\(\)=>\{/);
 assert.match(visual,/hudHudPhotoIsRelevant\(item\.title\|\|""/);
 assert.match(visual,/hudHudCarBrandMatches\(item\.title\|\|""/);
 assert.match(visual,/hudHudApprovedPlaceVisual\(item\.src,visualQuestion,line\.content\)/);
 assert.match(visual,/const photoCycleKey=presentationKey\+"\|"\+visualIndex/);
 assert.match(visual,/!speaking\|\|!storyboard\?\.playing\|\|playbackPaused\|\|browsing\|\|pinnedPhoto/);
 assert.match(visual,/relatedScenePhotos\.length<2/);
 assert.match(visual,/prefers-reduced-motion: reduce/);
 assert.match(visual,/candidate\.onload=\(\)=>/);
 assert.match(visual,/if\(active&&!document\.hidden\)/);
 assert.match(visual,/setPhotoCycle\(\{key:photoCycleKey,step:photoStep\+1\}\)/);
 assert.match(visual,/\},3000\);/);
 assert.match(visual,/setPreviousPicture\(null\),1120/);
 assert.match(layeredCss,/hldVerifiedPhotoDissolve 1050ms ease-in-out both/);
 assert.match(layeredCss,/prefers-reduced-motion:reduce/);
 assert.match(cardCss,/transition:opacity 1\.05s ease/);
 assert.match(cardCss,/animation:shcExplorePhotoFade 1\.05s ease-out both/);
 assert.match(existing,/useHudHudCardPositions\(dragStorageKey\)/);
 assert.match(existing,/className="shcTierChooser"/);
 assert.match(existing,/className="shcVoiceFloat"/);
 assert.match(existing,/className="shcStoryOverlay"/);
 assert.match(existing,/HudHudLayeredPresentation line=\{line\}/);
 assert.doesNotMatch(visual,/MediaRecorder|localStorage\.setItem\(.*transcript|new AudioContext/);
});
