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
 assert.ok(boundary.includes("topic={selectedTopic} active={open&&!exiting} showCredit={!adActive}"));
 assert.ok(boundary.includes("onFinish={()=>setAdActive(false)}"));
 assert.ok(ad.includes("muted playsInline"));
 assert.ok(ad.includes('playing?"Pause commercial":"Play commercial"'));
 assert.ok(ad.includes("onEnded={finish} onError={finish}"));
 assert.ok(!ad.includes("controls preload"));
});
test("location is local, permission-aware and optional; no invented target",()=>{
 const sky=read("app/search/HomeEntryCelestial.tsx"),gate=read("app/search/HomeIntroBoundary.tsx");
 assert.ok(sky.includes('p.state==="granted"'));
 assert.ok(sky.includes("navigator.geolocation.getCurrentPosition"));
 assert.ok(sky.includes('ctor.requestPermission(true)'));
 assert.ok(sky.includes("bearing!==null&&"));
 assert.ok(sky.includes("e.absolute||e.type==="));
 assert.ok(!/fetch\(|localStorage|sessionStorage/.test(sky));
 assert.ok(gate.includes("direction.enable"));
 assert.ok(gate.includes('aria-label="Enter Home"'));
 assert.ok(gate.includes("north reference"));
});
