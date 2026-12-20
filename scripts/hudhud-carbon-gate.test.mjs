import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ENTRY_ORBIT_TOPICS,ENTRY_ORBIT_STEP,entryOrbitPoint,entrySpinStep,entryGateSettleAngle,qiblaMagneticCapture,entryOrbitDelta} from "../app/lib/hudhud-entry-launch.ts";
import {ENTRY_STAR_LAYERS,entryStarOffset,entryStarPoints} from "../app/lib/hudhud-entry-stars.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("mechanical gate settles monotonically at the magnetic detent",()=>{
 for(const [from,to] of [[-42,-36],[34,36],[0,-180],[100,72]]){
  assert.equal(entryGateSettleAngle(from,to,0),from);
  assert.equal(entryGateSettleAngle(from,to,1),to);
  let previous=from;
  for(let i=1;i<=120;i++){
   const next=entryGateSettleAngle(from,to,i/120);
   assert.ok(next>=Math.min(from,to)&&next<=Math.max(from,to));
   assert.ok(to>=from?next>=previous:next<=previous);
   previous=next;
  }
 }
 assert.equal(ENTRY_ORBIT_TOPICS.length,6);
 assert.equal(ENTRY_ORBIT_STEP,60);
 // Scale the angular checks to the six actual detents, preserving asymmetric capture hysteresis.
 assert.equal(entrySpinStep(1,0,ENTRY_ORBIT_STEP*.38),0,"Kaaba capture waits for the threshold");
 assert.equal(entrySpinStep(1,0,ENTRY_ORBIT_STEP*.40),1,"Kaaba capture is preferred");
 assert.equal(entrySpinStep(0,0,ENTRY_ORBIT_STEP*.62),0,"Kaaba does not slip out prematurely");
 assert.equal(entrySpinStep(0,0,ENTRY_ORBIT_STEP*.64),1,"Kaaba releases beyond the wider threshold");
 assert.equal(entrySpinStep(2,0,ENTRY_ORBIT_STEP*.40),0,"Ordinary destinations do not use the wider Kaaba capture zone");
 assert.equal(qiblaMagneticCapture(false,false,0),false,"menu alignment is not true heading");
});
test("orbital geometry stays continuous even when the selected detent changes",()=>{
 // Same physical angle represented on either side of the capture threshold.
 for(let index=0;index<ENTRY_ORBIT_TOPICS.length;index++){
  const before=entryOrbitPoint(index,1,"quran",16);
  const after=entryOrbitPoint(index,0,"kaaba",16-ENTRY_ORBIT_STEP);
  assert.ok(Math.hypot(before.x-after.x,before.y-after.y)<.0001);
 }
});
test("dragging coalesces frames and commits only at settle, with no destination side effects while crossing",()=>{
 const menu=read("app/search/HomeEntryOrbitMenu.tsx"),css=read("app/search/hudhud-entry.css");
 const move=menu.slice(menu.indexOf(" const move="),menu.indexOf(" const stop="));
 assert.ok(move.includes("requestAnimationFrame"));
 assert.doesNotMatch(move,/selectRef\.current\(|onSelect\(/);
 assert.ok(menu.includes("if(commit)selectRef.current"));
 assert.ok(menu.includes("onPointerCancel={e=>stop(e,false)}"));
 assert.ok(menu.includes("cancelAnimationFrame(frame.current)"));
 assert.ok(move.includes("getCoalescedEvents"));
 assert.ok(move.includes("paint(current)"));
 assert.doesNotMatch(move,/setMotion\(/);
 assert.ok(css.includes("--orbit-live-x"));
 assert.ok(menu.includes("motion.current?.phase===\"settle\""));
 assert.ok(css.includes("hhEntryCarbonRim")&&css.includes("hhEntryGateMist"));
 assert.ok(css.includes("repeating-linear-gradient"));
});
test("Qibla settlement asks first; only Yes starts location and motion, and unlocking releases them",()=>{
 const gate=read("app/search/HomeIntroBoundary.tsx"),sky=read("app/search/HomeEntryCelestial.tsx");
 assert.ok(gate.includes('if(topic==="kaaba"){offerQibla();return}'));
 assert.ok(gate.includes('Would you like to know which way the Kaaba is?'));
 assert.ok(gate.includes('onClick={activateDirection}>Yes · Find Qibla'));
 assert.ok(gate.includes('onClick={()=>setQiblaPrompt(false)}>Not now'));
 assert.ok(gate.includes('if(exiting||navigationFocused)return;chooseManually();setSelectedTopic("kaaba");setQiblaPrompt(true)'));
 assert.equal((gate.match(/direction\.enable\(\)/g)||[]).length,1);
 assert.ok(gate.includes("direction.stop();setNavigationStarted(false)"));
 assert.ok(!sky.includes("navigator.permissions.query"));
 assert.ok(sky.includes("++sequence.current;++motionRequest.current;busy.current=false"));
 assert.ok(sky.includes("ctor.requestPermission(true)"));
 assert.ok(gate.includes('onClick={navigationFocused?activateDirection:offerQibla}'));
});

test("the gate holds its panel geometry until the spin finishes, even when the ad stops",()=>{
 const gate=read("app/search/HomeIntroBoundary.tsx"),menu=read("app/search/HomeEntryOrbitMenu.tsx");
 assert.ok(gate.includes("setOrbitHold((adActive||adLeaving)&&adPortrait);chooseManually()"));
 assert.ok(gate.includes("data-portrait-ad={orbitHold??((adActive||adLeaving)&&adPortrait)}"));
 assert.ok(gate.includes("onSpinEnd={spinEnded}"));
 assert.ok(gate.includes("if(orbitHold!==null)return"));
 assert.ok(menu.includes("endRef.current?.()"));
});

test("clockwise idle layers preserve phase during either spin and resume without restarting",()=>{
 const menu=read("app/search/HomeEntryOrbitMenu.tsx");
 const css=read("app/search/hudhud-entry-orbit-motion.css");
 const shared=read("app/search/hudhud-entry.css");
 assert.ok(menu.includes('import "./hudhud-entry-orbit-motion.css"'));
 const rotor=menu.slice(menu.indexOf('<div ref={rotor}'),menu.indexOf('<span ref={latch}'));
 for(const layer of ["hhEntryCarbonRim","hhEntryGateTrack","hhEntryGateSegments","hhEntryGateOrbitHalo"]){
  assert.ok(rotor.includes('className="'+layer+'"'),layer+" must follow the real rotor");
  assert.match(css,new RegExp("\\."+layer+"\\{[\\s\\S]*?animation:hhEntryClockwiseOrbit \\d+s linear infinite;"));
 }
 assert.match(css,/@keyframes hhEntryClockwiseOrbit\s*\{\s*from\{transform:rotate\(0deg\)\}\s*to\{transform:rotate\(360deg\)\}/);
 assert.match(css,/\[data-spinning=true\],\[data-motion=drag\],\[data-motion=settle\],\[data-focused=true\]/);
 assert.match(css,/animation-play-state:paused/);
 assert.match(css,/prefers-reduced-motion:reduce[\s\S]*animation:none!important/);
 assert.ok(shared.includes("transform:rotate(var(--orbit-live-angle,var(--orbit-rest-angle,0deg)))"));
 assert.ok(menu.includes('rotor.current?.style.setProperty("--orbit-live-angle",(m.rotation-m.start*ENTRY_ORBIT_STEP)+"deg")'));
 assert.doesNotMatch(css,/animation-direction:\s*reverse/);
});
test("outer rim uses the same bidirectional pointer gesture and preserves Qibla focus",()=>{
 const menu=read("app/search/HomeEntryOrbitMenu.tsx");
 const css=read("app/search/hudhud-entry-orbit-motion.css");
 assert.match(menu,/<circle className="hhEntryOrbitRimHit" cx="200" cy="200" r="210" fill="none" stroke="transparent" strokeWidth="36"/);
 assert.match(css,/\.hhEntryOrbitRimHit\{pointer-events:stroke;touch-action:none;cursor:grab\}/);
 assert.match(css,/\[data-focused=true\] \.hhEntryOrbitRimHit\{pointer-events:none!important\}/);
 assert.equal(entryOrbitDelta(179,-179),2);
 assert.equal(entryOrbitDelta(-179,179),-2);
 for(const [angle,expected] of [[ENTRY_ORBIT_STEP,1],[-ENTRY_ORBIT_STEP,-1],[360,ENTRY_ORBIT_TOPICS.length],[-360,-ENTRY_ORBIT_TOPICS.length]])assert.equal(entrySpinStep(3,0,angle),expected);
 assert.match(menu,/d\.rotation\+=entryOrbitDelta\(d\.angle,a\)/);
 assert.match(menu,/if\(commit\)selectRef\.current/);
 assert.ok(menu.includes('e.key==="ArrowLeft"||e.key==="ArrowRight"'));
});

test("entrance stars are deterministic, bounded and use different depth layers",()=>{
 assert.deepEqual(entryStarOffset(150,250,100,200,100,100),{x:0,y:0});
 assert.deepEqual(entryStarOffset(0,0,100,200,100,100),{x:-16,y:-16});
 assert.deepEqual(entryStarOffset(900,900,100,200,100,100),{x:16,y:16});
 assert.deepEqual(entryStarOffset(NaN,0,0,0,100,100),{x:0,y:0});
 assert.deepEqual(entryStarOffset(0,0,0,0,0,0),{x:0,y:0});
 assert.deepEqual(ENTRY_STAR_LAYERS.map(layer=>layer.depth),[.22,.55,1]);
 for(const layer of ENTRY_STAR_LAYERS){
  const points=entryStarPoints(layer.count,layer.seed,layer.minSize,layer.maxSize);
  assert.deepEqual(points,entryStarPoints(layer.count,layer.seed,layer.minSize,layer.maxSize));
  assert.equal(points.length,layer.count);
  assert.equal(new Set(points.map(p=>p.x+":"+p.y)).size,points.length);
  assert.ok(points.every(p=>p.x>=0&&p.x<100&&p.y>=0&&p.y<100&&p.size>=layer.minSize&&p.size<=layer.maxSize&&p.opacity>=.35&&p.opacity<=.85));
 }
 assert.equal(entryStarPoints(1000).length,40);
});
test("entrance stars remain decorative, night-aware and preserve original gestures and consent",()=>{
 const stars=read("app/search/HomeEntryStarfield.tsx"),css=read("app/search/hudhud-entry-stars.css"),menu=read("app/search/HomeEntryOrbitMenu.tsx");
 assert.ok(menu.includes("<HomeEntryStarfield anchor={menu}/>"));
 assert.ok(stars.includes('closest<HTMLElement>(".hhEntryOverlay")'));
 assert.ok(stars.includes("createPortal")&&stars.includes('aria-hidden="true"'));
 assert.ok(stars.includes("passive:true,capture:true")&&stars.includes("requestAnimationFrame")&&stars.includes("cancelAnimationFrame"));
 assert.ok(stars.includes('removeEventListener("pointermove",sample,true)')&&stars.includes('removeEventListener("visibilitychange",visibility)'));
 assert.doesNotMatch(stars,/preventDefault|stopPropagation|setPointerCapture|DeviceOrientation|DeviceMotion|geolocation|requestPermission|fetch\(/);
 assert.match(css,/\.hhEntryStarfield\{[^}]*z-index:-1;[^}]*pointer-events:none/);
 assert.match(css,/\[data-night=true\] \.hhEntryStarfield\{[^}]*opacity:\.88/);
 assert.match(css,/prefers-reduced-motion:reduce[\s\S]*transform:none!important/);
 assert.match(css,/\[data-state=ready\]/);
});
