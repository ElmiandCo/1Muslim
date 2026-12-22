import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {presentationOrbitTap,presentationOrbitDelta,presentationOrbitPoint,presentationOrbitLayout,presentationOrbitSeek} from "../app/lib/hudhud-presentation-orbit.mjs";
const box=(left,top,right,bottom)=>({left,top,right,bottom});
test("pointer double tap is scoped, deliberate, and keyboard activates directly",()=>{
 const first=presentationOrbitTap(null,"A",100,true);assert.equal(first.activate,false);
 assert.equal(presentationOrbitTap(first.pending,"A",300,true).activate,true);
 assert.equal(presentationOrbitTap(first.pending,"A",101,true).activate,false);
 assert.equal(presentationOrbitTap(first.pending,"B",300,true).activate,false);
 assert.equal(presentationOrbitTap(first.pending,"A",600,true).activate,false);
 assert.equal(presentationOrbitTap(null,"A",100,false).activate,true);
});
test("full orbit wraps both ways and has front/back depth",()=>{
 assert.equal(presentationOrbitDelta(179,-179),2);assert.equal(presentationOrbitDelta(-179,179),-2);
 const a=presentationOrbitPoint(0,7,0,100),b=presentationOrbitPoint(0,7,360,100);
 assert.ok(Math.abs(a.x-b.x)<1e-8&&Math.abs(a.y-b.y)<1e-8);
 assert.ok(a.scale>presentationOrbitPoint(0,7,180,100).scale);
 assert.ok(a.zIndex>presentationOrbitPoint(0,7,180,100).zIndex);
});
test("orb stays above the composer and falls back within constrained viewports",()=>{
 const root=box(0,0,400,800),pane=box(0,360,400,800),vp=root;
 const layout=presentationOrbitLayout(root,pane,vp,[box(0,650,400,800)]);
 assert.ok(layout&&!layout.compact&&layout.y>360&&layout.y+layout.radius*.68+26<650);
 const limited=presentationOrbitLayout(root,pane,box(0,0,400,480));
 assert.ok(limited?.compact);
 assert.equal(presentationOrbitLayout(root,pane,box(0,0,400,400)),null);
 const clear=presentationOrbitLayout(root,pane,vp,[box(0,720,400,800)],[box(30,385,370,500)]);
 assert.ok(clear&&clear.y>500);
});
test("only seekable real media can rewind or fast-forward",()=>{
 const clock={ready:true,canSeek:true,currentTime:4,duration:20};
 assert.equal(presentationOrbitSeek(clock,-10),0);assert.equal(presentationOrbitSeek(clock,30),20);
 assert.equal(presentationOrbitSeek({...clock,canSeek:false},10),null);
 assert.equal(presentationOrbitSeek({...clock,ready:false},10),null);
 assert.equal(presentationOrbitSeek({...clock,duration:0},10),null);
});
test("one Home orb mounts real control surface without replacing audio ownership",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const home=read("app/search/SearchHudHudCardStack.tsx"),binding=read("app/components/hudhud-flight-binding.ts"),ring=read("app/search/HudHudPresentationOrbit.tsx");
 assert.match(home,/<HudHudTransportOrbit\b/);assert.match(home,/presentationOrbitTap\(/);
 assert.match(home,/player=\{activePlayer\}/);assert.match(home,/togglePause=\{onPause\}/);
 assert.match(binding,/data-hudhud-transport-dock/);assert.match(binding,/orbitPointerTap/);assert.match(binding,/!press\.moved/);assert.match(home,/if\(topicHero\.active&&!topicHero\.photo\)return/);assert.match(home,/orbitAvailable[\s\S]*?\(!topicHero\.active\|\|topicHero\.photo\)/);
 assert.match(ring,/player\.seek\(value\)/);assert.match(ring,/select\?\.\(sceneIndex\+1\)/);
 assert.doesNotMatch(ring,/HudHudNanoOrb|SpeechRecognition|getUserMedia/);
});
