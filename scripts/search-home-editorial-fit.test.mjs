import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("signed-in Home gets compact proportional search, hero and no empty screen filler",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const css=read("app/search/search-home-editorial-fit.css");
 assert.match(home,/smhPage dsPage dsHomeMode smhEditorialFit/);
 assert.match(home,/import "\.\/search-home-editorial-fit\.css"/);
 assert.match(css,/\.smhPage\.smhEditorialFit \.smhResponseSpace\{/);
 assert.match(css,/min-height:0!important/);
 assert.match(css,/\.smhPage\.smhEditorialFit \.shcStableRoot\{/);
 assert.match(css,/data-presenting="true"/);
 assert.match(css,/\.hldTextScroll p\{/);
 assert.match(css,/\.hldMedia\{/);
 assert.match(css,/backdrop-filter:blur/);
 assert.match(css,/@media\(max-width:650px\)/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});

test("source-backed Top Results reuses existing provider request, never fabricates iPhone ads",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const results=read("app/search/SearchHomeTopResults.tsx");
 const handoff=read("app/lib/member-search-handoff.ts");
 assert.match(home,/getPrefetchedMemberResults\(query\)\|\|prefetchMemberResults\(query\)/);
 assert.match(home,/<SearchHomeTopResults query=\{request\.query\} data=\{homeWebResults\}/);
 assert.match(results,/data\.results\.filter/);
 assert.match(results,/safeSource\(item\.url\)/);
 assert.match(results,/rel="noopener noreferrer"/);
 assert.match(results,/thumbnailUrl/);
 assert.match(results,/item\.title/);
 assert.doesNotMatch(results,/iPhone 16 Pro|48MP|A18 Pro|sample results|mock search/i);
 assert.match(handoff,/MAX_AGE=90_000/);
 assert.match(handoff,/\/api\/web-search\?q=/);
});

test("original voice story stays available and real membership links use original tiers",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const home=read("app/search/SearchMemberHome.tsx");
 assert.doesNotMatch(card,/if\(editorial\|\|!hasReply\|\|!line/);
 assert.match(card,/HudHud owns the presentation stage after an answer completes/);
 // Validate the actual eligibility expression rather than its operand order.
 const visibility=card.match(/const presentationVisible=([^;]+);/)?.[1];
 assert.ok(visibility,"presentation visibility must have an explicit guard");
 const gates=["conversationVisualActive","hasReply","showingMembership","quickPersonActive","pendingPhoto","rapidPhotoSubject","heldColorCue","quickReaction"];
 const evaluate=Function(...gates,"line","return ("+visibility+");");
 const baseline=gates.map(name=>name==="hasReply");
 assert.equal(evaluate(...baseline,{homeVisual:"photo"}),true);
 for(const gate of gates.filter(name=>name!=="quickReaction"||visibility.includes(name))){
  const values=baseline.map((value,i)=>gates[i]===gate?!value:value);
  assert.equal(evaluate(...values,{homeVisual:"photo"}),false,gate+" must independently block the presentation");
 }
 assert.equal(evaluate(...baseline,{homeVisual:"unavailable"}),false);
 assert.match(card,/<nav className="shcTierChooser"/);
 assert.doesNotMatch(card,/<nav className="shcEditorialOffers"/);
 assert.match(home,/onPause=\{toggleHomeStory\}/);
 assert.match(home,/playbackPaused=\{storyPaused\}/);
 assert.match(home,/SearchFeatureRails layout="editorial"/);
 assert.match(home,/Read full answer &amp; verified sources/);
});

test("specific topic images remain separate from the app shortcut navigation",()=>{
 const rail=read("app/search/SearchFeatureRails.tsx");
 const css=read("app/search/search-home-editorial-fit.css");
 assert.match(rail,/layout\?:"default"\|"editorial"/);
 assert.match(rail,/layout==="editorial"&&lastQuery\?searchedPhotos:buildHomeGalleryPhotos/);
 assert.match(rail,/editorial&&showShortcuts&&<nav className="dsEditorialDestinations"/);
 assert.match(rail,/photoQuickHudHudQuery\(photo\)/);
 assert.match(css,/\.dsEditorialDestinations\{/);
 assert.match(css,/scroll-snap-type:x proximity/);
});

test("signed-out landing shares signed-in Home geometry instead of the large results header",()=>{
 const page=read("app/search/page.tsx");
 const guest=read("app/search/SearchGuestLanding.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const styles=read("app/search/search-guest-member-parity.css");
 assert.match(page,/if\(account==="guest"&&!showAuth&&homeMode\)return <HomeIntroBoundary[\s\S]*?<SearchGuestLanding/);
 assert.match(page,/onSignIn=\{\(\)=>openAuth\("signin"\)\}/);
 assert.match(page,/onJoin=\{\(\)=>openAuth\("signup"\)\}/);
 assert.match(guest,/smhPage dsPage dsHomeMode smhEditorialFit smhGuestMemberParity/);
 assert.doesNotMatch(guest,/dsGuestEditorialFit/,"Guest must not inherit old oversized editorial rules");
 for(const element of ["smhHeader","smhHeaderLeft","smhLogo","smhWelcome","smhHeardRow","smhSearchForm","smhAvatar","smhResponseSpace","smhExplore"]){
  assert.ok(guest.includes(element),element+" missing from guest Home");
  assert.ok(member.includes(element),element+" missing from member Home");
 }
 assert.match(guest,/<SearchGuestHudHudHome/);
 assert.match(guest,/<SearchFeatureRails layout="editorial"/);
 assert.match(styles,/\.smhGuestMemberParity \.smhExplore \.dsImageExploreRail\{/);
 assert.match(styles,/overflow-x:auto;overflow-y:hidden/);
 assert.match(styles,/\.smhExplore \.dsGalleryCard\{/);
 assert.match(styles,/max-height:112px!important/);
 assert.match(styles,/scroll-snap-align:start/);
 assert.doesNotMatch(guest,/dsCategoryBar|dsHomeBrand|dsSearchSubmit/);
});

test("guest HudHud avatar sits on RIGHT; member avatar travels RIGHT to LEFT after sign-in",()=>{
 const guest=read("app/search/SearchGuestLanding.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const guestCss=read("app/search/search-guest-member-parity.css");
 const memberCss=read("app/search/search-member-home.css");
 assert.match(guest,/className="smhAvatar smhGuestAvatar"/);
 assert.match(guest,/onClick=\{onOpenHudHud\}/);
 assert.match(read("app/search/page.tsx"),/onOpenHudHud=\{\(\)=>void openHudHud\(\)\}/);
 assert.match(guest,/className="smhGuestSearchGlyph"/);
 assert.match(guestCss,/\.smhSearchForm \.smhGuestAvatar\{[\s\S]*?left:auto!important;right:7px/);
 assert.match(member,/className="smhAvatar"/);
 assert.match(memberCss,/@keyframes smhAvatarTravel\{0%\{left:calc\(100% - 49px\)/);
 assert.match(memberCss,/100%\{left:9px/);
 assert.match(memberCss,/prefers-reduced-motion:reduce/);
});

test("shared guest microphone remains synchronous with a real user gesture",()=>{
 const guest=read("app/search/SearchGuestLanding.tsx");
 const presenter=read("app/search/SearchGuestHudHudHome.tsx");
 assert.match(guest,/onClick=\{\(\)=>micToggle\.current\?\.\(\)\}/);
 assert.match(guest,/registerMicToggle=\{registerMicToggle\}/);
 assert.match(presenter,/registerMicToggle\?\.\(dictation\.active\?dictation\.toggle:dictation\.ensureListening\)/);
 assert.match(presenter,/onMicStateChange\?\.\(dictation\.active,dictation\.status,dictation\.permissionResolved\)/);
 assert.match(guest,/registerMicDecline=\{registerMicDecline\}/);
 assert.match(guest,/Not now, continue without microphone/);
 assert.doesNotMatch(guest,/micToggleRequest/);
});

test("guest landing uses the real docked glass Command Center, not a membership overlay",()=>{
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-guest-member-parity.css");
 assert.match(guest,/forceCommandCenter[\s\S]*?editorial onPause=\{toggle\}/);
 assert.match(card,/Boolean\(errorMessage\.trim\(\)\)\|\|forceCommandCenter/);
 assert.match(css,/\.shcStableRoot>\.shcStack \.shcVoiceEntrance\{/);
 assert.match(css,/top:calc\(100% \+ 10px\);bottom:auto/);
 assert.match(css,/overflow-y:auto;overscroll-behavior:contain/);
 assert.match(css,/margin-bottom:calc\(clamp\(115px,16dvh,158px\) \+ 16px\)/);
});

test("guest Home has one Search pill high at the top and a larger idle photo, never classic duplicate tabs",()=>{
 const page=read("app/search/page.tsx");
 const guest=read("app/search/SearchGuestLanding.tsx");
 const css=read("app/search/search-guest-member-parity.css");
 assert.match(page,/const homeMode=!\(fullResultsOpen&&Boolean\(submitted\.trim\(\)\)\)/);
 assert.match(page,/if\(account==="guest"&&!showAuth&&homeMode\)return <HomeIntroBoundary[\s\S]*?<SearchGuestLanding/);
 assert.equal((guest.match(/<form /g)||[]).length,1,"only one guest search form");
 assert.doesNotMatch(guest,/dsHeaderRow|dsCategoryBar|dsHomeBrand|dsSearchSubmit/);
 assert.match(css,/\.smhGuestIdentity\{\s*height:0;min-height:0/);
 assert.match(css,/\.smhGuestResponseSpace\{\s*padding-top:0/);
 assert.match(css,/\.dsGuestHudHome>\.shcStableRoot\[data-presenting="false"\]\{\s*height:clamp\(375px,44dvh,470px\)/);
 assert.match(css,/\.dsGuestHudHome>\.shcStableRoot\[data-presenting="false"\] \.shcPhotoEntrance\{/);
 assert.match(css,/width:96%;height:83%;top:0;right:0/);
 assert.match(guest,/className="smhAvatar smhGuestAvatar"/);
});

test("signed-in source Key Passages has readable light paper and keeps narrated highlights",()=>{
 const css=read("app/search/search-home-editorial-fit.css");
 const source=read("app/search/SearchMemberHome.tsx");
 assert.match(source,/smhSourceDisclosure/);
 const scrollRule=css.match(/\.smhPage\.smhEditorialFit \.smhSourceDisclosure \.hudStoryArticleScroll\{[^}]*\}/)?.[0]||"";
 assert.match(scrollRule,/background:#f5f8fa/);
 assert.match(scrollRule,/color:#202f3d!important/);
 assert.match(scrollRule,/max-height:62dvh/);
 assert.match(css,/\.smhPage\.smhEditorialFit \.smhSourceDisclosure \.hudFocusContent \.hudStoryArticleSentence\.hudStoryArticleSpoken\{/);
 assert.match(css,/background:#e2f2eb/);
 assert.match(css,/\.smhPage\.smhEditorialFit \.smhSourceDisclosure \.hudStoryArticleHint\{/);
 assert.match(css,/@media\(forced-colors:active\)/);
 const luminance=hex=>{
  const nums=hex.match(/[\da-f]{2}/gi).map(value=>parseInt(value,16)/255);
  const parts=nums.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*parts[0]+.7152*parts[1]+.0722*parts[2];
 };
 const foreground=luminance("202f3d"),background=luminance("f5f8fa");
 assert.ok((background+.05)/(foreground+.05)>=7,"body copy must meet WCAG AAA contrast");
});
