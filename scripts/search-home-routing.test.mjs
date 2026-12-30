import "./hudhud-entry.test.mjs";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import "./hudhud-voice-and-flat-settings.test.mjs";
import "./hudhud-stream-first-voice.test.mjs";
import "./search-member-voice-ui.test.mjs";
import "./hudhud-personalization.test.mjs";
import "./home-hudhud-access-gate.test.mjs";
// Prevent named public titles and character-pair image retrieval regressions.
import "./hudhud-exact-photo-first.test.mjs";
import "./hudhud-deepwatch-clips.test.mjs";
import "./hudhud-cinema.test.mjs";
import "./hudhud-media-gestures.test.mjs";
import "./hudhud-media-scrub.test.mjs";
import {passwordWarning} from "../app/lib/auth-password-policy.ts";
import {hasShahada,SHAHADA_ARABIC,SHAHADA_ENGLISH} from "../app/lib/shahada-recognition.ts";
import {signAdminGate,validAdminGate} from "../lib/admin-security-gate.ts";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("signed-in and anonymous visitors enter the same Search Home immediately",()=>{
  const root=read("app/page.tsx");
  const proxy=read("utils/supabase/proxy.ts");
  assert.match(root,/import SearchHub from "\.\/search\/page"/);
  assert.match(root,/<SearchLayout><SearchHub \/><\/SearchLayout>/);
  assert.doesNotMatch(root,/redirect\(/);
  assert.match(proxy,/pathname === "\/"/);
  const layout=read("app/layout.tsx");
  assert.doesNotMatch(layout,/<ImmersiveVideoEntry|<HudHudDimensionDust/);
  for(const component of ["HudHudChatLauncher","SiteChromeTheme"]){
    assert.match(read("app/components/"+component+".tsx"),/route==="\/" \? "\/search" : route/);
  }
  assert.doesNotMatch(root,/GuestWelcomeHome|createClient|router\.replace|oneWhiteWelcomeLoading/);
  assert.match(proxy,/pathname === "\/search"/);
  assert.match(proxy,/if \(!guestAllowed\)/);
  assert.match(proxy,/loginUrl\.pathname = "\/auth"/);
});

test("one-second in-place Search Home reveal is quiet, repeat-safe and motion-safe",()=>{
  const page=read("app/search/page.tsx");
  const styles=read("app/search/search.css");
  const auth=read("app/auth/page.tsx");
  assert.match(page,/useState<"pending"\|"playing"\|"done">\("pending"\)/);
  assert.match(page,/sessionStorage\.getItem\(key\)==="seen"/);
  assert.match(page,/const hasQuery=Boolean\(params\.get\("q"\)\?\.trim\(\)\)/);
  assert.match(page,/\(prefers-reduced-motion: reduce\)/);
  assert.match(page,/window\.setTimeout\(\(\)=>setIntroStage\("done"\),1000\)/);
  assert.match(page,/dsIntro/);
  assert.match(auth,/sessionStorage\.removeItem\("1muslim:search-intro:v1"\)/);
  assert.match(styles,/\.dsPage\.dsHomeMode\.dsIntroPending/);
  assert.match(styles,/@keyframes dsIntroWordmark/);
  assert.match(styles,/@keyframes dsIntroLive/);
  assert.match(styles,/@keyframes dsIntroArrive/);
  assert.match(styles,/dsIntroWordmark 1000ms/);
  assert.match(styles,/dsIntroLive 1000ms/);
  assert.match(styles,/dsIntroArrive 1000ms/);
  assert.match(styles,/@media\(prefers-reduced-motion:reduce\)/);
  // No hard route changes, duplicate logo, fixed splash or layout replacement.
  assert.doesNotMatch(page.slice(page.indexOf("const [introStage"),page.indexOf("const [homeIdentity")),/setTimeout\(\(\)=>router\.(?:push|replace)/);
});

test("auth routes verified sign-ins to Search Home and preserves explicit deep links",()=>{
  const auth=read("app/auth/page.tsx");
  assert.match(auth,/const safeNext =/);
  assert.match(auth,/return "\/search";/);
  assert.match(auth,/return match \? `\/profile\?member=/);
  assert.match(auth,/window\.location\.assign\(safeNext\(\)\)/);
  assert.match(auth,/const destination = isShahadaSignup \? "\/onboarding\?method="/);
  const callback=read("app/auth/callback/route.ts");
  assert.match(callback,/searchParams\.get\("next"\) \?\? "\/search"/);
  assert.match(callback,/next = "\/search";/);
  assert.match(callback,/return NextResponse\.redirect\(/);
  assert.match(callback,/\$\{origin\}\$\{next === "\/search" \? "\/search\?arrival=1" : next\}/);
});

test("visitors can search without signing in, while private account controls are gated",()=>{
  const page=read("app/search/page.tsx");
  const webSearch=read("app/components/WebSearchPanel.tsx");
  const proxy=read("utils/supabase/proxy.ts");
  const css=read("app/search/search.css");
  assert.match(page,/const \[account,setAccount\]=useState<"checking"\|"guest"\|"member">\(GUEST_MAINTENANCE\?"guest":"checking"\)/);
  assert.match(page,/useEffect\(\(\)=>\{\s*if\(GUEST_MAINTENANCE\)return;\s*let active=true;\s*const db=createClient\(\);/);
  assert.match(page,/const openAuth=\(mode:SearchAuthMode\)=>\{\s*if\(GUEST_MAINTENANCE\)\{showMaintenanceAccountNotice\(\);return;\}/);
  assert.match(proxy,/if\(GUEST_MAINTENANCE\)\{[\s\S]*?path==="\/api\/auth"[\s\S]*?status:503[\s\S]*?const publicPath=path==="\/"\|\|path==="\/search"[\s\S]*?if\(publicPath\)return NextResponse\.next\(\{request\}\);[\s\S]*?return NextResponse\.redirect\(destination,307\);/);
  assert.match(page,/account==="guest"\?<div className="dsGuestAccount"/);
  assert.match(page,/account==="member"\?<>/);
  assert.match(page,/href="\/auth\?next=%2Fsearch&login=1"/);
  assert.match(page,/href="\/auth\?next=%2Fsearch&mode=signup"/);
  assert.match(page,/\/api\/discover\/search/);
  assert.match(page,/<WebSearchPanel query=\{submitted\}/);
  assert.match(webSearch,/\/api\/web-search\?q=/);
  assert.match(proxy,/pathname === "\/search"/);
  assert.match(css,/\.dsResultsNight \.dsGuestAccount/);
});

test("Search Home shell follows the retired maintenance flag and preserves private route guards",()=>{
  const layout=read("app/layout.tsx");
  const css=read("app/globals.css");
  const shell=read("app/components/AppShellLifecycle.tsx");
  const page=read("app/search/page.tsx");
  const flag=read("app/lib/guest-maintenance.ts");
  const maintenance=layout.match(/if\(GUEST_MAINTENANCE\)return ([^\n]+)/)?.[1];
  if(/export const GUEST_MAINTENANCE\s*=\s*false\s*;/.test(flag)){
    // The restored shell is intentional; the old emergency shell must not
    // remain a required rendering path after member access is restored.
    assert.equal(maintenance,undefined);
    const card=read("app/search/FridayOwnershipCelebration.tsx");
    assert.match(read("app/lib/guest-maintenance.ts"),/export const GUEST_MAINTENANCE = false;/);
    assert.doesNotMatch(layout,/if\(GUEST_MAINTENANCE\)return/);
    assert.doesNotMatch(page,/GuestMaintenanceHome|SearchHubNormal/);
    assert.match(page,/if\(account==="guest"&&!showAuth&&homeMode\)return <HomeIntroBoundary bypassIntro=\{GUEST_MAINTENANCE\}[\s\S]*?<SearchGuestLanding/);
    assert.match(card,/if\(GUEST_MAINTENANCE\)return <aside className="focRibbon"/);
    assert.match(card,/Dismiss HudHud service update/);
    assert.match(read("app/lib/guest-maintenance.ts"),/HudHud is going through significant upgrades and will resume full services shortly\./);
    assert.match(layout,/<HudHudMotionShell><GlobalNavigation\s*\/>\{children\}<\/HudHudMotionShell>/);
    assert.match(layout,/<PersistentMessengerCall\s*\/>/);
    assert.match(css,/html:not\(\[data-one-shell-ready="true"\]\) body::after\{opacity:1\}/);
    assert.match(shell,/root\.dataset\.oneShellReady="true"/);
    assert.match(shell,/frame=requestAnimationFrame\(\(\)=>\{frame=requestAnimationFrame\(reveal\)\}\)/);
    assert.match(layout,/return <html lang="en"><body><AppShellLifecycle\s*\/>\s*<Suspense fallback=\{null\}><AccountRecentCapture\/><\/Suspense><PulseHomeOverlay/);
    assert.match(page,/if\(account==="guest"&&!showAuth&&homeMode\)return <HomeIntroBoundary[\s\S]*?<SearchGuestLanding/);
    assert.match(page,/if\(account==="member"&&!showAuth&&!fullResultsOpen\)return <HomeIntroBoundary[\s\S]*?<SearchMemberHome/);
  }else{
    // Older coordinator baselines still contain the emergency shell. Keep
    // its existing isolation checks until that baseline is reconciled.
    assert.match(flag,/export const GUEST_MAINTENANCE\s*=\s*process\.env\.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE\s*!==\s*"off"/);
    assert.ok(maintenance,"maintenance layout must be explicit");
    assert.match(maintenance,/<html lang="en" data-one-shell-ready="true"><body><AppShellLifecycle\s*\/>/);
    const card=read("app/search/FridayOwnershipCelebration.tsx");
    assert.doesNotMatch(page,/GuestMaintenanceHome|SearchHubNormal/);
    assert.match(page,/if\(account==="guest"&&!showAuth&&homeMode\)return <HomeIntroBoundary bypassIntro=\{GUEST_MAINTENANCE\}[\s\S]*?<SearchGuestLanding/);
    assert.match(card,/if\(GUEST_MAINTENANCE\)return <aside className="focRibbon"/);
    assert.match(card,/Dismiss HudHud service update/);
    assert.match(flag,/HudHud is going through significant upgrades and will resume full services shortly\./);
    assert.match(maintenance,/<HudHudMotionShell>\{children\}<\/HudHudMotionShell>/);
    assert.match(maintenance,/<MaintenanceAccountNotice\s*\/>/);
    assert.doesNotMatch(maintenance,/<(?:SitePresenceHeartbeat|PersistentMessengerCall|GlobalNavigation|PersistentMuslimSync|AccountRecentCapture)\b/);
  }
  assert.match(css,/html:not\(\[data-one-shell-ready="true"\]\) body::after\{opacity:1\}/);
  assert.match(shell,/root\.dataset\.oneShellReady="true"/);
  assert.match(shell,/frame=requestAnimationFrame\(\(\)=>\{frame=requestAnimationFrame\(reveal\)\}\)/);
  assert.match(layout,/return <html lang="en"><body><AppShellLifecycle\s*\/>\s*<Suspense fallback=\{null\}><AccountRecentCapture\/><\/Suspense><PulseHomeOverlay/);
  // Exercise the exact normal-route allowlist expressions, not a duplicate
  // hardcoded allowlist. No Supabase connection or production requests.
  const proxy=read("utils/supabase/proxy.ts");
  const expressions=proxy.match(/const publicInformationPage\s*=([\s\S]*?);\s*const guestAllowed\s*=([\s\S]*?);/);
  assert.ok(expressions,"normal public/private route expressions must exist");
  const isGuestAllowed=new Function("pathname","process","const publicInformationPage = "+expressions[1]+"; return Boolean("+expressions[2]+");");
  for(const path of ["/","/search","/auth","/about","/privacy"])assert.equal(isGuestAllowed(path,{env:{}}),true,path);
  for(const path of ["/drive","/drive/cloud","/hudhud","/profile","/settings"])assert.equal(isGuestAllowed(path,{env:{}}),false,path);
  assert.match(proxy,/if \(!guestAllowed\)\s*\{[\s\S]*?supabase\.auth\.getUser\(\)[\s\S]*?if \(!user\)\s*\{[\s\S]*?loginUrl\.pathname = "\/auth";[\s\S]*?loginUrl\.searchParams\.set\("next", pathname \+ request\.nextUrl\.search\);[\s\S]*?return redirect;/);
});

test("personalized Search Profile keeps immersive search but relegates own posts to full profile",()=>{
 const profile=read("app/profile/page.tsx");
 const home=read("app/profile/ProfileSearchHome.tsx");
 const css=read("app/profile/profile-search-home.css");
 const search=read("app/search/page.tsx");
 const rail=read("app/search/search-feature-rails.css");
 assert.match(profile,/<ProfileSearchHome profile=\{profile\}/);
 assert.match(profile,/<ProfileSocialHub profile=\{profile\}/);
 assert.match(profile,/\(searchProfileExpanded\|\|editing\)/);
 assert.doesNotMatch(home,/ProfileCinematicPosts|profileSearchStoryRail|Your posts/);
 assert.match(home,/onClick=\{expanded\|\|editing\?onCollapse:onExpand\}/);
 assert.match(home,/runStage\("search",search\)/);
 assert.match(home,/<ProfileImmersiveStage request=\{stageRequest\}\/>/);
 assert.doesNotMatch(home,/router\.push\("\/search\?q="/);
 assert.match(home,/onSettings=|onSettings\}/);
 assert.match(profile,/<ProfileSocialHub profile=\{profile\}/);
 assert.match(home,/onSignOut\}/);
 assert.match(home,/SearchFeatureRails/);
 assert.match(home,/hide_1muslim_id/);
 assert.match(home,/prefers-reduced-motion: reduce/);
 assert.match(css,/profileCinematicGrid\{display:flex!important/);
 assert.match(css,/border-radius:50%!important/);
 assert.match(rail,/\.dsPage\.dsHomeMode \.dsContent\{width:100%;max-width:none\}/);
 assert.match(search,/setAuthReturn\]=useState\("\/search"\)/);
});
test("signed-in Search Home is the actual personalized experience, not the old Profile page",()=>{
 const page=read("app/search/page.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const styles=read("app/search/search-member-home.css");
 const stage=read("app/profile/ProfileImmersiveStage.tsx");
 const focus=read("app/hudhud/HudHudFocusStage.tsx");
 const auth=read("app/components/SearchAuthFlow.tsx");
 assert.match(page,/if\(account==="member"&&!showAuth&&!fullResultsOpen\)return <HomeIntroBoundary[\s\S]*?<SearchMemberHome/);
 assert.match(auth,/1muslim:member-home-arrival/);
 assert.match(member,/ProfileImmersiveStage request=\{request\}/);
 assert.match(member,/showEmpty=\{false\}/);
 assert.doesNotMatch(member,/getUserMedia\(/);
 assert.match(member,/if\(!micEnabledByTap.current\|\|recognition.current\|\|document.hidden/);
 assert.match(member,/const \[paused,setPaused\]=useState\(true\)/);
 assert.match(member,/SpeechRecognition/);
 assert.match(member,/normalizeSpokenHudHudQuestion/);
 assert.match(member,/createHudHudAiVoicePlayer/);
 assert.match(member,/micCooldown/);
 assert.doesNotMatch(member,/speechSynthesis\\.speak/);
 assert.match(member,/As-salamu alaykum/);
  assert.match(member,/nameOf\(member\)/);
 assert.match(member,/insert\("Search 1Muslim"/);
 assert.match(member,/insert\(" witg"/);
 assert.match(member,/insert\("1Muslim.Live"/);
 const movable=read("app/search/SearchDraggableDisplayName.tsx");
 assert.match(member,/<SearchDraggableDisplayName/);
 assert.match(movable,/className={styles.nameButton}/);
 assert.match(movable,/onEdit\(\)/);
 assert.match(member,/display_name:next/);
 assert.match(member,/href="\/create"/);
 assert.doesNotMatch(member,/ProfileCinematicPosts|Your posts/);
 assert.match(member,/onReply=\{onReply\}/);
 assert.match(member,/setPaused\(true\)/);
 assert.match(styles,/@keyframes smhAvatarTravel/);
 assert.match(styles,/smhResponseSpace/);
 assert.match(styles,/border:0!important/);
 assert.match(stage,/HudHudFocusStage/);
 assert.match(stage,/onReplyRef\.current\?\./);
 assert.match(focus,/hudNarratedReply/);
});
test("Shahada admission returns directly to prior work without forcing profile gender",()=>{
 const onboard=read("app/components/HudHudShahadaV2.tsx");
 const route=read("app/onboarding/page.tsx");
 assert.match(onboard,/shahada_verified_at/);
 assert.match(onboard,/if\(onComplete\)\{onComplete\(\);return\}/);
 assert.match(onboard,/1muslim:auth-return/);
 assert.match(route,/<HudHudShahadaV2\/>/);
 assert.doesNotMatch(route,/ShahadaOnboardingExperience/);
});

test("Home and Profile shortcuts open unified Search Home while directory stays separate",()=>{
  const nav=read("app/components/GlobalNavigation.tsx");
  assert.match(nav,/{id:"search",label:"Home",href:"\/search"}/);
  assert.match(nav,/{id:"profile",label:"Profile",href:"\/profile"}/);
  assert.match(nav,/item\.id==="profile"\?"\/search"/);
  assert.match(nav,/item\.id==="muslims"\?"\/profile\?section=muslimeen"/);
  assert.match(nav,/router\.push\("\/search"\)/);
});


test("Search Home places every Explore destination in one bottom-anchored swipable rail",()=>{
  const page=read("app/search/page.tsx");
  const css=read("app/search/search.css");
  const rail=read("app/search/SearchFeatureRails.tsx");
  const railCss=read("app/search/search-feature-rails.css");
  const profile=read("app/profile/page.tsx");
  assert.match(page,/const homeMode=!\(fullResultsOpen&&Boolean\(submitted\.trim\(\)\)\)/);
  assert.match(page,/<h1 className="dsHomeBrand" aria-hidden=\{!homeMode\}/);
  assert.match(page,/className="dsSearchForm" role="search"/);
  assert.match(page,/<SearchFeatureRails layout="editorial" query=\{guestQuestion\.text\} onPhotoQuery=/);
  assert.match(page,/dsHomeFeatureBreathingSpace/);
  assert.doesNotMatch(page,/Discover your Ummah|People to explore|dsExploreGrid|\/api\/discover\/creators/);
  assert.match(page,/\/api\/discover\/search/);
  assert.match(page,/className="dsCategoryBar"/);
  assert.match(css,/\.dsHomeMode \.dsCategoryBar\{display:none\}/);
  assert.match(page,/!homeMode&&!loading&&!error&&result/);
  assert.match(page,/!homeMode&&loading/);
  assert.match(css,/\.dsHomeMode \.dsSearchForm/);
  assert.match(rail,/const destinations: Destination\[\]/);
  assert.match(rail,/destinations\.map\(item=>/);
  assert.doesNotMatch(rail,/rows\.map|const rows:/);
  assert.match(rail,/href:"\/profile\?compass=1"/);
  assert.match(profile,/get\("compass"\)==="1"/);
  assert.match(railCss,/scroll-snap-type:x mandatory/);
  assert.match(railCss,/overflow-x:auto/);
  assert.match(railCss,/border:0/);
  assert.match(railCss,/\.dsHomeFeatureBreathingSpace\{/);
  assert.match(railCss,/\.dsPage\.dsHomeMode\{[\s\S]*display:flex;[\s\S]*flex-direction:column/);
  assert.match(railCss,/\.dsHomeMode \.dsContent\{[\s\S]*display:flex;[\s\S]*flex-direction:column/);
  assert.match(railCss,/\.dsHomeMode \.dsExploreFeatureSection\{[\s\S]*margin-top:auto/);
  assert.match(railCss,/\.dsHomeMode \.dsFeatureRail\{[\s\S]*flex-wrap:nowrap/);
  assert.match(railCss,/@media\(prefers-reduced-motion:reduce\)/);
});
test("HudHud docks before activation and keeps the existing conversation endpoint",()=>{
  const page=read("app/search/page.tsx");
  const css=read("app/search/search.css");
  assert.match(page,/setTimeout\(\(\)=>setHudhudDocked\(true\),1050\)/);
  assert.match(page,/disabled=\{!homeMode\|\|!hudhudDocked\}/);
  assert.match(page,/onClick=\{\(\)=>void openHudHud\(\)\}/);
  assert.match(page,/router\.push\("\/hudhud"/);
  const hudhud=read("app/hudhud/page.tsx");
  assert.match(hudhud,/\/api\/discover\/ask/);
  assert.match(css,/@keyframes dsHudDockIn/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
test("Home has floating accessible Settings, Profile and Sign out without the global dock",()=>{
  const page=read("app/search/page.tsx");
  const nav=read("app/components/GlobalNavigation.tsx");
  assert.match(page,/aria-label="Settings"[\s\S]{0,250}1muslim:open-settings/);
 const signedIn=read("app/search/SearchMemberHome.tsx");
 assert.match(signedIn,/aria-label="Settings"[\s\S]{0,250}1muslim:open-settings/);
 assert.doesNotMatch(signedIn,/href="\/settings"/);
  assert.match(page,/href="\/search" aria-label="Your personalized Search Home"/);
  assert.match(page,/aria-label="Sign out"/);
  assert.match(page,/const signOut=async\(\)=>/);
  assert.match(nav,/pathname\?\.startsWith\("\/search"\)/);
  assert.match(nav,/pathname\?\.startsWith\("\/onboarding"\)/);
});

test("30-second .live wordmark loop is seamless, interactive and reduced-motion safe",()=>{
  const css=read("app/search/search.css");
  const page=read("app/search/page.tsx");
  assert.match(css,/animation:dsLivePulse 30s ease-in-out infinite both/);
  assert.match(css,/@keyframes dsLivePulse\{\s*0%,100%\{/);
  assert.match(css,/\.dsHomeBrand:hover \.dsHomeBrandLive/);
  assert.match(css,/\.dsResultsBrand:hover \.dsHomeBrandLive/);
  assert.match(css,/\.dsResultsBrand:focus-visible \.dsHomeBrandLive/);
  assert.match(css,/\.dsHomeBrandLive\{animation:none!important;transition:none!important/);
  assert.match(page,/className="dsHomeBrandLive" aria-hidden="true">\.Live/);
});

test("magnetic interactions preserve page markup and navigation while staying motion-safe",()=>{
  const page=read("app/search/page.tsx");
  const hook=read("app/search/useSearchMagneticMotion.ts");
  const css=read("app/search/search-magnetic.css");
  assert.match(page,/import "\.\/search-magnetic\.css"/);
  assert.match(page,/useSearchMagneticMotion\(magneticRoot\)/);
  assert.match(page,/return <main ref=\{magneticRoot\}/);
  assert.match(hook,/REACH_PX = 68/);
  assert.match(hook,/requestAnimationFrame\(animateClosest\)/);
  assert.match(hook,/\(hover: hover\) and \(pointer: fine\)/);
  assert.match(hook,/\(prefers-reduced-motion: reduce\)/);
  assert.match(hook,/pointerdown/);
  assert.match(hook,/pointercancel/);
  assert.match(hook,/\.dsHomeMode \.dsCreatorRow/);
  assert.match(hook,/\.dsResultsMode \.dsTabs button/);
  assert.match(css,/transition:transform 500ms/);
  assert.match(css,/\.dsMagnetTap\.dsMagnetTap/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
  assert.doesNotMatch(hook,/preventDefault\(|router\.push\(|router\.replace\(/);
});

test("results header reuses the inward-animating 1Muslim.Live brand at the top left",()=>{
  const page=read("app/search/page.tsx");
  const css=read("app/search/search.css");
  const resultCss=read("app/search/search-results.css");
  assert.match(page,/!homeMode&&<Link href="\/search" className="dsResultsBrand"/);
  assert.match(page,/className="dsHomeBrandLive" aria-hidden="true">\.Live/);
  assert.match(css,/@keyframes dsLivePulse/);
  assert.match(css,/\.dsHomeBrandLive\{/);
  assert.match(resultCss,/\.dsResultsMode \.dsHomeUtilities \.dsResultsBrand/);
  assert.match(resultCss,/\.dsResultsNight \.dsHomeUtilities \.dsResultsBrand/);
  assert.match(resultCss,/@media\(max-width:370px\)/);
});

test("Search Home account entry morphs in place and preserves public search",()=>{
 const page=read("app/search/page.tsx");
 const flow=read("app/components/SearchAuthFlow.tsx");
 const styles=read("app/search/search.css");
 const flowCss=read("app/components/search-auth-flow.css");
 assert.match(page,/import SearchAuthFlow/);
 assert.match(page,/openAuth\("signin"\)/);
 assert.match(page,/openAuth\("signup"\)/);
 assert.match(page,/showAuth&&authMode!=="shahada"&&<SearchAuthFlow/);
 assert.match(page,/placeholder="Search 1Muslim with HudHud"/);
 assert.match(page,/<WebSearchPanel query=\{submitted\}/);
 assert.match(page,/account==="member"/);
 assert.match(styles,/\.dsPage\.dsInlineAuthOpen \.dsSearchForm/);
 assert.match(flowCss,/\.dsInlineAuthFields/);
 assert.doesNotMatch(flow,/position:fixed|backdrop-filter/);
});
test("HudHud owns a single white Shahada flow with audio, optional Help and secure saving",()=>{
 const page=read("app/search/page.tsx");
 const onboard=read("app/components/HudHudShahadaV2.tsx");
 const callback=read("app/auth/callback/route.ts");
 const auth=read("app/auth/page.tsx");
 const styles=read("app/components/hudhud-shahada-v2.css");
 assert.match(page,/<HudHudShahadaV2 embedded returnTo=/);
 assert.match(onboard,/getUserMedia/);
 assert.match(onboard,/MediaRecorder/);
 assert.match(onboard,/hasShahada/);
 assert.match(onboard,/shahada-safe-vault/);
 assert.match(onboard,/award_profile_badge/);
 assert.match(onboard,/shahada_verified_at/);
 assert.match(onboard,/onComplete\?/);
 assert.match(onboard,/self-attested-checkbox/);
 assert.match(onboard,/60-elapsed/);
 assert.match(styles,/background:#fff/);
 assert.match(callback,/!profile\?\.shahada_verified_at/);
 assert.match(auth,/search\.searchParams\.set\("auth",guided\?/);
 assert.doesNotMatch(auth,/<SeamlessEntry /);
});
test("Password policy blocks trivial passwords and user identity leakage",()=>{
 assert.match(passwordWarning("12345678","Sam Yusuf","sam@test.com"),/at least 12/);
 assert.match(passwordWarning("Password123!","Sam Yusuf","sam@test.com"),/predictable/);
 assert.match(passwordWarning("Violet!Road73_Yusuf","Sam Yusuf","sam@test.com"),/name or email/);
 assert.equal(passwordWarning("Violet!Road73_Mountain","Sam Yusuf","sam@test.com"),"");
 const flow=read("app/components/SearchAuthFlow.tsx");
 assert.match(flow,/pass!==confirm/);
 assert.match(flow,/idStatus==="taken"/);
 assert.match(flow,/callback\.searchParams\.set\("next","\/search\?auth=shahada"/);
});
test("1Muslim ID authentication does not reveal email and is distributed rate limited",()=>{
 const handler=read("app/api/auth/id-access/route.ts");
 const flow=read("app/components/SearchAuthFlow.tsx");
 const reset=read("app/auth/reset-password/page.tsx");
 assert.match(handler,/createHmac/);
 assert.match(handler,/claim_search_api_quota/);
 assert.match(handler,/auth\.signInWithPassword/);
 assert.match(handler,/auth\.admin\.getUserById/);
 assert.match(handler,/action==="recover"/);
 assert.doesNotMatch(handler,/return reply\(\{email:/);
 assert.match(flow,/action:"signin"/);
 assert.match(flow,/action:"recover"/);
 assert.match(reset,/auth\.updateUser\(\{password\}\)/);
});

test("Shahada recognizer requires both clauses and never accepts a partial phrase",()=>{
 assert.equal(hasShahada(SHAHADA_ARABIC),true);
 assert.equal(hasShahada(SHAHADA_ENGLISH),true);
 assert.equal(hasShahada("Ashhadu an la ilaha illallah wa ashhadu anna Muhammadan rasulullah"),true);
 assert.equal(hasShahada("I believe in Allah"),false);
 assert.equal(hasShahada("Muhammad is the Messenger of Allah"),false);
 assert.equal(hasShahada("I bear witness that there is no god except Allah"),false);
 assert.equal(hasShahada("Take your time. I'm listening. Just say your Shahada."),false);
});

test("HudHud maintains a 100-response individual limit with a reasoning tier",()=>{
 const api=read("app/api/discover/ask/route.ts");
 const page=read("app/hudhud/page.tsx");
 const styles=read("app/hudhud/hudhud.css");
 const sql=read("supabase/migrations/20261201073000_hudhud_100_responses_per_user.sql");
 assert.match(api,/HUDHUD_ACCESS_LIMITS\[accessTier\]/);
 assert.match(api,/reserve_hudhud_tier_turn/);
 assert.match(api,/HUDHUD_REASONING_MODEL/);
 assert.match(api,/HUDHUD_DAILY_AI_LIMIT/);
 // The signed lab experiment added in #2018 is the only allowed fast-model default.
 assert.match(api,/const labProfile = signedHudHudLabProfile\(req\);/);
 assert.match(api,/const selectedRoute = labProfile\s*\? hudHudModelAttempts\(labProfile, message, \{[^}]*fastModel: process\.env\.HUDHUD_LAB_FAST_MODEL \|\| "gpt-4o-mini",[^}]*\}\)\s*: null;/);
 assert.match(api,/const preferredModel=selectedRoute\?\.primary\|\|process\.env\.HUDHUD_REASONING_MODEL\|\|"gpt-4\.1";/);
 assert.doesNotMatch(api.replace('fastModel: process.env.HUDHUD_LAB_FAST_MODEL || "gpt-4o-mini",',""),/gpt-4o-mini/);
 assert.match(sql,/turns_used < 100/);
 assert.match(sql,/REVOKE ALL/);
 assert.doesNotMatch(page,/HudHudOrb/);
  assert.match(page,/requestMicrophonePermission/);
  assert.match(page,/getUserMedia\(\{audio:true\}\)/);
  assert.match(page,/AnimatedMuslimBrand/);
  const brand=read("app/components/AnimatedMuslimBrand.tsx");
  assert.match(brand,/setTimeout\(\(\)=>setCondensed\(true\),4000\)/);
  assert.match(brand,/prefers-reduced-motion/);
 const focus=read("app/hudhud/HudHudFocusStage.tsx");
 assert.match(page,/<HudHudFocusStage lines=\{lines\}/);
 assert.match(focus,/HudHudVerseCard/);
 assert.match(focus,/hudHistoryOverlay/);
 assert.match(focus,/hudFocusCard/);
 assert.doesNotMatch(page,/className="hudMessages"/);
 assert.match(focus,/20_000/);
 assert.match(focus,/hudFocusRestore/);
 assert.match(focus,/hudImageInfoBackdrop/);
 assert.match(page,/askRef\.current\(query\)/);
 assert.match(page,/hudExiting/);
 assert.doesNotMatch(page,/of 3 free replies remaining/);
 assert.match(styles,/\.hudMatchCard/);
});

test("admin password proof is short-lived, role gated and never stores Shahada recordings",()=>{
 const saved=process.env.HUDHUD_ADMIN_GATE_SECRET;
 process.env.HUDHUD_ADMIN_GATE_SECRET="test-only-admin-gate-secret-do-not-use-live";
 try{
  const token=signAdminGate("admin-user-1");
  assert.equal(validAdminGate(token,"admin-user-1"),true);
  assert.equal(validAdminGate(token,"other-user"),false);
  assert.equal(validAdminGate(token+"tampered","admin-user-1"),false);
  assert.equal(validAdminGate(signAdminGate("admin-user-1",-5),"admin-user-1"),false);
 }finally{if(saved===undefined)delete process.env.HUDHUD_ADMIN_GATE_SECRET;else process.env.HUDHUD_ADMIN_GATE_SECRET=saved}
 const page=read("app/admin/security/page.tsx");
 const route=read("app/api/admin/security-recheck/route.ts");
 assert.match(page,/user\.app_metadata/);
 assert.match(page,/validAdminGate/);
 assert.match(page,/AdminPasswordGate/);
 assert.match(route,/signInWithPassword/);
 assert.match(route,/claim_search_api_quota/);
 assert.doesNotMatch(route,/shahada-safe-vault/);
});

test("location cue never interrupts Shahada or blocks the white Search Home",()=>{
 const location=read("app/components/LocationOnboarding.tsx");
 assert.match(location,/shahada_verified_at/);
 assert.match(location,/role="region"/);
 assert.match(location,/pointer-events:none!important/);
 assert.match(location,/setTimeout\(\(\)=>/);
 assert.doesNotMatch(location,/role="dialog" aria-modal="true"/);
});

test("Shared route-aware mobile chrome stays white on Search Home and supports day/night",()=>{
 const component=read("app/components/SiteChromeTheme.tsx");
 const root=read("app/layout.tsx");
 const global=read("app/globals.css");
 const manifest=read("app/manifest.ts");
 const search=read("app/search/page.tsx");
 const deepwatch=read("app/deepwatch/useDeepWatchSolarTheme.ts");
 assert.match(root,/SiteChromeTheme/);
 assert.match(root,/themeColor:"#ffffff"/);
 assert.match(root,/viewportFit:"cover"/);
 assert.match(component,/const LIGHT="#ffffff",DARK="#090c0b"/);
 assert.match(component,/root\.dataset\.oneChrome=night\?"night":"day"/);
 assert.match(component,/meta\[name="theme-color"\]/);
 assert.match(component,/1muslim:appearance-updated/);
 assert.match(component,/1muslim:route-appearance/);
 assert.match(search,/night:!homeMode&&resultsNight/);
 assert.match(deepwatch,/night:appearance\.night/);
 assert.match(global,/html\[data-one-chrome="day"\]/);
 assert.match(global,/html\[data-one-chrome="night"\]/);
 assert.match(manifest,/"theme_color": "#ffffff"/);
});


test("HudHud speech is AI-generated with a hard microphone playback barrier",()=>{
 const member=read("app/search/SearchMemberHome.tsx");
 const hudhud=read("app/hudhud/page.tsx");
 const window=read("app/components/HudHudChatWindow.tsx");
 const player=read("app/lib/hudhud-ai-voice-player.ts");
 const route=read("app/api/hudhud/speech/route.ts");
 const guard=read("lib/server/search-api-quota.ts");
 assert.match(member,/stopRecognition\(\);stopAudio\(\)/);
 assert.match(member,/micCooldown/);
 assert.match(member,/player\.play\(words,/);
 assert.match(hudhud,/setSpeechPending\(true\)/);
 assert.match(hudhud,/audioCooldown/);
 assert.match(window,/voiceBusy\.current/);
 assert.match(player,/audio\.pause\(\)/);
 assert.match(player,/\/api\/hudhud\/speech/);
 assert.match(route,/OPENAI_API_KEY/);
 assert.match(route,/voice:"marin"/);
 assert.match(route,/claimSearchQuota\(req,"voice"\)/);
 assert.match(guard,/globalDaily:900/);
 assert.doesNotMatch(member,/speechSynthesis/);
 assert.doesNotMatch(hudhud,/speechSynthesis/);
 assert.doesNotMatch(window,/SpeechSynthesisUtterance/);
});


test("Search Home display name stays inside the upper safe band with bounded pointer and pinch gestures",()=>{
 const member=read("app/search/SearchMemberHome.tsx");
 const movable=read("app/search/SearchDraggableDisplayName.tsx");
 const css=read("app/search/SearchDraggableDisplayName.module.css");
 assert.match(member,/memberId=\{member\?\.id\|\|null\}/);
 assert.match(member,/visibleName=\{displayedName\}/);
 assert.match(member,/onEdit=\{\(\)=>\{stopRecognition\(\)/);
 assert.match(member,/<SearchDraggableDisplayName[\s\S]+?<form className=\{"/);
 assert.match(movable,/const MIN_SIZE=16/);
 assert.match(movable,/const MAX_SIZE=54/);
 assert.match(movable,/onPointerDown=\{start\} onPointerMove=\{move\} onPointerUp=\{end\}/);
 assert.match(movable,/onLostPointerCapture=\{end\}/);
 assert.match(movable,/setPointerCapture\(event\.pointerId\)/);
 assert.match(movable,/current\.size\*distance\(a,b\)\/current\.distance/);
 assert.match(movable,/event\.clientX-current\.origin\.x/);
 assert.match(movable,/const edgeX=Math\.min\(\.5/);
 assert.match(movable,/const edgeY=Math\.min\(\.5/);
 assert.match(movable,/1muslim:home-name-layout:/);
 assert.match(movable,/moved\.current\|\|loadedFor!==memberId/);
 assert.match(movable,/case "ArrowLeft"/);
 assert.match(css,/touch-action:none/);
 assert.match(css,/overflow:hidden/);
 assert.match(css,/width:calc\(100vw - 24px\)/);
 assert.match(css,/max-height:calc\(100% - 12px\)/);
});

test("member Home shows one Say anything menu and retains the live green pause button without mic overlays",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const css=read("app/search/search-member-home.css");
 const start=home.indexOf('<form className={"smhSearchForm"');
 assert.ok(start>=0,"responsive Search form must exist");
 const form=home.slice(start,home.indexOf('</form>',start));
 assert.doesNotMatch(form,/smhMic|toggleMic|<svg|SearchHudHudIdleHint/);
 assert.match(form,/className="smhSubmit"/);
 assert.match(home,/<HudHudHeardReview compactHomeMenu listening=\{listening\|\|bargeInActive\}/);
 assert.match(home,/onToggleMic=\{\(\)=>\{/);
 assert.match(home,/onToggleVoice=\{toggleVoice\}/);
 assert.ok(home.includes('{(listening||(autoMicEnabled&&micPermission==="granted"&&!paused&&pageVisible))&&<div'),"keep green listening controls for permitted or active mic");
 assert.match(home,/className="smhListening smhListenControl" type="button" onClick=\{toggleMic\}/);
 assert.match(home,/aria-label="Pause HudHud microphone listening"/);
 assert.doesNotMatch(home,/<button className="smhResumeListening"|SearchHudHudIdleHint/);
 assert.match(home,/className="smhMicGuidance"/);
  assert.match(home,/onClick=\{ensureMicListening\}/);
 assert.match(home,/Yes, enable HudHud microphone/);
 assert.match(home,/className="smhHeaderSpeaker"/);
 assert.match(home,/onClick=\{toggleVoice\}/);
 assert.match(css,/\.smhListeningControls\{/);
 assert.match(css,/\.smhVoiceLine \.smhListenControl\{/);
 assert.match(css,/\.smhVoiceLineListening \.smhListeningLabel\{\s*display:none!important/);
 assert.match(css,/\.smhPage\.smhEditorialFit:not\(\.smhGuestMemberParity\)/);
 assert.doesNotMatch(css,/\.smhMic(?=[\s.#:>{])/);
 assert.match(css,/smhMicTapGlide/);
 assert.match(css,/\.smhSubmit\{/);
});

test("Shahada uses HudHud animated guidance instead of green orb, keeping all recording and accessibility controls",()=>{
 const shahada=read("app/components/HudHudShahadaV2.tsx");
 const guide=read("app/components/HudHudShahadaGuide.tsx");
 const css=read("app/components/hudhud-shahada-v2.css");
 assert.match(shahada,/import HudHudShahadaGuide/);
 assert.doesNotMatch(shahada,/HudHudOrb|HudHudOrb compact|hudV2LockButton/);
 assert.match(shahada,/<HudHudShahadaGuide/);
 assert.match(shahada,/<h1>Shahada<\/h1>/);
 assert.match(shahada,/Start recording/);
 assert.match(shahada,/Pause<\/button>/);
 assert.match(shahada,/>Help<\/button>/);
 assert.match(shahada,/\{muted\?"Unmute":"Mute"\}/);
 assert.match(shahada,/>العربية<\/button>/);
 assert.match(shahada,/>English<\/button>/);
 assert.match(shahada,/getUserMedia/);
 assert.match(shahada,/MediaRecorder/);
 assert.match(shahada,/hasShahada/);
 assert.match(shahada,/60-elapsed/);
 assert.match(shahada,/shahada-safe-vault/);
 assert.match(shahada,/speechSynthesis/);
 assert.match(guide,/role="status"/);
 assert.match(guide,/aria-live="polite"/);
 assert.match(guide,/Recording · \{seconds\}s/);
 assert.match(guide,/prefers-reduced-motion/);
 assert.doesNotMatch(guide,/<input|<form/);
 assert.match(css,/\.hudV2GuideCard/);
 assert.match(css,/\.hudV2GuideTypewriter/);
 assert.doesNotMatch(css,/\.hudV2OrbZone|\.hudV2LockButton/);
});

test("Ummah Posts uses five white-initial story circles as navigation and removes its bottom dock",()=>{
 const page=read("app/posts/page.tsx");
 const css=read("app/posts/posts-magazine.module.css");
 const nav=read("app/components/GlobalNavigation.tsx");
 const shortcuts=page.slice(page.indexOf("const ummahNavigation=["),page.indexOf("] as const;",page.indexOf("const ummahNavigation=[")));
 assert.ok(shortcuts.includes('label:"Profile",initials:"PR",href:"/search"'));
 assert.ok(shortcuts.includes('label:"Muslims",initials:"MU",href:"/profile?section=muslimeen"'));
 assert.ok(shortcuts.includes('label:"Ummah Posts",initials:"UP",href:"/posts"'));
 assert.ok(shortcuts.includes('label:"Messages",initials:"MS",href:"/messages"'));
 assert.ok(shortcuts.includes('label:"Notifications",initials:"NO",href:"/notifications"'));
 const start=page.indexOf('<nav className={styles.discoverPeople}');
 const end=page.indexOf('<div className={styles.discoverFilters}>',start);
 assert.ok(start>0&&end>start,"Navigation rail is mounted where Stories used to render");
 const rail=page.slice(start,end);
 assert.match(rail,/ummahNavigation\.map\(item=>/);
 assert.match(rail,/styles\.feedStoryRing/);
 assert.match(rail,/styles\.feedShortcutInitial/);
 assert.match(rail,/aria-current=\{item\.href==="\/posts"\?"page":undefined\}/);
 assert.doesNotMatch(rail,/<img|stories\.map|author_avatar_url|Your Story/);
 assert.match(css,/\.feedStoryRing>\.feedShortcutInitial/);
 assert.match(css,/color:#fff!important/);
 assert.match(nav,/pathname==="\/posts"\|\|pathname\?\.startsWith\("\/search"\)/);
 assert.match(page,/UmmahLiveForYou/);
 assert.match(page,/discoverFilters/);
 assert.match(page,/feedPostEngagement/);
});


test("global wrapper never gates sign-in, Search Home or browser navigation behind marketing",()=>{
 const layout=read("app/layout.tsx");
 const gate=read("app/components/GlobalCinematicAccess.tsx");
 const home=read("app/search/page.tsx");
 const scene=read("app/preview/shutdown/HudHudShutdownScene.tsx");
 assert.match(layout,/import GlobalCinematicAccess/);
 assert.match(gate,/return <>\{children\}<\/>/);
 assert.doesNotMatch(gate,/HudHudAccessPresentation|fetch\("\/api\/stripe\/status"|setStatus\(|accessChecking/);
 assert.match(home,/<HomeIntroBoundary/);
 assert.match(home,/suppressHomeIntro\(\)/);
 assert.doesNotMatch(home,/entryIntro==="checking"|Preparing 1Muslim introduction/);
 assert.match(scene,/href="\/auth\?next=%2Fsearch&login=1"/);
 assert.match(scene,/aria-label="Exit introduction and return to home"/);
 assert.doesNotMatch(scene,/checkout\.sessions\.create|paymentIntents\.create|supabase\.from\(/);
});
test("checkout remains server-side verified: browser can only request a plan, never create a charge",()=>{
 const gate=read("app/components/GlobalCinematicAccess.tsx");
 const page=read("app/membership/page.tsx");
 const ui=read("app/membership/MembershipCheckoutPreview.tsx");
 const api=read("app/api/membership/checkout/route.ts");
 assert.match(gate,/server-side auth and billing remain unchanged/);
 assert.match(page,/<MembershipCheckoutPreview\/>/);
 assert.match(ui,/\$5\.99/);
 assert.match(ui,/\$10\.99\/month/);
 assert.match(ui,/\$100/);
 assert.match(ui,/fetch\("\/api\/membership\/checkout"/);
 assert.match(api,/const user=await authenticatedUser\(\)/);
 assert.match(api,/membershipConfig\(\)/);
 assert.match(api,/const expected=membershipAmount\(plan,sponsorCount,welcome\)/);
 assert.match(api,/session\.amount_total!==expected/);
 assert.doesNotMatch(ui,/checkout\.sessions\.create|paymentIntents\.create|STRIPE_SECRET_KEY/);
});

test("Search Home removes only the two green floating listening captions",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const styles=read("app/search/search-hudhud-voice-cascade.css");
 // No ghost captions above Search or over the photo while typing on iPhone.
 assert.doesNotMatch(home,/smhSpeechCascade|smhCascadeAbove|smhCascadeBelow/);
 assert.doesNotMatch(home,/I['’]m listening <span>|I can hear you<\/span>/);
 assert.doesNotMatch(styles,/smhSpeechCascade|smhCascadeAbove|smhCascadeBelow/);
 // Mic indicator, real transcript handling, and explicit voice controls stay live.
 assert.match(home,/className=\{"smhVoiceLine smhVoiceLineListening smhListenPhase"/);
 assert.match(home,/aria-label="Pause HudHud microphone listening"/);
 assert.match(home,/className="smhHeardRow"/);
 assert.match(home,/setLiveTranscript\(spoken\)/);
 assert.match(home,/liveTranscript=\{liveTranscript\}/);
 assert.match(home,/onSubmit=\{submit\}/);
 assert.match(styles,/smhSubtleQueryReady/);
 assert.match(styles,/prefers-reduced-motion:reduce/);
});

test("Explicit Home Quran requests accept exact article-free surah names without guessing",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 const {QURAN_SURAH_NAMES}=await import("../app/lib/quran-analytics-data.ts");
 const {QURAN_VERSE_COUNTS}=await import("../app/lib/quran-verse-navigation.ts");
 for(const [index,title] of QURAN_SURAH_NAMES.entries()){
  if(!/^(?:Al|An|At|Ar|Ash|As|Az|Ad|Adh)-/.test(title))continue;
  const name=title.slice(title.indexOf("-")+1);
  for(const verse of [1,QURAN_VERSE_COUNTS[index],QURAN_VERSE_COUNTS[index]+1]){
   const expected=verse<=QURAN_VERSE_COUNTS[index]?`${index+1}:${verse}`:null;
   for(const phrase of [`Surah ${name} verse ${verse}`,`Ayah ${verse} of Surah ${name}`]){
    assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
    assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
   }
  }
 }
 for(const phrase of ["Tell me about Nahl","Surah Nahll verse 1","Surah Nahl verse 129","Surah Qasas verse 0","Surah constructor verse 1"]){
  assert.equal(hudHudRequestedVerseKey(phrase),null,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),null,phrase);
 }
});

test("Named surah shorthand opens exact Home verse without accepting bare numbers",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 const {QURAN_SURAH_NAMES}=await import("../app/lib/quran-analytics-data.ts");
 const {QURAN_VERSE_COUNTS}=await import("../app/lib/quran-verse-navigation.ts");
 for(const [index,title] of QURAN_SURAH_NAMES.entries()){
  for(const verse of [1,QURAN_VERSE_COUNTS[index],QURAN_VERSE_COUNTS[index]+1]){
   const phrase="Surah "+title+" "+verse;
   const expected=verse<=QURAN_VERSE_COUNTS[index]?`${index+1}:${verse}`:null;
   assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
   assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
  }
 }
 for(const [phrase,expected] of [["Read Surah Nahl 16 please.","16:16"],["Sura Yaseen 12","36:12"],
  ["سورة النحل ١٦","16:16"],["سُورَة البقرة ۲۵۵؟","2:255"],["سورة آل عمران 7","3:7"]]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
 for(const phrase of ["Nahl 16","2:255","Chapter Nahl 16","Surah 2 255","Surah Nahl 0",
  "Surah Nahl 129","Surah Nahl 16 to 17","Surah Nahl 16.5","Surah Nahl 1616",
  "Surah made-up 1","سورة النحل ١٢٩","النحل ١٦","سورة النحل ١٦ ثم ١٧"]){
  assert.equal(hudHudRequestedVerseKey(phrase),null,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),null,phrase);
 }
});


test("Explicit named surah colon citations route to the exact Home verse",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 const {QURAN_SURAH_NAMES}=await import("../app/lib/quran-analytics-data.ts");
 const {QURAN_VERSE_COUNTS}=await import("../app/lib/quran-verse-navigation.ts");
 for(const [index,title] of QURAN_SURAH_NAMES.entries()){
  for(const verse of [1,QURAN_VERSE_COUNTS[index],QURAN_VERSE_COUNTS[index]+1]){
   const expected=verse<=QURAN_VERSE_COUNTS[index]?`${index+1}:${verse}`:null;
   for(const phrase of [`Surah ${title}:${verse}`,`Surah ${title} : ${verse}.`]){
    assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
    assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
   }
  }
 }
 for(const [phrase,expected] of [["Read Surah Nahl: 16 please.","16:16"],
  ["Sura Yaseen:12","36:12"],["سورة النحل:١٦","16:16"],["سُورَة البقرة : ۲۵۵؟","2:255"]]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
 for(const phrase of ["Nahl:16","Surah Nahl:0","Surah Nahl:129","Surah Nahl:16.5",
  "Surah Nahl:16-17","Surah Nahl:16 to 17","Surah Nahl::16","Surah Nahl:1616",
  "Surah made-up:1","سورة النحل:١٢٩","سورة النحل:١٦-١٧","النحل:١٦"]){
  assert.equal(hudHudRequestedVerseKey(phrase),null,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),null,phrase);
 }
});


test("Quran-prefixed named colon citations use exact surah names and bounds",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 const {QURAN_SURAH_NAMES}=await import("../app/lib/quran-analytics-data.ts");
 const {QURAN_VERSE_COUNTS}=await import("../app/lib/quran-verse-navigation.ts");
 for(const [index,title] of QURAN_SURAH_NAMES.entries()){
  for(const verse of [1,QURAN_VERSE_COUNTS[index],QURAN_VERSE_COUNTS[index]+1]){
   const expected=verse<=QURAN_VERSE_COUNTS[index]?`${index+1}:${verse}`:null;
   for(const phrase of [`Qur’an ${title}:${verse}`,`Quran ${title} : ${verse}.`]){
    assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
    assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
   }
  }
 }
 for(const [phrase,expected] of [["Read Quran Nahl:16 please.","16:16"],["Qur’an Yaseen:12","36:12"],
  ["القرآن النحل:١٦","16:16"],["قرآن البقرة : ۲۵۵؟","2:255"],["القرآن آل عمران:٧","3:7"]]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
 for(const phrase of ["Quran Nahl 16","Nahl:16","Quran Nahl:0","Quran Nahl:129","Quran Nahl:16.5",
  "Quran Nahl:16-17","Quran Nahl::16","Quran Nahl:1616","Quran made-up:1","القرآن النحل:١٢٩",
  "القرآن النحل:١٦-١٧","القرآن النحل ١٦","What is the Quran?"]){
  assert.equal(hudHudRequestedVerseKey(phrase),null,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),null,phrase);
 }
});

test("Explicit scholarly transliterations resolve exact Home Quran references",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  ["Qurʾān al-Baqarah:255","2:255"],
  ["Sūrah al-Fātiḥah:7","1:7"],
  ["Qurʾān Āl ʿImrān:26","3:26"],
  ["Qurʾān al-Ḥijr:99","15:99"],
  ["Sūrah an‑Naḥl:16","16:16"],
  ["Qurʾān al-ʿAnkabūt:45","29:45"],
  ["Sūrah Yā-Sīn:12","36:12"],
  ["Qurʾān al-Fātiḥah:1","1:1"],
  ["القرآن النحل:١٦","16:16"]
 ]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
 for(const phrase of ["al-Ḥijr:99","Qurʾān al-Ḥijr:100","Qurʾān al-Ḥijr:0",
  "Qurʾān al-Ḥijr:1–2","Qurʾān al-Ḥijr:1.5","Qurʾān al-Ḥijrr:1","What is the Qurʾān?"]){
  assert.equal(hudHudRequestedVerseKey(phrase),null,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),null,phrase);
 }
});

test("Single-verse routing never truncates a malformed or multi-verse numeric reference",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  ["Explain Qur'an 25:1, please.","25:1"],
  ["Quran 2:255 is beautiful.","2:255"],
  ["Surah 25 verse 1.","25:1"],
  ["Surah Nahl verse 16 please.","16:16"],
  ["Ayah 16 of Surah 16","16:16"],
  ["سورة النحل آية ١٦؟","16:16"],
  ["القرآن ٢٥:١؟","25:1"]
 ]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
 for(const phrase of [
  "Quran 25:1-2","Quran 25:1–2","Quran 25:1 through 2","Quran 25:1, 2",
  "Quran 25:1.5","Quran 25:1:02","Quran 25:1abc","Quran 25:1/2",
  "Surah 25 verse 1-2","Surah 25 verse 1.5","Surah Nahl verse 16 to 17",
  "Surah Nahl verse 16.5","القرآن ٢٥:١–٢","سورة النحل آية ١٦ إلى ١٧"
 ]){
  assert.equal(hudHudRequestedVerseKey(phrase),null,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),null,phrase);
 }
});

test("First-verse convenience fallback cannot rescue rejected Quran ranges",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const phrase of ["Surah Fatiha verse 1","Surah al-Fatihah verse 1 please.","Sūrah al-Fātiḥah verse 1."]){
  assert.equal(hudHudRequestedVerseKey(phrase),"1:1",phrase);
  assert.equal(hudHudCitedVerseKey(phrase),"1:1",phrase);
 }
 for(const phrase of ["Surah Fatiha verse one","Surah Al-Fatihah first verse","Quran first verse","First verse of the Holy Quran."]){
  assert.equal(hudHudRequestedVerseKey(phrase),"1:1",phrase);
 }
 for(const phrase of ["Surah Fatiha verse 1-7","Surah Al-Fatihah verse 1–2","Surah Fatiha verse 1.5",
  "Surah Fatiha verse 1/2","Surah Fatiha verse 1 and 2","Sūrah al-Fātiḥah verse 1 through 7",
  "Surah Fatiha verse one to 7","Surah Fatiha first verse and 2","Quran first verse and 2",
  "First verse of the Holy Quran through 7"]){
  assert.equal(hudHudRequestedVerseKey(phrase),null,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),null,phrase);
 }
});


test("Numeric Quran citation cannot silently open the tail of a malformed chapter",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  ["Quran 2:255","2:255"],
  ["Explain Qur'an (5:1).","5:1"],
  ["Quran: 5:1","5:1"],
  ["Quran **5:1**","5:1"],
  ["القرآن ٥:١؟","5:1"],
  ["Surah 5 verse 1","5:1"],
  ["Quran 114:6","114:6"],
  ["Quran -5:1",null],
  ["Quran +5:1",null],
  ["Quran −5:1",null],
  ["Quran 2.5:1",null],
  ["Quran 2/5:1",null],
  ["Quran 2,5:1",null],
  ["Quran 2. 5:1",null],
  ["Quran 2.5 : 1",null],
  ["القرآن ٢٫٥:١",null],
  ["القرآن ٢،٥:١",null],
  ["Quran 2–5:1",null],
  ["Quran 2:5:1",null]
 ]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
});


test("Explicit spoken number markers route Quran references without truncating localized verse suffixes",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  ["Quran chapter number 2 verse number 255","2:255"],
  ["Surah number 5 ayah number 1","5:1"],
  ["Surah Nahl verse number 16","16:16"],
  ["Ayah number 16 of Surah Nahl","16:16"],
  ["Verse number 16 in chapter number 16","16:16"],
  ["Surah number 114 verse number 6","114:6"],
  ["Surah number 114 verse number 7",null],
  ["Surah Nahl verse number 129",null],
  ["Surah Nahl verse number 16-17",null],
  ["Surah Nahl verse number 16.5",null],
  ["What is verse number theory?",null],
  ["Quran 5:1; please.","5:1"],
  ["القرآن ٥:١؛ من فضلك","5:1"],
  ["سورة النحل آية رقم ١٦؟","16:16"],
  ["القرآن ٥:١٫٥",null],
  ["القرآن ٥:١٬٥",null],
  ["سورة النحل آية ١٦٫٥",null],
  ["سورة ١٦ آية ١٦٫٥",null],
  ["Quran 5:1+2",null],
  ["Quran 5:1; 2",null],
  ["القرآن ٥:١؛ ٢",null],
  ["Quran 5:1, please.","5:1"]
 ]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
});


test("Spelled ASR cardinal numbers resolve exact Qur’an verses without truncating mixed or spoken ranges",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  ["Surah Ikhlas verse one","112:1"],
  ["Surah Nahl verse sixteen","16:16"],
  ["Sūrah an-Naḥl verse one hundred and twenty-eight","16:128"],
  ["Surah Nahl verse one hundred twenty nine",null],
  ["Quran chapter two verse two hundred and fifty-five","2:255"],
  ["Quran chapter number two, verse number two hundred fifty five","2:255"],
  ["Verse two hundred and eighty-six of chapter two","2:286"],
  ["Verse two hundred and eighty-seven of chapter two",null],
  ["Surah number one hundred fourteen ayah six","114:6"],
  ["Surah number one hundred and fourteen ayah seven",null],
  ["Ayah twenty-one in Surah Baqarah","2:21"],
  ["Chapter two verse twenty","2:20"],
  ["Surah Fatiha verse one","1:1"],
  ["Surah Fatiha verse one and explain it","1:1"],
  ["Surah Fatiha verse one to seven",null],
  ["Surah Fatiha verse one and two",null],
  ["Surah Fatiha verse one and a half",null],
  ["Surah Fatiha verse one point five",null],
  ["Surah Fatiha verse one hundred thousand",null],
  ["Surah Nahl verse sixteen or seventeen",null],
  ["Surah Nahl verse sixteen, seventeen",null],
  ["Surah Nahl verse 16 and seventeen",null],
  ["Surah Nahl verse sixteen and 17",null],
  ["Surah Nahl verse sixteen 17",null],
  ["Surah Nahl verse sixteen point five",null],
  ["Surah Nahl verse zero",null],
  ["Surah Nahl verse negative one",null],
  ["Quran 2:255 through two hundred and fifty-six",null],
  ["Quran 2:255, please.","2:255"],
  ["Quran 2:255 is beautiful.","2:255"],
  ["I have one hundred books",null],
  ["What is verse number theory?",null],
  ["القرآن ٥:١","5:1"]
 ]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
});


test("Explicit spoken ordinal references resolve only one canonical Quran verse",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  [
    "First verse of Surah Nahl",
    "16:1"
  ],
  [
    "The second verse in Surah Ikhlas",
    "112:2"
  ],
  [
    "Read the tenth verse of chapter 2",
    "2:10"
  ],
  [
    "The 255th verse of Surah Al-Baqarah",
    "2:255"
  ],
  [
    "21st verse of Surah Nahl",
    "16:21"
  ],
  [
    "22nd verse of Surah Nahl",
    "16:22"
  ],
  [
    "23rd verse of Surah Nahl",
    "16:23"
  ],
  [
    "11th verse of Surah Nahl",
    "16:11"
  ],
  [
    "Surah Nahl first verse",
    "16:1"
  ],
  [
    "Surah Ikhlas the third ayah",
    "112:3"
  ],
  [
    "Surah Nahl's 16th verse",
    "16:16"
  ],
  [
    "Surah Nahl, fourth verse",
    "16:4"
  ],
  [
    "Chapter 2 255th verse",
    "2:255"
  ],
  [
    "Chapter two third verse",
    "2:3"
  ],
  [
    "Sūrah an-Naḥl second verse",
    "16:2"
  ],
  [
    "Seventeenth verse of Surah Nahl",
    "16:17"
  ],
  [
    "Surah Nahl twenty-first verse",
    "16:21"
  ],
  [
    "Forty second verse of Surah Nahl",
    "16:42"
  ],
  [
    "Surah Nahl ninetieth verse",
    "16:90"
  ],
  [
    "129th verse of Surah Nahl",
    null
  ],
  [
    "Surah Ikhlas fifth verse",
    null
  ],
  [
    "21th verse of Surah Nahl",
    null
  ],
  [
    "Surah Nahl 11st verse",
    null
  ],
  [
    "Surah Nahl first verse and second verse",
    null
  ],
  [
    "Surah Nahl first verse and 2",
    null
  ],
  [
    "Surah Fatiha first verse and second verse",
    null
  ],
  [
    "Surah Nahl verse 16 and seventeenth verse",
    null
  ],
  [
    "Surah Nahl verse 16 or twenty-first verse",
    null
  ],
  [
    "Verse 16 of Surah Nahl: 17",
    null
  ],
  [
    "آية ١٦ من سورة النحل: ١٧",
    null
  ],
  [
    "Surah Nahl verse sixteen",
    "16:16"
  ],
  [
    "Quran 2:255",
    "2:255"
  ],
  [
    "What is the first verse in a song?",
    null
  ],
  [
    "The first verse of a poem",
    null
  ]
]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
});


test("Compound spoken ordinals never fall back to a trailing first or second verse",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  [
    "One hundred and first verse of Surah Baqarah",
    "2:101"
  ],
  [
    "One hundred first verse of Surah Baqarah",
    "2:101"
  ],
  [
    "Two hundred and fifty-fifth verse of Surah Baqarah",
    "2:255"
  ],
  [
    "Surah Baqarah two hundred eighty-sixth verse",
    "2:286"
  ],
  [
    "Surah Baqarah two hundred eighty-seventh verse",
    null
  ],
  [
    "One hundredth verse of Surah Nahl",
    "16:100"
  ],
  [
    "One thousand and first verse of Surah Baqarah",
    null
  ],
  [
    "Two hundredth verse of Surah Nahl",
    null
  ],
  [
    "Quran 2:255 and two hundred fifty-sixth verse",
    null
  ],
  [
    "One hundred and twenty-eighth verse of Surah Nahl",
    "16:128"
  ],
  [
    "One hundred and twenty-ninth verse of Surah Nahl",
    null
  ],
  [
    "Twenty and first verse of Surah Nahl",
    null
  ],
  [
    "Two hundred first verse of Surah Nahl",
    null
  ]
]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
});


test("Explicit Bible references never become Quran reader verse keys",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  [
    "What does the Bible say in chapter 3 verse 16?",
    null
  ],
  [
    "John chapter 3 verse 16",
    null
  ],
  [
    "Explain Matthew 5:1 verse",
    null
  ],
  [
    "Genesis chapter 1 verse 1",
    null
  ],
  [
    "Romans 8:28 verse",
    null
  ],
  [
    "Bible verse 3:16",
    null
  ],
  [
    "Old Testament chapter 2 verse 1",
    null
  ],
  [
    "New Testament chapter 1 verse 1",
    null
  ],
  [
    "Torah chapter 2 verse 3",
    null
  ],
  [
    "Gospel chapter 4 verse 5",
    null
  ],
  [
    "First Corinthians chapter thirteen verse four",
    null
  ],
  [
    "Psalm 23 verse 1",
    null
  ],
  [
    "Explain 1 John 4:8 verse",
    null
  ],
  [
    "Daniel chapter 7 verse 13",
    null
  ],
  [
    "Compare John 3:16 with Quran 2:255",
    null
  ],
  [
    "Compare Quran 2:255 with John 3:16",
    null
  ],
  [
    "Bible 3:16 and Qur'an 2:255",
    null
  ],
  [
    "Surah Nahl verse 16 and Matthew 5:1",
    null
  ],
  [
    "Compare Quran 2:255 with the Bible",
    "2:255"
  ],
  [
    "What does Quran 2:255 say about the Bible?",
    "2:255"
  ],
  [
    "Surah Nahl verse 16",
    "16:16"
  ],
  [
    "Quran chapter two verse two hundred and fifty-five",
    "2:255"
  ],
  [
    "What is chapter 2 verse 255?",
    "2:255"
  ],
  [
    "Quran 5:1",
    "5:1"
  ],
  [
    "القرآن ٥:١",
    "5:1"
  ],
  [
    "John asked me about Quran 2:255",
    "2:255"
  ],
  [
    "Tell me about the Bible",
    null
  ],
  [
    "Quran 2:255 and explain the gospel",
    "2:255"
  ]
]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
});


test("Multiple independent numeric citations never select the first as a Home Quran verse",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  ["Quran 2:255 and Quran 3:16",null],
  ["Quran 2:255; Surah 3:16",null],
  ["Quran 2:255 then 3:16",null],
  ["Quran 2:255, 3:16",null],
  ["At 10:30, show Quran 2:255","2:255"],
  ["Quran 2:255 and 2:255",null],
  ["القرآن ٢:٢٥٥ و ٣:١٦",null],
  ["القرآن ۲:۲۵۵، ۳:۱۶",null],
  ["Compare Quran 2:255 with 3:16",null],
  ["Quran 2:255 and explain it","2:255"],
  ["Surah Nahl verse 16","16:16"],
  ["Quran 2:255","2:255"],
  ["القرآن ٢:٢٥٥","2:255"],
  ["Quran 2:255 and explain the Bible","2:255"],
  ["Quran 2:255, please.","2:255"],
  ["Explain Quran (5:1).","5:1"]
 ]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
});


test("Mixed named and numbered Quran citations do not select an arbitrary Home verse",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  ["Surah Nahl verse 16 and Surah Ikhlas verse 1",null],
  ["Surah Nahl verse 16 and Quran 2:255",null],
  ["Quran 2:255 and Surah Nahl verse 16",null],
  ["Chapter 2 verse 255; chapter 3 verse 16",null],
  ["Compare Surah Nahl verse 16 with Quran 2:255",null],
  ["Surah Nahl verse 16, Surah Ikhlas verse 1",null],
  ["Surah Nahl, verse 16 and Surah Ikhlas, verse 1",null],
  ["Surah Nahl verse sixteen and Surah Ikhlas verse one",null],
  ["Surah Nahl verse 16 then verse 1 of Surah Ikhlas",null],
  ["سورة النحل آية ١٦ و سورة الإخلاص آية ١",null],
  ["Quran 2:255 and explain the Bible","2:255"],
  ["Surah Nahl, verse 16","16:16"],
  ["Quran chapter two verse two hundred and fifty-five","2:255"],
  ["Read Surah Nahl verse 16 and explain it","16:16"],
  ["Verse 16 of Surah Nahl","16:16"],
  ["Compare Quran 2:255 with the Bible","2:255"],
  ["Verse 16 of Surah Nahl, verse 1 of Surah Ikhlas",null],
  ["Surah Nahl verse 16 or chapter 2 verse 255",null],
  ["Surah Nahl verse 16, please","16:16"],
  ["Surah Nahl verse 16 with commentary","16:16"]
 ]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
});


test("Explicit clock context cannot become a Quran citation and preserves one actual reference",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  ["At 10:30, show Quran 2:255","2:255"],
  ["At 10:30, tell me about Quran",null],
  ["At 8:05 pm show Surah Nahl verse 16","16:16"],
  ["Quran 2:255 at 10:30 pm","2:255"],
  ["Read Surah Nahl verse 16 today at 10:30","16:16"],
  ["Today at 10:30 show Quran 2:255","2:255"],
  ["At ١٠:٣٠, show Quran ٢:٢٥٥","2:255"],
  ["At 10:30 tell me about Quran",null],
  ["At 10:30, Quran 2:255 and Quran 3:16",null],
  ["At 10:30, show John 3:16",null],
  ["At 10:30, Quran 2:999",null],
  ["At 10:30, Quran 2:255 through 256",null],
  ["Look at 2:30 in Quran","2:30"],
  ["Explain Quran 2:30","2:30"],
  ["Quran 10:30","10:30"],
  ["At 10:30, show the Quran",null],
  ["Read Quran 2:255 and Quran 3:16 at 10:30 pm",null],
  ["At 10:30, Surah Nahl verse 16 and Quran 2:255",null],
  ["At 25:30, show Quran 2:255",null],
  ["At 10:99, show Quran 2:255",null],
  ["At 10:30, explain Quran chapter two verse two hundred fifty-five","2:255"],
  ["Quran 2:255, please","2:255"]
 ]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
});

test("A second explicitly marked verse in the same surah never silently opens the first",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  ["Quran 2:255 and verse 256",null],
  ["Quran 2:255, verse 256",null],
  ["Surah Nahl verse 16 and verse 17",null],
  ["Surah Nahl verse 16 and ayah seventeen",null],
  ["Chapter 2 verse 255 or verse 256",null],
  ["Quran 2:255 through verse 257",null],
  ["Quran 2:255 and also ayah 256",null],
  ["Quran 2:255; verse 256",null],
  ["Quran 2:255 along with verse 256",null],
  ["Quran 2:255 and verse number 256",null],
  ["Quran 2:255 and the verse 256",null],
  ["Quran 2:255 plus verse 256",null],
  ["Quran 2:255, and verse 256",null],
  ["Quran 2:255 and verse 999",null],
  ["Quran (2:255) and verse 256",null],
  ["Quran **2:255** and verse 256",null],
  ["Quran 2:255 & verse 256",null],
  ["Surah Nahl verse 16–verse 17",null],
  ["Quran 2:255 and verses 256 and 257",null],
  ["القرآن ٢:٢٥٥ و آية ٢٥٦",null],
  ["القرآن ٢:٢٥٥ وآية ٢٥٦",null],
  ["سورة النحل آية ١٦ و آية ١٧",null],
  ["سورة النحل آية ١٦، الآية ١٧",null],
  ["القرآن ٢:٢٥٥، وآية ٢٥٦",null],
  ["سورة ١٦ آية ١٦ ثم آية ١٧",null],
  ["Quran 2:255 and explain it","2:255"],
  ["Surah Nahl verse 16 and give context","16:16"],
  ["Quran 2:255, please","2:255"],
  ["Quran 2:255 and the verse is beautiful","2:255"],
  ["Surah Nahl verse 16","16:16"],
  ["القرآن ٢:٢٥٥","2:255"],
  ["سورة النحل آية ١٦","16:16"]
 ]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
});


test("Explicit Quran-prefixed chapter and ayah wording routes to the canonical Home verse",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  [
    "Quran 2 verse 255",
    "2:255"
  ],
  [
    "Qur’an 2, ayah 255",
    "2:255"
  ],
  [
    "Koran 16 verse 16",
    "16:16"
  ],
  [
    "Quran two verse two hundred fifty-five",
    "2:255"
  ],
  [
    "Quran one ayah seven",
    "1:7"
  ],
  [
    "Quran one hundred fourteen verse six",
    "114:6"
  ],
  [
    "Verse 255 of Quran chapter 2",
    "2:255"
  ],
  [
    "Ayah 16 from the Quran Surah Nahl",
    "16:16"
  ],
  [
    "Verse 1 in the Qur’an Surah Al-Ikhlas",
    "112:1"
  ],
  [
    "القرآن ٢ آية ٢٥٥",
    "2:255"
  ],
  [
    "قرآن ۱۶، آية ۱۶",
    "16:16"
  ],
  [
    "الآية ٢٥٥ من القرآن سورة ٢",
    "2:255"
  ],
  [
    "آية ١٦ من القرآن سورة النحل",
    "16:16"
  ],
  [
    "Quran 2 verse 999",
    null
  ],
  [
    "Quran 115 verse 1",
    null
  ],
  [
    "Quran 2 verse 0",
    null
  ],
  [
    "Quran 2 verse 255 and verse 256",
    null
  ],
  [
    "Quran 2 verse 255 and Quran 3 verse 16",
    null
  ],
  [
    "Quran 2 verse 255 through 256",
    null
  ],
  [
    "Quran 2 verse 255.5",
    null
  ],
  [
    "Quran 2 255",
    null
  ],
  [
    "Quran two hundred fifty-five",
    null
  ],
  [
    "Quran two and three verse 1",
    null
  ],
  [
    "Compare Quran 2 verse 255 with John 3:16",
    null
  ],
  [
    "Quran 2 verse 255 and explain it",
    "2:255"
  ],
  [
    "Quran 2:255",
    "2:255"
  ],
  [
    "Quran 10:30",
    "10:30"
  ],
  [
    "Quran 2 verse 255 at 10:30 pm",
    "2:255"
  ],
  [
    "القرآن ٢ آية ٢٥٥ و آية ٢٥٦",
    null
  ],
  [
    "Quran 2 verse 255 and Surah Nahl verse 16",
    null
  ],
  [
    "Quran 2 verse 255 and 3:16",
    null
  ],
  [
    "Quran 2 verse 255 and 2:255",
    null
  ],
  [
    "Quran 2 verse 255 then 3:16",
    null
  ]
]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
});


test("Quran-prefixed exact named surah and ayah words route to the canonical Home verse",async()=>{
 const {hudHudRequestedVerseKey,hudHudCitedVerseKey}=await import("../app/lib/hudhud-quran-request.ts");
 for(const [phrase,expected] of [
  [
    "Quran Nahl verse 16",
    "16:16"
  ],
  [
    "Qur’an Al-Baqarah ayah 255",
    "2:255"
  ],
  [
    "Koran Al-Ikhlas verse one",
    "112:1"
  ],
  [
    "Qurʾān al-Fātiḥah verse seven",
    "1:7"
  ],
  [
    "Quran An-Nas verse 6",
    "114:6"
  ],
  [
    "Ayah 16 of Quran Nahl",
    "16:16"
  ],
  [
    "Verse 255 from the Qur’an Al-Baqarah",
    "2:255"
  ],
  [
    "Verse one in Quran Ikhlas",
    "112:1"
  ],
  [
    "القرآن النحل آية ١٦",
    "16:16"
  ],
  [
    "قرآن البقرة، الآية ۲۵۵",
    "2:255"
  ],
  [
    "الآية ١٦ من القرآن النحل",
    "16:16"
  ],
  [
    "آية ٦ في قرآن الناس",
    "114:6"
  ],
  [
    "Quran Surah Nahl verse 16",
    "16:16"
  ],
  [
    "القرآن سورة النحل آية ١٦",
    "16:16"
  ],
  [
    "Quran 2 verse 255",
    "2:255"
  ],
  [
    "Quran Nahl:16",
    "16:16"
  ],
  [
    "Quran Nahl verse 129",
    null
  ],
  [
    "Quran Ikhlas verse 0",
    null
  ],
  [
    "Quran unknown verse 1",
    null
  ],
  [
    "Quran about mercy verse 1",
    null
  ],
  [
    "Nahl verse 16",
    null
  ],
  [
    "Quran Nahl verse 16 and verse 17",
    null
  ],
  [
    "Quran Nahl verse 16 through 17",
    null
  ],
  [
    "Quran Nahl verse 16.5",
    null
  ],
  [
    "Quran Nahl verse 16 and Quran Ikhlas verse 1",
    null
  ],
  [
    "Quran Nahl verse 16 and John 3:16",
    null
  ],
  [
    "Quran Nahl verse 16 and Quran 2:255",
    null
  ],
  [
    "Quran 2:255 and Quran Nahl verse 16",
    null
  ],
  [
    "القرآن النحل آية ١٦ و آية ١٧",
    null
  ],
  [
    "القرآن النحل آية ١٦ و القرآن البقرة آية ٢٥٥",
    null
  ],
  [
    "Quran Nahl verse 16 and explain it",
    "16:16"
  ],
  [
    "Quran Nahl verse 16 at 10:30 pm",
    "16:16"
  ]
]){
  assert.equal(hudHudRequestedVerseKey(phrase),expected,phrase);
  assert.equal(hudHudCitedVerseKey(phrase),expected,phrase);
 }
});
