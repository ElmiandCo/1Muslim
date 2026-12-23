import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ENTRY_TOPICS,ENTRY_ORBIT_TOPICS,ENTRY_KAABA_PHOTO,entryRoute,entryTopicStep,qiblaAngularError,qiblaMagneticCapture,qiblaDockScale} from "../app/lib/hudhud-entry-launch.ts";
import {registerNasaQuestionContext,nasaQuestionFollowup} from "../app/lib/hudhud-nasa.ts";
import {hudHudDirectionScene,hudHudCompassFeatureReply} from "../app/lib/hudhud-direction-intent.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("six visible destinations cycle locally and legacy routes remain available",()=>{
 assert.deepEqual(ENTRY_TOPICS.map(x=>x.id),["kaaba","quran","prayer","deepwatch","search","messenger","shop","space","nature","commercial","news","games"]);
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
 assert.equal(SPHERE_DESTINATIONS.length,9);assert.equal(SPHERE_DESTINATIONS[6],"news");assert.deepEqual(SPHERE_DESTINATIONS.slice(-2),["space","games"]);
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

test("virtual trackball has real 3-axis rotation and frame-independent inertial friction",async()=>{
 const {SPHERE_IDENTITY,sphereTrackball,sphereDragDelta,applySphereAngularDelta,rotateSphereQuaternion,sphereQuaternionFromPose,rotateSphere,coastSphere,orbitalQuaternionPaths}=await import("../app/lib/hudhud-entry-sphere.ts");
 const p={x:.4,y:.6,z:Math.sqrt(.48)},pose={yaw:1.2,pitch:-.8,roll:.5};
 const q=sphereQuaternionFromPose(pose),actual=rotateSphereQuaternion(p,q),expected=rotateSphere(p,pose);
 assert.ok(Math.hypot(actual.x-expected.x,actual.y-expected.y,actual.z-expected.z)<1e-9);
 const delta=sphereDragDelta(sphereTrackball(.85,0),sphereTrackball(.84,.2));
 assert.ok(Math.abs(delta.z)>.05,"a rim drag must roll the entire ball");
 const rotated=applySphereAngularDelta(SPHERE_IDENTITY,delta);
 assert.ok(Math.abs(Math.hypot(rotated.x,rotated.y,rotated.z,rotated.w)-1)<1e-9);
 const v={x:2,y:-1,z:.4};
 let a={pose:SPHERE_IDENTITY,velocity:v},b={pose:SPHERE_IDENTITY,velocity:v};
 for(let i=0;i<60;i++)a=coastSphere(a.pose,a.velocity,1/60);
 for(let i=0;i<120;i++)b=coastSphere(b.pose,b.velocity,1/120);
 assert.ok(Math.hypot(a.pose.x-b.pose.x,a.pose.y-b.pose.y,a.pose.z-b.pose.z,a.pose.w-b.pose.w)<1e-8);
 assert.ok(Math.hypot(a.velocity.x,a.velocity.y,a.velocity.z)<.03);
 const paths=orbitalQuaternionPaths(0,rotated,0);
 assert.ok(paths.front.startsWith("M")&&paths.back.startsWith("M"));
 const sphere=read("app/search/HomeEntrySphere.tsx");
 assert.ok(sphere.includes("getCoalescedEvents")&&sphere.includes("sphereDragDelta")&&sphere.includes("coastSphere"));
});

test("app moons revolve independently and only circular drops capture the lens",async()=>{
 const {SPHERE_DESTINATIONS,destinationPoint,destinationMoonPoint,entryOrbContains}=await import("../app/lib/hudhud-entry-sphere.ts");
 for(let i=0;i<SPHERE_DESTINATIONS.length;i++){
  const at=destinationMoonPoint(i,0),later=destinationMoonPoint(i,6);
  assert.deepEqual(at,destinationPoint(i));
  assert.ok(Math.abs(Math.hypot(later.x,later.y,later.z)-1)<1e-9);
  assert.ok(Math.hypot(later.x-at.x,later.y-at.y,later.z-at.z)>.1);
 }
 assert.equal(entryOrbContains(.5,.5),true);assert.equal(entryOrbContains(.7,.5),true);
 assert.equal(entryOrbContains(.7,.7),false);assert.equal(entryOrbContains(.735,.5,true),true);
 assert.equal(entryOrbContains(.735,.5,false),false);assert.equal(entryOrbContains(1.2,.5,true),false);
 const gate=read("app/search/HomeIntroBoundary.tsx"),sphere=read("app/search/HomeEntrySphere.tsx"),promo=read("app/search/HomeEntryPromoDock.tsx");
 assert.ok(sphere.includes("if(commit&&entryOrbContains")&&sphere.includes('b.dataset.held="true"'));
 assert.ok(sphere.includes("callbacks.current.onSelect(items[d.item].id)"));
 assert.ok(gate.includes('if(!orbLoaded){launchTopic("search");return}'));
 assert.ok(gate.includes('topic==="games"){requestAnimationFrame(()=>window.dispatchEvent(new Event(HUDHUD_GAME_OPEN_EVENT)))'));
 assert.ok(gate.includes("onPointerCancel={e=>coreUp(e,false)}")&&gate.includes("suppressCoreClick"));
 assert.ok(gate.includes('className="hhEntryOrbLens"')&&gate.includes("<HomeEntryGameLens/>"));
 assert.ok(promo.includes("manuallyPaused.current")&&!promo.includes("e.currentTarget.currentTime=0"));
 assert.ok(!gate.includes("setAdActive(true)"));
});

 test("game lens releases WebGL immediately on backgrounding",()=>{
  const lens=read("app/search/HomeEntryGameLens.tsx");
  assert.ok(lens.includes('document.addEventListener("visibilitychange",visibility)'));
  assert.ok(lens.includes('document.removeEventListener("visibilitychange",visibility)'));
  assert.ok(lens.includes("if(document.hidden){cancelled=true;cancelAnimationFrame(frame);release()}"));
 });
