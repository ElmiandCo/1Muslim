import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("the owner-approved five-second MP4 still ships unchanged",()=>{
 const buf=readFileSync(new URL("../public/videos/1muslim-live-hudhud-intro-v2.mp4",import.meta.url));
 assert.ok(buf.length>=8000&&buf.length<1000000);
 assert.equal(buf.subarray(4,8).toString("ascii"),"ftyp");
 assert.match(buf.toString("latin1",0,70),/isom|mp4/);
});

test("the brand film stays only in the fixed Home picture slot AFTER a full story",()=>{
 const layout=read("app/search/layout.tsx");
 const search=read("app/search/page.tsx");
 const guest=read("app/search/SearchGuestLanding.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const comp=read("app/search/SearchLandingVideoIntro.tsx");
 const css=read("app/search/SearchLandingVideoIntro.module.css");
 // The shared quota notice is a sibling, never a replacement for Home or a global intro.
 assert.match(layout,/return <><HudHudSwipeNavigator mode="search"\/>\{children\}<HudHudImageQuotaNotice\/><\/>/);
 assert.match(layout,/import HudHudImageQuotaNotice from "\.\/HudHudImageQuotaNotice";/);
 assert.doesNotMatch(layout,/SearchLandingVideoIntro/);
 assert.match(search,/const \[introStage,setIntroStage\]/);
 assert.match(guest,/<AnimatedMuslimBrand\/>/);
 assert.match(member,/<AnimatedMuslimBrand\/>/);
 assert.match(card,/import SearchLandingVideoIntro/);
 assert.match(card,/postStoryAdAt!==null&&!hasReply&&!preparing&&!question\.trim\(\)/);
 assert.match(card,/SearchLandingVideoIntro key=\{postStoryAdAt\}/);
 assert.doesNotMatch(card,/!hasReply&&!question\.trim\(\)&&!liveTranscript\.trim\(\)&&<SearchLandingVideoIntro/);
 const inPhoto=card.slice(card.indexOf('className="shcPhotoFloat"'),card.indexOf('{!dockedCommand&&voiceCard}'));
 assert.match(inPhoto,/<SearchLandingVideoIntro key=\{postStoryAdAt\}/);
 assert.match(inPhoto,/onComplete=\{\(\)=>setPostStoryAdAt\(null\)\}/);
 assert.match(inPhoto,/shcImageCredit/);
 assert.doesNotMatch(comp,/createPortal|document\.body|position:fixed/);
 assert.match(comp,/data-hudhud-photo-intro/);
 assert.match(css,/position:absolute/);
 assert.match(css,/inset:0/);
 assert.doesNotMatch(css,/100vw|100dvh|position:fixed/);
});

test("Allow or Cancel still controls the mic; post-story ad requires no new permission",()=>{
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const guestHook=read("app/lib/use-hudhud-guest-voice-caption.ts");
 const comp=read("app/search/SearchLandingVideoIntro.tsx");
 assert.doesNotMatch(member,/getUserMedia\(/);
 assert.match(member,/navigator\.permissions\?\.query/);
 assert.match(member,/setMicPermission\("granted"\)/);
 assert.match(member,/grant.state==="denied"\)\{disarmMic\(\);setMicPermission\("denied"\)/);
 assert.match(member,/introPermissionReady=\{micPermission!=="checking"\|\|!autoMicEnabled\}/);
 assert.match(guestHook,/rec\.onstart=\(\)=>\{/);
 assert.match(guestHook,/setPermissionResolved\(true\);setActive\(true\);setStatus\(""\)/);
 assert.match(guestHook,/setPermissionResolved\(true\); \/\/ Native Cancel/);
 assert.match(guestHook,/navigator\.permissions\.query/);
 assert.match(guest,/introPermissionReady=\{dictation\.permissionResolved\}/);
 assert.match(comp,/if\(!permissionReady\|\|finished\.current\)return/);
 assert.match(read("app/search/SearchHudHudCardStack.tsx"),/permissionReady=\{true\} onComplete=/);
 assert.match(comp,/if\(!permissionReady\|\|!ready\|\|phase==="done"\)return null/);
 assert.doesNotMatch(comp,/window\.addEventListener\("pointerdown",dismiss/);
});

test("intro fills every edge, hiding the source photo behind it with no frame",()=>{
 const css=read("app/search/SearchLandingVideoIntro.module.css");
 assert.match(css,/\.overlay\{[\s\S]*?inset:0;/);
 assert.match(css,/\.overlay\{[\s\S]*?overflow:hidden;/);
 assert.match(css,/\.overlay\{[\s\S]*?background:#fff;/);
 assert.match(css,/\.video\{[\s\S]*?width:100%;[\s\S]*?height:100%;/);
 assert.match(css,/object-fit:cover;/);
 assert.match(css,/transform:scale\(1\.12\)/);
 assert.match(css,/border:0;/);
 assert.match(css,/padding:0;/);
 assert.match(css,/margin:0;/);
 assert.doesNotMatch(css,/clip-path:|\.overlay::after/);
});

test("five-second video fades a full second before completion and never blocks taps",()=>{
 const comp=read("app/search/SearchLandingVideoIntro.tsx");
 const css=read("app/search/SearchLandingVideoIntro.module.css");
 assert.match(comp,/VIDEO_SRC="\/videos\/1muslim-live-hudhud-intro-v2\.mp4"/);
 assert.match(comp,/INTRO_MS=5000/);
 assert.match(comp,/FADE_MS=1000/);
 assert.match(comp,/currentTime>=\(INTRO_MS-FADE_MS\)\/1000/);
 assert.match(comp,/window\.setTimeout\(\(\)=>setPhase/);
 assert.match(comp,/INTRO_MS-FADE_MS/);
 assert.match(comp,/window\.setTimeout\(finish,INTRO_MS\+650\)/);
 assert.match(comp,/onEnded=\{finish\} onError=\{finish\}/);
 assert.match(comp,/muted autoPlay playsInline/);
 assert.match(css,/transition:opacity 1000ms/);
 assert.match(css,/pointer-events:none/);
 assert.doesNotMatch(comp,/sessionStorage|setInterval|router\.push|window\.location\.assign/);
});
