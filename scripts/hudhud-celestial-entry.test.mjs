import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bearingToKaaba,nearestDirection} from "../app/lib/qibla-bearing.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("landing uses real great-circle bearings and smooth wraparound",()=>{
 const mn=bearingToKaaba(45,-93.35);
 assert.ok(mn>35&&mn<55,mn);
 assert.ok(Math.abs(bearingToKaaba(21.422487,0)-82)<12);
 assert.equal(nearestDirection(359,1),361);
 assert.equal(nearestDirection(1,359),-1);
 assert.equal(nearestDirection(721,359),719);
});
test("the existing commercial MP4 ships and owns the first landing media slot",()=>{
 const buf=readFileSync(new URL("../public/videos/1muslim-commercial.mp4",import.meta.url));
 assert.equal(buf.length,3045039);
 assert.equal(buf.subarray(4,8).toString("ascii"),"ftyp");
 const boundary=read("app/search/HomeIntroBoundary.tsx"),ad=read("app/search/HomeEntryCommercial.tsx");
 assert.ok(boundary.includes("const [adActive,setAdActive]=useState(true)"));
 assert.ok(boundary.includes("topic={selectedTopic} active={open&&!exiting} showCredit={!adActive&&!introActive}"));
 assert.ok(boundary.includes("onFinish={commercialFailed}"));
 assert.ok(ad.includes("muted={muted} playsInline"));
 assert.ok(ad.includes('playing?"Pause commercial":"Play commercial"'));
 assert.ok(ad.includes("onEnded={event=>{rewind(event.currentTarget);onEnded?.()}} onError={finish}"));
 assert.ok(!ad.includes("controls preload"));
});
test("location is local, permission-aware and optional; no invented target",()=>{
 const sky=read("app/search/HomeEntryCelestial.tsx"),gate=read("app/search/HomeIntroBoundary.tsx");
 assert.ok(!sky.includes("navigator.permissions.query"));
 assert.ok(sky.includes("Only the affirmative navigation action starts"));
 assert.ok(sky.includes("navigator.geolocation.getCurrentPosition"));
 assert.ok(sky.includes('ctor.requestPermission(true)'));
 assert.ok(sky.includes("bearing!==null&&"));
 assert.ok(sky.includes("e.absolute||e.type==="));
 assert.ok(!/fetch\(|localStorage|sessionStorage/.test(sky));
 assert.ok(gate.includes("direction.enable"));
 assert.ok(gate.includes('aria-label="Enter Home"'));
 assert.ok(gate.includes("north reference"));
});

test("adaptive entry commercial has real audio, replay, scrub, and a one-tap intro handoff",()=>{
 const gate=read("app/search/HomeIntroBoundary.tsx"),ad=read("app/search/HomeEntryCommercial.tsx"),css=read("app/search/hudhud-entry-commercial.css");
 assert.ok(gate.includes("data-portrait-ad={orbitHold??((adActive||adLeaving)&&adPortrait)}"));
 assert.match(gate,/aria-label=\{speaker\?"Mute HudHud voice"/);
 assert.match(ad,/className="hhEntryAdVolume"/);
 assert.match(gate,/commercial.current\?\.stop\(\);[\s\S]*?requestHomeEntryNarration\(gesture\)/);
 assert.match(gate,/if\(selectedTopic==="kaaba"\)\{/);
 assert.ok(gate.includes("setNavigationFocused(true);direction.enable()"));
 assert.match(ad,/node.muted=!enabled;syncSound\(node\)/);
 assert.match(ad,/node.muted=true;syncSound\(node\)/);
 assert.match(ad,/node.currentTime=0/);
 assert.match(ad,/aria-label="Seek commercial"/);
 assert.match(ad,/const CONTROL_MS=1800/);
 assert.match(css,/grid-template-rows:minmax\(0,1.16fr\) minmax\(0,.84fr\)/);
 assert.match(css,/background:var\(--gate-bg\);border:0!important/);
 assert.match(css,/hhEntryCommercialGlide/);
});

test("automatic intro opens at real halfway progress and respects feature interaction",()=>{
 const gate=read("app/search/HomeIntroBoundary.tsx"),guest=read("app/search/SearchGuestHudHudHome.tsx"),member=read("app/search/SearchMemberHome.tsx");
 assert.ok(gate.includes("onEnded={commercialEnded}"));
 assert.ok(gate.includes("detail.fraction>=.5||detail.finished"));
 assert.ok(gate.includes("interacted.current=true;cancelIntro()"));
 assert.ok(gate.includes("speaking={introSpeaking} soundLevel={introEnergy}"));
 assert.ok(guest.includes("publishHomeEntryProgress(duration&&duration>0?elapsed/duration"));
 assert.ok(member.includes("publishHomeEntryProgress(duration&&duration>0?elapsed/duration"));
 assert.ok(read("app/search/page.tsx").includes("bypassIntro={!homeIdentity||entryAccessIdentity!==homeIdentity}"));
 assert.ok(read("app/membership/page.tsx").includes("<MembershipCommercialPreview/>"));
});
