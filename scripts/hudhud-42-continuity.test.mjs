import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {exitEdge,avoidEdge,ambientStep,ambientTiming,topicalTitle,africaRequest,africaQueries,planHomeFrames,photoIntroduction,photoContinuation,viewportBox} from "../app/lib/hudhud-continuity.ts";
import {HudHudFlight} from "../app/lib/hudhud-flight.ts";
import {emptyReel,settleCandidate,visibleArtwork} from "../app/lib/hudhud-idle-reel.ts";
import {decodeHomePhoto} from "../app/lib/hudhud-rendered-photo.ts";
const read=path=>readFileSync(new URL("../app/"+path,import.meta.url),"utf8");
const card=read("search/SearchHudHudCardStack.tsx");
test("4.2 only strong outward rim releases leave the pinball field",()=>{
 const edge=(x,y,vx,vy)=>exitEdge({x,y},{x:vx,y:vy},390,620);
 assert.equal(edge(389,304,2500,22),"right");
 assert.equal(edge(2,302,-2050,0),"left");
 assert.equal(edge(120,607,-3,1890),"bottom");
 assert.equal(edge(290,11,2,-2500),"top");
 for(const args of [[100,75,-3000,1],[389,390,-2000,0],[389,300,650,2],[389,310,320,3400],[2,320,0,0]])
  assert.equal(edge(...args),null);
 assert.ok(avoidEdge("right",390,620).left>280);
 const bounds={left:0,top:0,right:390,bottom:620};
 const space={w:390,h:620,visible:bounds,upper:{...bounds,bottom:300},lower:{...bounds,top:310},blocked:[],active:false,photo:false,listening:false,energy:0,reduce:false};
 const flight=new HudHudFlight(space);
 flight.grab({x:195,y:150,t:0});flight.move({x:236,y:150,t:40});
 assert.equal(flight.release({x:280,y:151,t:80},space),"throw");
 assert.equal(exitEdge({x:280,y:151},flight.v,390,620),null);
 for(let i=0;i<16;i++)flight.step(1/60,space);
 assert.ok(flight.v.x<0,"ordinary throw must still rebound");
});
test("4.2 the avatar reuses the mic meter without initiating recording, playback or navigation",()=>{
 const dock=read("components/hudhud-avatar-dock.ts");
 assert.match(dock,/1000\)/);assert.match(dock,/dataset\.micLive==="true"/);
 assert.match(dock,/--hh-amplitude/);assert.match(dock,/dataset\.flightSession/);
 assert.match(dock,/removeEventListener\("click",release,true\)/);
 assert.doesNotMatch(dock,/getUserMedia|SpeechRecognition|\.play\(|\.pause\(|localStorage/);
 assert.match(read("search/SearchGuestLanding.tsx"),/smhAvatar smhGuestAvatar/);
 assert.match(read("search/SearchMemberHome.tsx"),/className="smhAvatar"/);
});
test("4.2 Africa visuals reject greetings and unconnected results, rank narrated beats and cap unique photos",()=>{
 const q="Tell me about Africa";
 // The provider requires exact captions. Prefixing these geographic names with
 // "Africa" excludes relevant results such as "Murchison Falls, Nile River, Uganda".
 assert.ok(africaQueries.includes("Sahara desert")&&africaQueries.includes("Nile river"));
 assert.ok(topicalTitle("Murchison Falls, Nile River, Uganda",q));
 assert.ok(topicalTitle("Old kasbah in the Sahara desert",q));
 const actual=["Africa Continent Location Map","Sahara desert","Nile River, Uganda","Africa Serengeti","Maputo skyline from cruiseship East Africa","Map of Africa"]
  .map((title,i)=>({title,imageUrl:"https://example.org/scene/"+i}));
 const scenes=["Africa is the second-largest continent. Here is a map.","The Sahara desert stretches across the north.","The Nile flows north.","The Serengeti is home to many animals.","Cities across Africa include Maputo."];
 assert.deepEqual(planHomeFrames(actual,q,scenes),actual.slice(0,5));
 const pool=["Welcome to Africa","Good morning","Tokyo city","Africa map","Africa Nile","Africa Sahara","Africa Serengeti","Africa Nairobi","Africa Sahel","Africa Nile"].map((title,i)=>({title,imageUrl:"https://example.org/"+i}));
 const picked=planHomeFrames(pool,q,["Map of Africa","The Nile Nile Nile","Sahara desert","Serengeti","Nairobi"]);
 assert.equal(picked.length,5);assert.equal(picked[0].title,"Africa map");
 assert.equal(picked[1].title,"Africa Nile");
 assert.equal(new Set(picked.map(x=>x.title)).size,5);
 assert.ok(picked.every(p=>topicalTitle(p.title,q)&&!p.title.includes("Welcome")));
 assert.equal(topicalTitle("Good morning greeting card","moon"),false);
 assert.equal(topicalTitle("Africa greeting card",q),false);
 assert.equal(africaRequest("South Africa"),false);
 assert.equal(planHomeFrames([pool[0],pool[2]],q,[]).length,0);
 for(const path of ["search/useHudHudTopicImages.ts","components/HudHudLayeredPresentation.tsx","search/useHudHudLiveVoicePhotos.ts"])
  assert.match(read(path),/topicalTitle\(/);
});
test("4.2 welcome, opening pair, three-second breather, half-second white gap and one-second transitions",()=>{
 assert.equal(ambientTiming.invitation,3000);
 for(const ordinal of [1,2,3,4]){
  assert.ok(ambientStep("show",ordinal)-ambientTiming.fade>=3000);
  assert.ok(ambientStep("fade",ordinal)>=1000);
  assert.equal(ambientStep("white",ordinal),ordinal===2?3000:500);
 }
 assert.match(card,/idleDeck&&ambientPhase!=="handoff"/);
 assert.match(read("search/useHudHudAmbient.ts"),/prefers-reduced-motion/);
 assert.match(read("search/HudHudArrival.tsx"),/Tap here for audio/);
 assert.match(card,/<HudHudCanvasMicCue/);
 assert.match(read("search/HudHudCanvasMicCue.tsx"),/Tap anywhere to speak/);
});
test("4.2 photo speech and a single completed Play accept a contextual offer without seeking or repeating",()=>{
 assert.equal(photoIntroduction("the moon"),"Here’s an image of the moon. Would you like more detail about how the moon marks Islamic months?");
 assert.match(photoContinuation("moon"),/Al-Baqarah 2:189/);
 assert.equal(photoContinuation("my account"),"");
 assert.match(photoContinuation("Africa"),/only if directly relevant/);
 const controls=read("search/HudHudDualMedia.tsx");
 assert.ok(controls.indexOf("playing||paused")<controls.indexOf("props.continueFinished?.()"));
 assert.match(card,/acceptedAt\.current===completedPresentation\.at/);
 assert.match(card,/replayed\|\|captionOwner\.current/);
 assert.match(card,/continuing=!replayed/);
 for(const file of ["SearchGuestHudHudHome.tsx","SearchMemberHome.tsx"]){
  const home=read("search/"+file);assert.match(home,/waitForHomePhoto\(/);
  assert.match(home,/acceptContinuation=/);assert.match(home,/offer\?\.kind!=="explain"/);
 }
});
test("4.2 visible viewport, fullscreen restoration, swapped controls, brand and reduced motion",()=>{
 assert.deepEqual(viewportBox(390.2,519.8,0,23.8),{width:390,height:519,left:0,top:24});
 assert.deepEqual(viewportBox(844,355,0,-12),{width:844,height:355,left:0,top:0});
 const viewport=read("search/hudhud-home-viewport.ts"),css=read("search/hudhud-continuity.css");
 assert.match(viewport,/window\.visualViewport/);assert.match(viewport,/window\.scrollTo/);
 assert.match(viewport,/observer\.disconnect/);assert.match(viewport,/removeEventListener\("scroll"/);
 assert.match(css,/data-media-pane=bottom\]>\.hhMicTools/);
 assert.match(css,/hhPresentationTools/);assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(read("components/hudhud-photo-brand-overlay.css"),/hpbDomain.*margin-left:clamp/);
});

test("Intro • slow and failed intro images never publish a credit or supersede the fallback",async()=>{
 const img={isConnected:true,complete:true,naturalWidth:1280,naturalHeight:720,src:"https://images.pexels.com/a"};
 let finish;
 const promise=decodeHomePhoto({...img,decode:()=>new Promise(resolve=>{finish=resolve})},img.src);
 const loading={...emptyReel,pending:0};
 assert.equal(visibleArtwork(loading,"show"),false);
 const timedOut=settleCandidate(loading,0,false);
 assert.deepEqual(timedOut.failed,[0]);
 const fallback=settleCandidate({...timedOut,pending:1},1,true);
 finish();
 assert.equal(settleCandidate(fallback,0,await promise),fallback);
 assert.equal(fallback.current,1);
 for(const phase of ["intro","invite","depart","white","handoff","waiting","off"])
  assert.equal(visibleArtwork(fallback,phase),false);
 assert.equal(visibleArtwork(fallback,"show"),true);
 assert.equal(await decodeHomePhoto({...img,decode:async()=>{throw Error("bad data")}},img.src),false);
 assert.equal(await decodeHomePhoto({...img,naturalWidth:0},img.src),false);
 assert.equal(await decodeHomePhoto({...img,isConnected:false},img.src),false);
});
test("Intro • the visible source, credits and transparent mask follow only the decoded foreground node",()=>{
 const current={...emptyReel,current:3,pending:4};
 for(const ready of [true,false]){
  const result=settleCandidate(current,4,ready);
  assert.equal(result.current,3);
  assert.equal(result.decoded,ready);
  assert.equal(visibleArtwork(result,"show"),true);
 }
 assert.match(card,/data-home-photo=\{front&&showingIdle\?/);
 assert.match(card,/techOrbOnly=[^;]+!\(ambientImage&&showingIdle\)/);
 assert.match(card,/ambientImage&&showingIdle\)&&<>\s*<HudHudImageCredits/);
 assert.match(card,/const galleryPhoto=gallerySlides\[reel.current\]/);
 assert.match(card,/decodeHomePhoto\(img,img.src\)/);
 assert.match(read("search/hudhud-continuity.css"),/img\[data-idle-buffer=true\]\{display:none!important/);
});
const introSpace={w:390,h:620,visible:{left:0,right:390,top:0,bottom:620},
 upper:{left:0,right:390,top:0,bottom:300},lower:{left:0,right:390,top:310,bottom:620},
 blocked:[],active:false,photo:false,listening:false,energy:0,reduce:false,intro:true};
test("Intro • departure owns one smooth trajectory with gentle entry and exit at 30/60/120 Hz",()=>{
 for(const hz of [30,60,120]){
  const f=new HudHudFlight(introSpace);
  for(let i=0;i<7*hz;i++){f.step(1/hz,introSpace);assert.ok(f.p.y<300)}
  const from=f.p.y,velocity=f.v.y,steps=[];
  for(let i=0;i<2*hz&&!f.introComplete;i++){
   const y=f.p.y;
   f.step(1/hz,{...introSpace,depart:true});
   steps.push((f.p.y-y)*hz);
  }
  assert.ok(steps.length/hz>=1.5&&steps.length/hz<1.6);
  assert.ok(Math.abs(steps[0]-velocity)<5&&Math.abs(steps.at(-1))<5);
  assert.ok(Math.max(...steps)<1.95*(465-from)/1.55+Math.abs(velocity));
  assert.ok(Math.abs(f.p.y-465)<.01);
  f.step(1/hz,{...introSpace,intro:false,photo:true});
  assert.ok(Math.abs(f.p.y-465)<.5);
 }
});
test("Intro • reduced motion, manual placement and an active drag skip the automatic descent",()=>{
 const space={...introSpace,depart:true};
 for(const mode of ["reduce","place","grab"]){
  const f=new HudHudFlight(space,mode==="place"?{x:.3,y:.25}:null);
  if(mode==="grab")f.grab({...f.p,t:0});
  for(let i=0;i<120;i++)f.step(1/60,{...space,reduce:mode==="reduce"});
  assert.equal(f.introComplete,true);
  assert.ok(f.p.y<300);
  assert.equal(f.held,mode==="grab");
 }
});
