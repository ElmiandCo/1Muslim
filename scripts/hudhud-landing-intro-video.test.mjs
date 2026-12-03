import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("approved MP4 is a compact, real video in the public path",()=>{
 const buf=readFileSync(new URL("../public/videos/1muslim-live-hudhud-intro-v2.mp4",import.meta.url));
 assert.ok(buf.length>=8000&&buf.length<1000000,"intro should stay lightweight");
 assert.equal(buf.subarray(4,8).toString("ascii"),"ftyp");
 assert.match(buf.toString("latin1",0,70),/isom|mp4/);
});
test("guest and member Home use ONE same intro with seamless 5-second white handoff",()=>{
 const comp=read("app/search/SearchLandingVideoIntro.tsx");
 const css=read("app/search/SearchLandingVideoIntro.module.css");
 const guest=read("app/search/SearchGuestLanding.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 assert.match(guest,/<SearchLandingVideoIntro\/>/);
 assert.match(member,/<SearchLandingVideoIntro\/>/);
 assert.match(comp,/VIDEO_SRC="\/videos\/1muslim-live-hudhud-intro-v2\.mp4"/);
 assert.match(comp,/INTRO_MS=5000/);
 assert.match(comp,/currentTime>=4\.35/);
 assert.match(comp,/onEnded=\{finish\} onError=\{finish\}/);
 assert.match(comp,/window\.setTimeout\(finish,INTRO_MS\+650\)/);
 assert.match(comp,/sessionStorage\.setItem\(SESSION_KEY,"1"\)/);
 assert.match(comp,/sessionStorage\.getItem\(SESSION_KEY\)==="1"/);
 assert.match(comp,/params\.get\("q"\).*params\.get\("auth"\).*params\.get\("intro"\)/);
 assert.match(comp,/prefers-reduced-motion: reduce/);
 assert.match(comp,/muted autoPlay playsInline/);
 assert.match(css,/pointer-events:none/);
 assert.match(css,/background:#fff/);
 assert.match(css,/transition:opacity 650ms/);
 assert.doesNotMatch(comp,/setInterval|router\.push|window\.location\.assign/);
});
