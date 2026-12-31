import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ENTRY_ORBIT_TOPICS,ENTRY_ORBIT_STEP,entryOrbitPoint,entrySpinStep,entryGateSettleAngle,qiblaMagneticCapture} from "../app/lib/hudhud-entry-launch.ts";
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
 assert.ok(gate.includes('className="hhEntryQiblaYes" onClick={activateDirection}>Enable direction'));
 assert.ok(gate.includes('Find the direction of the Kaaba?'));
 assert.ok(gate.includes('onClick={activateDirection}>Enable direction'));
 assert.ok(gate.includes('onClick={()=>setQiblaPrompt(false)}>Not now'));
 assert.ok(gate.includes('if(exiting||navigationFocused)return;chooseManually();setSelectedTopic("kaaba");setOrbLoaded(true);setQiblaPrompt(true)'));
 assert.equal((gate.match(/direction\.enable\(\)/g)||[]).length,1);
 assert.ok(gate.includes("direction.stop();setNavigationStarted(false)"));
 assert.ok(!sky.includes("navigator.permissions.query"));
 assert.ok(sky.includes("++sequence.current;++motionRequest.current;busy.current=false"));
 assert.ok(sky.includes("ctor.requestPermission(true)"));
 assert.ok(gate.includes('className="hhEntryQiblaYes" onClick={activateDirection}>Enable direction'));
});

test("the gate holds its panel geometry until the spin finishes, even when the ad stops",()=>{
 const gate=read("app/search/HomeIntroBoundary.tsx"),menu=read("app/search/HomeEntryOrbitMenu.tsx");
 assert.ok(gate.includes("setOrbitHold((adActive||adLeaving)&&adPortrait);chooseManually()"));
 assert.ok(gate.includes("data-portrait-ad={orbitHold??((adActive||adLeaving)&&adPortrait)}"));
 assert.ok(gate.includes("onSpinEnd={spinEnded}"));
 assert.ok(gate.includes("if(orbitHold!==null||performance.now()<suppressCoreClick.current"));
 assert.ok(menu.includes("endRef.current?.()"));
});
