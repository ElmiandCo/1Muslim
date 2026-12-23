import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {HudHudFlight} from "../app/lib/hudhud-flight.ts";
import {hudHudOrbMovementIntent,hudHudMovementAcknowledgment} from "../app/lib/hudhud-orb-movement.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const bounds={left:0,right:390,top:0,bottom:640};
const space={w:390,h:640,visible:bounds,upper:{...bounds,bottom:315},lower:{...bounds,top:325},blocked:[],photo:false,active:false,listening:false,energy:0,reduce:false};
test("natural permission is a local movement command, not a generic chat or search",()=>{
 for(const text of ["Hi so it's OK you can move around","Hey HudHud, it's okay, you can move around.","HudHud feel free to roam freely","you can move between both panels","you can move up and down","don't worry you can move around again","you don't have to stay here"])
  assert.equal(hudHudOrbMovementIntent(text),"roam",text);
 for(const text of ["stay around here","you can stay near this spot","stay in this area","move around a little here"])assert.equal(hudHudOrbMovementIntent(text),"nearby",text);
 for(const text of ["stay here","stay exactly here","don't move around","hold your position"])assert.equal(hudHudOrbMovementIntent(text),"fixed",text);
 for(const text of ["what does move around mean?","Can you explain how you can move around?","you can move around in a wheelchair","tell me a story about flying","yes","I want to move around","don't search for move around","he said you can move around","you can move around but stay here","you can't move around"])
  assert.equal(hudHudOrbMovementIntent(text),null,text);
 assert.match(hudHudMovementAcknowledgment("roam"),/both panels/);
});
test("an explicit roaming grant releases firm placement and crosses both panels without a jump",()=>{
 for(const hz of [30,60,120]){
  const flight=new HudHudFlight(space,{x:.5,y:.22});
  for(let i=0;i<hz;i++)flight.step(1/hz,space);
  const before={...flight.p};flight.setMovement("roam",space);
  assert.equal(flight.anchor,null);assert.deepEqual(flight.p,before);
  let lower=false,upper=false;
  for(let i=0;i<12*hz;i++){
   const prior={...flight.p};flight.step(1/hz,{...space,active:true,energy:.3});
   assert.ok(Math.hypot(flight.p.x-prior.x,flight.p.y-prior.y)<20,"no teleport");
   lower ||= flight.p.y>355;upper ||= flight.p.y<285;
  }
  assert.ok(lower&&upper,"active narration should not force the orb into just the upper pane");
 }
});
test("soft nearby and firm stay are distinct; a later physical placement takes priority",()=>{
 const f=new HudHudFlight(space,{x:.5,y:.22});const origin={...f.p};
 f.setMovement("nearby",space);
 let distance=0;
 for(let i=0;i<600;i++){f.step(1/60,space);const d=Math.hypot(f.p.x-origin.x,f.p.y-origin.y);distance=Math.max(distance,d);assert.ok(d<65)}
 assert.ok(distance>7);
 f.setMovement("fixed",space);const fixed={...f.p};
 for(let i=0;i<300;i++)f.step(1/60,space);
 assert.ok(Math.hypot(f.p.x-fixed.x,f.p.y-fixed.y)<3);
 f.setMovement("roam",space);f.grab({...f.p,t:0});f.move({x:f.p.x+40,y:f.p.y+10,t:100});
 assert.equal(f.release({x:f.p.x+40,y:f.p.y+10,t:350},space),"place");
 assert.equal(f.movement,null);assert.ok(f.anchor);
});
test("real binding handles permission, stored anchor, scoped queued remount and avatar return",()=>{
 const binding=read("app/components/hudhud-flight-binding.ts"),dock=read("app/components/hudhud-avatar-dock.ts");
 assert.match(binding,/requestHudHudFlightMovement/);
 assert.match(binding,/sessionStorage\.removeItem\(key\)/);
 assert.match(binding,/avatar\.returnToFlight\(\);flight\.setMovement\(mode,space\)/);
 assert.match(binding,/if\(flight\.held\)\{pendingMovement\.set\(root,mode\);return\}/);
 assert.match(binding,/activeFlights\.delete\(root\)/);
 assert.match(dock,/returnToFlight\(\)\{release\(\);avoided=null\}/);
});
test("guest/member final voice and typed messages use the shared local command before search",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx"),guest=read("app/search/SearchGuestHudHudHome.tsx"),member=read("app/search/SearchMemberHome.tsx"),caption=read("app/lib/use-hudhud-guest-voice-caption.ts");
 assert.match(stack,/requestHudHudFlightMovement\(panes\.root\.current,movement\)/);
 assert.match(stack,/setConversationOrb\(true\);orb\.releaseFlight\(directed\)/);
 // The first-party identity response may show the existing orb locally,
 // but must not loosen the private conversation gate for any other turn.
 assert.match(stack,/const localIdentity=Boolean\(hasReply&&!preparing&&line\?\.homeVisual==="identity"\)/);
 assert.match(stack,/\(!privateConversation\|\|localIdentity\|\|!!heldColorCue\|\|conversationOrb\)/);
 assert.match(stack,/const noWebPhotos=[^\n]+\|\|localIdentity/);
 assert.match(stack,/const imageUrl=localIdentity\?null:/);
 assert.match(stack,/const actAllowed=!localIdentity&&/);
 for(const home of [guest,member]){
  assert.ok(home.indexOf("if(hudHudOrbMovementIntent(text)&&fusionPort.current?.(text))")<home.indexOf("const spaceRequest=nasaQuestionFollowup(text)"));
  assert.match(home,/onOrbMovementReply=\{answer=>inPlace\.reply\(\{answer\}\)\}/);
 }
 assert.match(caption,/if\(hudHudOrbMovementIntent\(full\)\)\{[\s\S]*?setTimeout\(flush,1250\)/);
 assert.match(member,/if\(hudHudOrbMovementIntent\(words\)&&answerCurrent\(words\)\)return/);
 assert.match(stack,/!speaking&&!storyboard\?\.playing&&!preparing&&!voicePending&&!welcomeActive/);
 const transport=read("app/lib/use-hudhud-orb-presentation.ts");
 assert.match(transport,/function releaseFlight\(directed=false\)/);
 const release=transport.slice(transport.indexOf(" function releaseFlight("),transport.indexOf(" return {mode:current,tap,suspend,releaseFlight}"));
 assert.match(release,/directed&&current==="listening"/);
 assert.doesNotMatch(release,/toggle\?\.\(|release\?\.\(|listen\?\.\(/);
});

test("addressed upper/lower instructions are parsed before general chat, including the exact reported failure",()=>{
 for(const text of ["you move to the top","HudHud, can you move to the top?","could you please fly to the upper panel?","move up","move the orb to the top of the screen","I want you to stay at the top","come up","you can move to the top of the screen","move yourself into the upper pane"])assert.equal(hudHudOrbMovementIntent(text),"top",text);
 for(const text of ["you move to the bottom","go down","would you move to the lower screen?","fly down below","stay in the bottom panel","move the orb to the bottom of the screen"])assert.equal(hudHudOrbMovementIntent(text),"bottom",text);
 for(const text of ["can you explain how you can move to the top?","move the chat to the top","go to the top results","tell me about the top of the screen","he said you move to the top","move to the top but stay here","do not move to the top","move to the top of Mount Everest","what is at the bottom?"])assert.equal(hudHudOrbMovementIntent(text),null,text);
 assert.equal(hudHudOrbMovementIntent("Can you move around?"),"roam");
 assert.match(hudHudMovementAcknowledgment("top"),/upper area/);
 assert.match(hudHudMovementAcknowledgment("bottom"),/lower area/);
});
test("directed travel actually reaches and stays in the requested physical pane",()=>{
 for(const hz of [30,60,120]){
  for(const swapped of [false,true]){
   const layout=swapped?{...space,upper:space.lower,lower:space.upper}:space;
   const f=new HudHudFlight(layout,{x:.5,y:.78});
   f.setMovement("top",layout);assert.equal(f.anchor,null);
   for(let i=0;i<hz*10;i++){const prior={...f.p};f.step(1/hz,{...layout,active:true,photo:true});assert.ok(Math.hypot(f.p.x-prior.x,f.p.y-prior.y)<20,"continuous flight");if(i>hz*5)assert.ok(f.p.y<300,"stay in physical top");}
   f.setMovement("bottom",layout);
   for(let i=0;i<hz*10;i++){f.step(1/hz,{...layout,active:true});if(i>hz*5)assert.ok(f.p.y>340,"stay in physical bottom");}
   f.setMovement("roam",layout);assert.equal(f.movement,"roam");
  }
 }
});
test("respect the visible area, avoid photo center and recompute when viewport or panels change",()=>{
 const f=new HudHudFlight(space,{x:.5,y:.8});
 const obstacle={left:85,right:305,top:25,bottom:290};
 const blocked={...space,blocked:[obstacle]};
 f.setMovement("top",blocked);
 for(let i=0;i<600;i++)f.step(1/60,blocked);
 assert.ok(f.p.y<300);assert.ok(f.p.x<85||f.p.x>305||f.p.y<25||f.p.y>290);
 const hidden={...blocked,visible:{...bounds,top:330}};
 for(let i=0;i<600;i++)f.step(1/60,hidden);
 assert.ok(f.p.y>=330);
 for(let i=0;i<600;i++)f.step(1/60,blocked);
 assert.ok(f.p.y<300);
});

test("expanded spatial vocabulary distinguishes corners, sides, center, relative movement and clearance",()=>{
 const cases=[
 ["HudHud, move to the top left corner","top-left"],["can you fly to the upper-right corner?","top-right"],["stay in the lower left of the screen","bottom-left"],["go to the bottom right corner","bottom-right"],
 ["you move to the left","left"],["please move yourself to the right side","right"],["come back to the middle","center"],["go to the center of the screen","center"],
 ["move a little higher","nudge-up"],["move down a bit","nudge-down"],["shift slightly left","nudge-left"],["could you move a little to the right?","nudge-right"],
 ["move out of the way","edge"],["move away from the captions","edge"],["give the picture some room","edge"],["freeze","fixed"],["stay put","fixed"],["stay close","nearby"],["keep moving","roam"]
 ];
 for(const [phrase,expected] of cases)assert.equal(hudHudOrbMovementIntent(phrase),expected,phrase);
 for(const phrase of ["move the chat to the left","go to the right restaurant","top left image","move my car a little higher","can you explain how to move left?","he said move to the center","move to the left but stay at the bottom","play the video in the upper right corner"])assert.equal(hudHudOrbMovementIntent(phrase),null,phrase);
 for(const [,mode] of cases)assert.ok(hudHudMovementAcknowledgment(mode).length>10);
});
test("orb navigates to each actual screen quadrant and stays there without teleporting",()=>{
 const placements=[["top-left",p=>p.x<195&&p.y<315],["top-right",p=>p.x>195&&p.y<315],["bottom-left",p=>p.x<195&&p.y>325],["bottom-right",p=>p.x>195&&p.y>325],["left",p=>p.x<195],["right",p=>p.x>195],["center",p=>Math.abs(p.x-195)<10&&Math.abs(p.y-320)<10]];
 for(const hz of [30,60,120]){
  const flight=new HudHudFlight(space,{x:.5,y:.5});
  for(const [mode,valid] of placements){
   flight.setMovement(mode,space);
   for(let i=0;i<7*hz;i++){const prior={...flight.p};flight.step(1/hz,space);assert.ok(Math.hypot(flight.p.x-prior.x,flight.p.y-prior.y)<20);}
   assert.ok(valid(flight.p),mode+" "+JSON.stringify(flight.p));
  }
 }
});
test("small nudges use a bounded offset and remain fixed; clearance chooses a safe edge",()=>{
 const f=new HudHudFlight(space,{x:.5,y:.25});
 const initial={...f.p};
 f.setMovement("nudge-right",space);assert.equal(f.movement,"fixed");
 for(let i=0;i<400;i++)f.step(1/60,space);
 assert.ok(f.p.x-initial.x>=25&&f.p.x-initial.x<=60);assert.ok(Math.abs(f.p.y-initial.y)<3);
 const right={...f.p};f.setMovement("nudge-down",space);
 for(let i=0;i<400;i++)f.step(1/60,space);
 assert.ok(f.p.y-right.y>=25&&f.p.y-right.y<=60);assert.ok(Math.abs(f.p.x-right.x)<3);
 const blocked={...space,blocked:[{left:70,right:320,top:45,bottom:595}]};
 f.setMovement("edge",blocked);
 for(let i=0;i<600;i++)f.step(1/60,blocked);
 assert.ok(f.p.x<70||f.p.x>320||f.p.y<45||f.p.y>595);
});
