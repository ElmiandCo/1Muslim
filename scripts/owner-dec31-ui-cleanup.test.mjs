import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("entrance starts white, opens after seven idle seconds and has only requested media",()=>{
 const page=read("app/search/page.tsx"),entry=read("app/search/HomeIntroBoundary.tsx"),style=read("app/search/hudhud-entry-owner-polish.css");
 assert.match(page,/aria-label="Opening 1Muslim" style=\{\{minHeight:"100dvh",background:"#fff"\}\}/);
 assert.doesNotMatch(page,/disabled aria-label="Search 1Muslim with HudHud"/);
 assert.match(entry,/autoExit\.current\(\)\},7000/);
 assert.match(entry,/\[open,exiting,watchAd,navigationFocused\]/);
 assert.match(entry,/useState\(false\);\s*const \[watchAd,setWatchAd\]=useState\(false\)/);
 assert.match(entry,/\{watchAd&&<div className="hhEntryOnDemandAd"/);
 assert.doesNotMatch(entry,/<HomeEntryPromoDock/);
 assert.match(entry,/hhEntryWordmark/);
 assert.match(style,/hhEntryOrbSideFlight/);
 const sphere=read("app/search/HomeEntrySphere.tsx");assert.match(sphere,/shiftCore\(n\.x,n\.y,true\)/);assert.match(sphere,/b\.dataset\.ejected="true"/);
 assert.match(style,/--exit-x/);
 assert.match(entry,/className="hhEntryTheme"/);
 assert.match(entry,/className="hhEntryOpenSiteAction"/);
});

test("Kaaba is direction-first and never opens the Hajj website from an orb tap",()=>{
 const entry=read("app/search/HomeIntroBoundary.tsx");
 const start=entry.indexOf('const activateOrb='),end=entry.indexOf('const selectTopic=',start);
 assert.ok(start>0&&end>start);
 assert.match(entry.slice(start,end),/offerQibla\(\)/);
 assert.doesNotMatch(entry.slice(start,end),/launchTopic\("kaaba"\)/);
 assert.match(entry,/Enable direction/);
});

test("voice colors preview before committing, source links work while voice plays",()=>{
 const visual=read("app/search/HudHudHomeVisualizer.tsx"),home=read("app/search/SearchHudHudCardStack.tsx"),card=read("app/search/HudHudHomeThreeCards.tsx"),gesture=read("app/lib/hudhud-home-card-gestures.mjs");
 assert.match(visual,/setPending\(next\)/);
 assert.match(visual,/saveVisualizer\(pending\)/);
 assert.match(visual,/Tap to select/);assert.match(visual,/Got it/);
 assert.match(visual,/hhMiddleRelated/);
 assert.match(home,/links=\{hasReply&&presentationVisible\?sourceImages\.filter/);
 assert.doesNotMatch(home,/drag\.gripProps\("media"\)|drag\.gripProps\("text"\)/);
 assert.doesNotMatch(home,/<ThreeCardReorderGrip kind="speech"/);
 assert.match(card,/if\(kind==="speech"\)return "128px"/);
 assert.match(gesture,/speech:\{min:128,max:151\}/);
 const css=read("app/search/hudhud-home-owner-polish.css");
 assert.match(css,/hhHint15s 30s/);assert.match(css,/\.hhChatExpand\{opacity:0!important;pointer-events:auto!important/);
});

test("editable self-reported birth date, billing and one collapsible media library",()=>{
 const profile=read("app/profile/page.tsx"),library=read("app/components/ProfileContentSections.tsx"),billing=read("app/profile/ProfileBillingUsage.tsx"),css=read("app/profile/profile-owner-settings.css");
 assert.match(profile,/type="date" value=\{birthDate\}/);
 assert.match(profile,/s\.auth\.updateUser\(\{data:\{birth_date:/);
 assert.doesNotMatch(profile,/Gender is selected once during onboarding and cannot be changed/);
 assert.match(profile,/value="male">Male/);assert.match(profile,/value="female">Female/);
 assert.match(profile,/label:"Billing & Usage"/);
 assert.match(billing,/verifiedHudHudQuota/);assert.match(billing,/fetch\("\/api\/stripe\/portal",\{method:"POST"/);assert.match(billing,/target.hostname.endsWith\("\.stripe.com"\)/);
 const disclosure=profile.slice(profile.indexOf('className="profileMyPostsSection"'),profile.indexOf("</section>",profile.indexOf('className="profileMyPostsSection"')));assert.equal((disclosure.match(/<ProfileContentSections userId=\{profile\.id\}/g)||[]).length,1);
 assert.match(profile,/aria-expanded=\{myPostsOpen\}/);
 assert.match(library,/href="\/create" className="shareProfile"/);
 for(const tone of ["serious","hipster","casual","personal","boring"])assert.match(css,new RegExp("data-editor-tone="+tone));
});
