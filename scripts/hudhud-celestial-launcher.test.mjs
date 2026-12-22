import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ENTRY_TOPICS,ENTRY_ORBIT_TOPICS,ENTRY_KAABA_PHOTO,entryRoute,entryTopicStep,qiblaAngularError,qiblaMagneticCapture,qiblaDockScale} from "../app/lib/hudhud-entry-launch.ts";
import {registerNasaQuestionContext,nasaQuestionFollowup} from "../app/lib/hudhud-nasa.ts";
import {hudHudDirectionScene,hudHudCompassFeatureReply} from "../app/lib/hudhud-direction-intent.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("six visible destinations cycle locally and legacy routes remain available",()=>{
 assert.deepEqual(ENTRY_TOPICS.map(x=>x.id),["kaaba","quran","prayer","deepwatch","search","messenger","shop","space","nature","commercial","news"]);
 assert.deepEqual(ENTRY_ORBIT_TOPICS.map(x=>x.id),["kaaba","quran","deepwatch","search","messenger","shop"]);
 assert.equal(entryTopicStep(0,-1),5);assert.equal(entryTopicStep(5,1),0);
 assert.equal(entryRoute("quran"),"/quran-library");assert.equal(entryRoute("prayer"),"/widget-tools/prayer");assert.equal(entryRoute("messenger"),"/messages");assert.equal(entryRoute("space"),null);assert.equal(entryRoute("news"),"/qibla/newsroom");
});
test("true alignment uses hysteresis and never claims a north-reference fallback is aligned",()=>{
 assert.equal(qiblaAngularError(359),1);assert.equal(qiblaAngularError(-359),1);
 assert.equal(qiblaMagneticCapture(false,false,0),false);assert.equal(qiblaMagneticCapture(false,true,5),true);
 assert.equal(qiblaMagneticCapture(true,true,9),true);assert.equal(qiblaMagneticCapture(true,true,11),false);
 assert.equal(qiblaDockScale(false,0),1);assert.equal(qiblaDockScale(true,0),1.75);
});
test("Kaaba education is distinct from direction and the launch preview is credited",()=>{
 assert.equal(hudHudDirectionScene("Tell me about the Kaaba in Makkah and its significance."),null);
 assert.equal(hudHudCompassFeatureReply("Show me pictures of the Kaaba"),null);
 assert.equal(hudHudDirectionScene("Where is the Kaaba direction?"),"qibla");
 assert.equal(ENTRY_KAABA_PHOTO.imageUrl,"https://upload.wikimedia.org/wikipedia/commons/0/06/Kaaba.jpg");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.ok(stack.includes('onIdlePhotoQuery?.(ENTRY_KAABA_QUERY)'));
 assert.ok(stack.includes('tier.id==="pro"&&!freeLimitReached?null'));
});
test("NASA context has a single owner and scoped questions do not change the map",()=>{
 const a={},b={};assert.equal(nasaQuestionFollowup("What is Jupiter?"),null);
 const clearA=registerNasaQuestionContext(a);
 assert.ok(nasaQuestionFollowup("What is Jupiter?").context.includes("cannot read the cross-origin map"));
 assert.equal(nasaQuestionFollowup("Close NASA"),null);assert.equal(nasaQuestionFollowup("Tell me about cats"),null);
 assert.equal(nasaQuestionFollowup("NASA question: How hot is it?").message,"How hot is it?");
 assert.ok(nasaQuestionFollowup("Tell me about the rings"));
 const clearB=registerNasaQuestionContext(b);clearA();assert.ok(nasaQuestionFollowup("What is this planet?"));clearB();
 assert.equal(nasaQuestionFollowup("What is Jupiter?"),null);
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.ok(stack.includes("nasa.expanded&&!inlineComposer?.active"));
 assert.ok(!stack.includes("inert={nasa.expanded"));
 for(const path of ["app/search/SearchMemberHome.tsx","app/search/SearchGuestHudHudHome.tsx"])assert.ok(read(path).includes("nasaQuestionFollowup(text)"));
});

test("3D sphere has independent depth, rotation and a reachable rear newsroom",async()=>{
 const {SPHERE_DESTINATIONS,SPHERE_RINGS,destinationPoint,focusSphere,projectSphere,rotateSphere,orbitalPaths}=await import("../app/lib/hudhud-entry-sphere.ts");
 assert.equal(SPHERE_DESTINATIONS.length,7);assert.equal(SPHERE_DESTINATIONS.at(-1),"news");
 const identity={yaw:0,pitch:0,roll:0};
 const news=destinationPoint(6),initial=projectSphere(news);
 assert.ok(news.z<0);assert.equal(initial.occluded,true);
 for(let i=0;i<SPHERE_DESTINATIONS.length;i++){
  const p=destinationPoint(i),front=projectSphere(rotateSphere(p,focusSphere(p)));
  assert.ok(Math.abs(Math.hypot(p.x,p.y,p.z)-1)<1e-9);
  assert.ok(front.z>0);assert.equal(front.occluded,false);
  const full=rotateSphere(p,{yaw:Math.PI*2,pitch:Math.PI*2,roll:0});
  assert.ok(Math.hypot(full.x-p.x,full.y-p.y,full.z-p.z)<1e-9);
 }
 const front=projectSphere({x:.7,y:0,z:.7}),back=projectSphere({x:.7,y:0,z:-.7});
 assert.ok(front.scale>back.scale&&front.opacity>back.opacity);
 for(let i=0;i<SPHERE_RINGS.length;i++){
  const at=orbitalPaths(i,identity,0),later=orbitalPaths(i,identity,10);
  assert.ok(at.front&&at.back);assert.notDeepEqual(at,later);
 }
 const sphere=read("app/search/HomeEntrySphere.tsx"),gate=read("app/search/HomeIntroBoundary.tsx"),styles=read("app/search/hudhud-entry-promo-dock.css");
 assert.ok(sphere.includes("requestAnimationFrame(tick)"));assert.ok(sphere.includes("suppressClickUntil"));assert.ok(sphere.includes("prefers-reduced-motion: reduce"));assert.ok(sphere.includes("onPointerCancel"));assert.ok(sphere.includes("ArrowRight"));
 assert.ok(gate.includes('utilities("top")')&&gate.includes('utilities("bottom")'));
 assert.ok(styles.includes('[data-night=true] .hhEntryConstellations'));assert.ok(styles.includes("border:0!important;outline:0!important;box-shadow:none!important"));
});
