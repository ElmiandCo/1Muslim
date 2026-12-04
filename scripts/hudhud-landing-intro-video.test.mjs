import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("owner-approved five-second intro MP4 is shipped as a real small video",()=>{
 const buf=readFileSync(new URL("../public/videos/1muslim-live-hudhud-intro-v2.mp4",import.meta.url));
 assert.ok(buf.length>=8000&&buf.length<1000000);
 assert.equal(buf.subarray(4,8).toString("ascii"),"ftyp");
 assert.match(buf.toString("latin1",0,70),/isom|mp4/);
});
test("restore old landing intro; video plays ONLY inside photo above memberships",()=>{
 const layout=read("app/search/layout.tsx");
 const search=read("app/search/page.tsx");
 const guest=read("app/search/SearchGuestLanding.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const comp=read("app/search/SearchLandingVideoIntro.tsx");
 const css=read("app/search/SearchLandingVideoIntro.module.css");
 assert.match(layout,/return children/);
 assert.doesNotMatch(layout,/SearchLandingVideoIntro/);
 assert.match(search,/const \[introStage,setIntroStage\]/);
 assert.match(guest,/<AnimatedMuslimBrand\/>/);
 assert.match(member,/<AnimatedMuslimBrand\/>/);
 assert.match(card,/import SearchLandingVideoIntro/);
 assert.match(card,/!hasReply&&!preparing&&!listening&&!speaking&&!liveTranscript\.trim\(\)&&!question\.trim\(\)&&<SearchLandingVideoIntro\/>/);
 const inPhoto=card.slice(card.indexOf('className="shcPhotoFloat"'),card.indexOf('className="shcVoiceEntrance"'));
 assert.match(inPhoto,/<SearchLandingVideoIntro\/>/);
 assert.match(inPhoto,/shcImageCredit/);
 assert.doesNotMatch(comp,/createPortal|document\.body|position:fixed/);
 assert.match(comp,/data-hudhud-photo-intro/);
 assert.match(css,/position:absolute/);
 assert.match(css,/inset:0/);
 assert.match(css,/border-radius:inherit/);
 assert.match(css,/width:100%/);
 assert.match(css,/height:100%/);
 assert.match(css,/object-fit:contain/);
 assert.doesNotMatch(css,/100vw|100dvh|position:fixed/);
});
test("in-photo film fades directly into already-loaded slideshow and never blocks taps",()=>{
 const comp=read("app/search/SearchLandingVideoIntro.tsx");
 const css=read("app/search/SearchLandingVideoIntro.module.css");
 assert.match(comp,/VIDEO_SRC="\/videos\/1muslim-live-hudhud-intro-v2\.mp4"/);
 assert.match(comp,/INTRO_MS=5000/);
 assert.match(comp,/currentTime>=4\.35/);
 assert.match(comp,/onEnded=\{finish\} onError=\{finish\}/);
 assert.match(comp,/window\.setTimeout\(finish,INTRO_MS\+650\)/);
 assert.match(comp,/if\(document\.visibilityState==="visible"\)start\(\)/);
 assert.match(comp,/params\.get\("q"\).*params\.get\("auth"\).*params\.get\("intro"\)/);
 assert.match(comp,/prefers-reduced-motion: reduce/);
 assert.match(comp,/muted autoPlay playsInline/);
 assert.match(css,/pointer-events:none/);
 assert.match(css,/background:#fff/);
 assert.match(css,/transition:opacity 650ms/);
 assert.doesNotMatch(comp,/sessionStorage|setInterval|router\.push|window\.location\.assign/);
});

test("white in-photo intro has no gold edge or media frame shadow, without modifying pricing",()=>{
 const media=read("app/search/search-fixed-home-media.css");
 const cinematic=read("app/search/SearchLandingVideoIntro.module.css");
 const guest=read("app/search/SearchGuestLanding.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 assert.match(media,/The five-second white HudHud introduction and its photo-to-slideshow/);
 assert.match(media,/shcPhotoEntrance \.shcPhotoFloat\{\s*border:0!important;\s*outline:0!important;\s*box-shadow:none!important;\s*background:#fff!important;/);
 assert.match(media,/shcPhotoFloat:has\(\[data-hudhud-photo-intro\]\)::after\{\s*content:none!important;\s*display:none!important;/);
 assert.match(cinematic,/position:absolute/);
 assert.doesNotMatch(cinematic,/position:fixed/);
 assert.match(guest,/<SearchGuestHudHudHome/);
 assert.match(member,/<SearchHudHudCardStack/);
});
test("HudHud listening immediately reveals the source image and the intro film masks its gold perimeter",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const cinematic=read("app/search/SearchLandingVideoIntro.module.css");
 assert.match(card,/!hasReply&&!preparing&&!listening&&!speaking&&!liveTranscript\.trim\(\)&&!question\.trim\(\)&&<SearchLandingVideoIntro\/>/);
 assert.match(cinematic,/\.overlay::after\s*\{/);
 assert.match(cinematic,/border:clamp\(10px,2vw,16px\) solid #fff/);
 assert.match(cinematic,/pointer-events:none/);
});
