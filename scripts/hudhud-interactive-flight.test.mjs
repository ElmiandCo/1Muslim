import {test} from "node:test";
import assert from "node:assert/strict";
import {HudHudFlight,releaseVelocity} from "../app/lib/hudhud-flight.ts";
import {makePlaybackGuard,playbackGuard,echoSegments} from "../app/lib/hudhud-playback-echo.ts";
const space={w:400,h:740,visible:{left:0,right:400,top:0,bottom:740},
 upper:{left:0,right:400,top:0,bottom:367},lower:{left:0,right:400,top:373,bottom:740},
 blocked:[],active:false,photo:false,listening:false,energy:0,reduce:false};
const run=(f,seconds,s=space,hz=60)=>{for(let i=0;i<Math.round(seconds*hz);i++)f.step(1/hz,s)};
function launch(speed){
 const f=new HudHudFlight(space),p={...f.p,t:0};
 f.grab(p);f.move({...p,x:p.x+speed*.03,t:30});f.step(.03,space);
 assert.equal(f.release({...p,x:p.x+speed*.04,t:40},space),"throw");
 return f;
}
test("late samples preserve direction, coalescing and a deliberate stop",()=>{
 const points=[0,10,30,71,80].map(t=>({x:110+t,y:210-2*t,t}));
 const v=releaseVelocity(points);
 assert.ok(Math.abs(v.x-1000)<.01&&Math.abs(v.y+2000)<.01);
 assert.deepEqual(releaseVelocity([...points,{...points.at(-1),t:220}]),{x:0,y:0});
});
test("more momentum produces more rebounds, longer travel and delayed repivot",()=>{
 function measure(speed){
  const f=launch(speed),time=f.coast;let bounces=0,travel=0;
  while(f.coast>0){
   const x=f.p.x,v=f.v.x;
   f.step(1/120,space);
   travel+=Math.abs(x-f.p.x);
   if(v*f.v.x<0)bounces++;
   assert.equal(f.v.y,0);assert.ok(f.p.x>=f.radius&&f.p.x<=400-f.radius);
  }
  const before=f.v.x;f.step(1/120,space);assert.ok(Math.abs(f.v.x-before)<5);
  return {time,bounces,travel};
 }
 const small=measure(430),big=measure(3200);
 assert.ok(small.time>=1&&big.time>small.time&&big.bounces>small.bounces&&big.travel>small.travel*2);
});
test("30, 60 and 120 Hz give equivalent movement and continuous scaling",()=>{
 const all=[30,60,120].map(hz=>{const f=launch(1600);run(f,2,space,hz);return f});
 for(const f of all){assert.ok(Math.abs(f.p.x-all[0].p.x)<1);assert.ok(Math.abs(f.radius-all[0].radius)<.1)}
});
test("tap does not move the preference, long hold shrinks, deliberate drag docks until obstructed",()=>{
 const f=new HudHudFlight(space);
 f.grab({...f.p,t:0});assert.equal(f.release({...f.p,t:70},space),"tap");assert.equal(f.anchor,null);
 f.grab({...f.p,t:80});run(f,.5);assert.ok(f.radius<=21);
 f.move({x:280,y:600,t:700});run(f,.1);
 assert.equal(f.release({x:280,y:600,t:930},space),"place");
 const saved={...f.anchor};run(f,2,{...space,active:true});
 assert.ok(Math.abs(f.p.y-600)<5&&f.radius>30);
 run(f,3,{...space,visible:{...space.visible,bottom:370}});
 assert.ok(f.p.y<365);assert.deepEqual(f.anchor,saved);
 run(f,3);assert.ok(Math.abs(f.p.y-600)<6);
 const restored=new HudHudFlight(space,saved);assert.equal(restored.p.y,600);
});
test("quiet exploration spans panes, conversation returns upward, photo center stays clear",()=>{
 const f=new HudHudFlight(space);
 run(f,7);assert.ok(f.p.y>375);
 run(f,3,{...space,active:true});assert.ok(f.p.y<367);
 run(f,3,{...space,photo:true,active:true,blocked:[{left:70,right:330,top:60,bottom:310}]});
 assert.ok(f.p.x<70||f.p.x>330||f.p.y<60||f.p.y>310);
});
test("reduced motion suppresses throws and autonomous wandering",()=>{
 const s={...space,reduce:true},f=new HudHudFlight(s);
 run(f,2,s);const before={...f.p};run(f,13,s);
 assert.ok(Math.hypot(before.x-f.p.x,before.y-f.p.y)<1);
 f.grab({...f.p,t:0});assert.equal(f.release({x:100,y:100,t:50},s),"place");assert.equal(f.coast,0);
});
test("output echo expires across turns and genuine commands survive",()=>{
 let now=0;const guard=makePlaybackGuard(()=>now);
 const stop=guard.begin("Welcome back to the presentation");
 assert.equal(guard.matches("welcome"),true);stop();
 const end=guard.begin("Here are the next steps.");
 assert.equal(guard.matches("back to the presentation"),true);
 for(const command of ["wait","no","stop right there","next","tell me about another topic"])assert.equal(guard.matches(command),false);
 now+=2000;assert.equal(guard.matches("back to the presentation"),false);end();
 const done=playbackGuard.begin("Today we will explore galaxies");
 const filter=echoSegments();
 assert.ok(filter(0,"Today we will",true));
 assert.ok(!filter(1,"wait",false));assert.ok(!filter(1,"what is gravity",true));
 done();
});
test("a new reply quoting a completed user segment cannot erase that segment",()=>{
 const filter=echoSegments();
 assert.equal(filter(0,"where is Rome",true),false);
 const stop=playbackGuard.begin("Where is Rome? It is in Italy");
 assert.equal(filter(0,"where is Rome",true),false);
 assert.equal(filter(1,"it is in Italy",true),true);
 assert.equal(filter(2,"let me ask you another question",true),false);
 stop();
});

test("one orb takes two seconds to exit, docks and returns large only on explicit mode change",()=>{
 for(const hz of [30,60,120]){
  const f=new HudHudFlight(space);
  const step=(mode,secs)=>{
   let hidden=0;
   for(let i=0;i<hz*secs;i++){
    f.step(1/hz,space,mode);
    if(f.opacity===0)hidden++;
   }
   return hidden;
  };
  assert.equal(step("docked",1.9),0);
  assert.ok(step("docked",1.2)>0);
  const small=f.radius;
  assert.ok(f.p.x>340&&f.p.y>310&&f.opacity===1);
  assert.equal(step("listening",1.9),0);
  assert.ok(step("listening",1.2)>0);
  assert.ok(f.radius>small*2&&Math.abs(f.p.x-200)<1);
  assert.equal(step("listening",10),0);
  assert.ok(f.radius>small*2);
  step("docked",3);
  assert.ok(f.p.x>340&&f.radius<small+1);
 }
});
test("docked drag takes the controls back and reduced motion avoids the exit",()=>{
 const f=new HudHudFlight(space),s={...space,reduce:true};
 f.step(.016,s,"docked");
 assert.equal(f.opacity,1);assert.ok(f.p.x>340);
 f.grab({...f.p,t:0});
 f.move({x:70,y:520,t:100});
 assert.equal(f.release({x:70,y:520,t:350},s),"place");
 for(let i=0;i<90;i++)f.step(1/60,s,"docked");
 assert.ok(Math.abs(f.p.x-70)<4&&Math.abs(f.p.y-520)<4);
});
