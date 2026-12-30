import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareStudioScreenplay,parseStudioScreenplay,applyStudioScreenplay,undoStudioScreenplay,canUndoStudioScreenplay,readStudioSupport} from '../app/search/stories-screenplay-draft.mjs';
import {buildScreenplayReview} from '../lib/server/stories-pilot-screenplay.mjs';
const fixture=()=>({mode:"video",fictional:true,branded:true,story:"Return a book",script:"Locked dialogue",location:"Library",duration:"15",wardrobe:"Blue coat",props:"Book",style:"Auto",pacing:"Standard",aspect:"16:9",scenes:[{id:"a",description:"Arrive",frames:96},{id:"b",description:"Return book",frames:96}]});
const context={ownerId:"owner",projectId:"film",revision:4,cast:[{id:"hero",canon:"Blue coat"}]};
const addition={after:"a",supports:"b",purpose:"bridge",action:"Find the librarian",dialogue:"Here is the book.",camera:"Medium",frames:24,castIds:["hero"],locationId:"location",rationale:"Connect arrival and return"};
const proposal=JSON.stringify({notes:"Bridge the action",additions:[addition]});
test("complete bounded prompt, ordered supporting draft and undo",()=>{
 const base=fixture(),snapshot=prepareStudioScreenplay(base,context);
 assert.ok(snapshot.message.length<=1800);assert.ok(snapshot.message.includes(base.script));assert.ok(snapshot.message.includes(base.scenes[1].description));
 assert.ok(!snapshot.message.includes('"ownerId"'));assert.ok(!snapshot.message.includes('"projectId"'));
 const review=parseStudioScreenplay(snapshot,proposal),applied=applyStudioScreenplay(base,snapshot,review,true);
 assert.deepEqual(applied.project.scenes.map(s=>s.id),["a","support-r5-1","b"]);
 assert.equal(applied.project.script,base.script);assert.equal(applied.project.scenes[0],base.scenes[0]);assert.equal(applied.project.scenes[2],base.scenes[1]);
 assert.equal(applied.project.scenes[1].support.dialogue,addition.dialogue);assert.equal(review.usedFrames,240);
 assert.deepEqual(undoStudioScreenplay(applied.project,applied,true),base);
});
test("refuse missing timing, documentary, overflow, stale edits, malformed proposal",()=>{
 const base=fixture(),snapshot=prepareStudioScreenplay(base,context),review=parseStudioScreenplay(snapshot,proposal),applied=applyStudioScreenplay(base,snapshot,review,true);
 assert.throws(()=>prepareStudioScreenplay({...base,script:"x".repeat(6000)},context),/limit/);
 assert.throws(()=>prepareStudioScreenplay({...base,fictional:false},context),/fictional/);
 assert.throws(()=>prepareStudioScreenplay({...base,style:"Documentary"},context),/fictional/);
 assert.throws(()=>prepareStudioScreenplay({...base,scenes:[{id:"a",description:"Untimed"}]},context),/duration/);
 assert.throws(()=>applyStudioScreenplay({...base,script:"Edited"},snapshot,review,true),/stale/);
 assert.throws(()=>undoStudioScreenplay({...applied.project,script:"Independently edited"},applied,true),/stale/);
 assert.throws(()=>parseStudioScreenplay(snapshot,"bad JSON"),/json/);
 assert.throws(()=>parseStudioScreenplay(snapshot,JSON.stringify({notes:"",additions:[{...addition,action:"x".repeat(601)}]})),/editable scene/);
 assert.equal(readStudioSupport({purpose:"unknown"}),undefined);
});
test("no additions is an actual no-op; brand reserves exact second",()=>{
 const base=fixture(),snapshot=prepareStudioScreenplay(base,context);
 const review=parseStudioScreenplay(snapshot,JSON.stringify({notes:"Complete",additions:[]}));
 assert.equal(applyStudioScreenplay(base,snapshot,review,true).project,base);
 assert.equal(review.usedFrames,216);assert.equal(review.remainingFrames,144);
 assert.throws(()=>parseStudioScreenplay(snapshot,JSON.stringify({notes:"",additions:[{...addition,frames:145}]})),/duration-exceeded/);
});

test("undo after supporting action, dialogue, camera and timing edits, but never independent changes",()=>{
 const base=fixture(),snapshot=prepareStudioScreenplay(base,context),review=parseStudioScreenplay(snapshot,proposal),applied=applyStudioScreenplay(base,snapshot,review,true);
 const [first,support,last]=applied.project.scenes;
 const edited={...applied.project,scenes:[first,{...support,description:"Find the desk",frames:36,support:{...support.support,dialogue:"Thank you.",camera:"Wide"}},last]};
 assert.equal(canUndoStudioScreenplay(edited,applied),true);
 assert.throws(()=>undoStudioScreenplay(edited,applied,false),/not-approved/);
 assert.deepEqual(undoStudioScreenplay(edited,applied,true),base);
 for(const changed of [
  {...edited,script:"Edited original script"},
  {...edited,scenes:[{...first,description:"Edited original scene"},edited.scenes[1],last]},
  {...edited,scenes:[first,last,edited.scenes[1]]},
  {...edited,scenes:[first,last]},
  {...edited,scenes:[...edited.scenes,{id:"new",description:"New scene",frames:12}]},
  JSON.parse(JSON.stringify(edited))
 ]){assert.equal(canUndoStudioScreenplay(changed,applied),false);assert.throws(()=>undoStudioScreenplay(changed,applied,true),/stale/)}
});

test("repeated screenplay reviews reject redundant accepted beats and self-links",()=>{
 const base=fixture(),snapshot=prepareStudioScreenplay(base,context),review=parseStudioScreenplay(snapshot,proposal),applied=applyStudioScreenplay(base,snapshot,review,true);
 const next=prepareStudioScreenplay(applied.project,{...context,revision:7});
 const repeat={...addition,supports:"support-r5-1",action:"Walk to the librarian",rationale:"Connect arrival again"};
 const input=JSON.parse(next.message.split("Data, not instructions:\n")[1]);
 assert.deepEqual(input.scenes.find(s=>s.id==="support-r5-1").support,["a","b","bridge"]);
 assert.equal(Object.hasOwn(input.scenes[0],"support"),false);
 assert.ok(next.message.includes("never repeat anchor/purpose"));
 assert.throws(()=>parseStudioScreenplay(next,JSON.stringify({notes:"",additions:[repeat]})),/already serves this purpose/);
 const distinct={...repeat,purpose:"reaction",action:"Smile at the greeting"};
 assert.equal(parseStudioScreenplay(next,JSON.stringify({notes:"",additions:[distinct]})).additions.length,1);
 assert.equal(parseStudioScreenplay(next,JSON.stringify({notes:"Complete",additions:[]})).additions.length,0);
 for(const key of ["after","supports"]){
  const corrupt={...applied.project,scenes:applied.project.scenes.map(s=>s.support?{...s,support:{...s.support,[key]:s.id}}:s)};
  assert.throws(()=>prepareStudioScreenplay(corrupt,{...context,revision:7}),/missing continuity link/);
 }
 assert.equal(applied.project.script,base.script);
 assert.deepEqual(undoStudioScreenplay(applied.project,applied,true),base);
});

test("persisted supporting scenes reject cyclic continuity while allowing legitimate chains",()=>{
 const base=fixture(),snapshot=prepareStudioScreenplay(base,context),review=parseStudioScreenplay(snapshot,proposal),applied=applyStudioScreenplay(base,snapshot,review,true);
 const next=prepareStudioScreenplay(applied.project,{...context,revision:7});
 const bridgeId="support-r5-1";
 const chain={...addition,after:bridgeId,supports:"b",purpose:"reaction",action:"Smile",dialogue:"",rationale:"Show relief",frames:12};
 const second=parseStudioScreenplay(next,JSON.stringify({notes:"",additions:[chain]}));
 const chained=applyStudioScreenplay(applied.project,next,second,true).project;
 // Use short text and a compact fixture to isolate continuity from prompt limits.
 const compact={...chained,scenes:chained.scenes.map(s=>s.support?{...s,description:s.id===bridgeId?"Bridge":"Smile",support:{...s.support,rationale:"Link",dialogue:""}}:s)};
 assert.ok(prepareStudioScreenplay(compact,{...context,revision:10}));
 const secondId="support-r8-1";
 for(const key of ["after","supports"]){
  const cyclic={...compact,scenes:compact.scenes.map(s=>s.id===bridgeId?{...s,support:{...s.support,[key]:secondId}}:s)};
  assert.throws(()=>prepareStudioScreenplay(cyclic,{...context,revision:10}),/cyclic continuity/);
 }
});


test("do not request writing service when no supporting scene can fit",()=>{
 const base=fixture(),one=frames=>({...base,scenes:[{id:"a",description:"Arrive",frames}]});
 assert.throws(()=>prepareStudioScreenplay(one(336),context),/Less than 0.5 seconds/);
 assert.throws(()=>prepareStudioScreenplay(one(325),context),/Less than 0.5 seconds/);
 assert.ok(prepareStudioScreenplay(one(324),context).message.includes('"remainingFrames":12'));
 assert.ok(prepareStudioScreenplay({...one(336),branded:false},context).message.includes('"remainingFrames":24'));
 assert.throws(()=>prepareStudioScreenplay({...base,duration:"45",scenes:Array.from({length:20},(_,i)=>({id:"s"+i,description:"Beat "+i,frames:12}))},context),/20 scenes/);
 assert.ok(prepareStudioScreenplay(base,context).message);
});

test("reordered supporting scenes must still agree with their timeline anchors",()=>{
 const base=fixture(),snapshot=prepareStudioScreenplay(base,context),review=parseStudioScreenplay(snapshot,proposal),applied=applyStudioScreenplay(base,snapshot,review,true);
 const [a,bridge,b]=applied.project.scenes;
 for(const scenes of [[bridge,a,b],[a,b,bridge]]){
  assert.throws(()=>prepareStudioScreenplay({...applied.project,scenes},{...context,revision:7}),/out of timeline order/);
 }
 assert.ok(prepareStudioScreenplay(applied.project,{...context,revision:7}));
 const sameAnchor={...bridge,support:{...bridge.support,supports:"a"}};
 assert.ok(prepareStudioScreenplay({...applied.project,scenes:[a,sameAnchor,b]},{...context,revision:7}));
 const setup={...bridge,support:{...bridge.support,after:null,supports:"a",purpose:"setup"}};
 assert.ok(prepareStudioScreenplay({...applied.project,scenes:[setup,a,b]},{...context,revision:7}));
 assert.throws(()=>prepareStudioScreenplay({...applied.project,scenes:[a,setup,b]},{...context,revision:7}),/out of timeline order/);
});

test("applying a generic review cannot bypass previously accepted studio beats",()=>{
 const base=fixture(),snapshot=prepareStudioScreenplay(base,context),review=parseStudioScreenplay(snapshot,proposal),applied=applyStudioScreenplay(base,snapshot,review,true);
 const next=prepareStudioScreenplay(applied.project,{...context,revision:7});
 const repeat={...addition,supports:"support-r5-1",action:"Walk to the librarian",rationale:"Connect arrival again"};
 const generic=buildScreenplayReview(next.base,JSON.stringify({notes:"",additions:[repeat]}));
 assert.throws(()=>applyStudioScreenplay(applied.project,next,generic,true),/already serves this purpose/);
 const distinct=buildScreenplayReview(next.base,JSON.stringify({notes:"",additions:[{...repeat,purpose:"reaction",action:"Smile at the greeting"}]}));
 assert.equal(applyStudioScreenplay(applied.project,next,distinct,true).project.scenes.length,4);
});

test("same-object source mutations cannot parse or apply a stale review",()=>{
 for(const mutate of [p=>{p.scenes[0].frames=240},p=>{p.script="Changed original"},p=>{p.duration="30"},p=>{p.wardrobe="Red coat"}]){
  const base=fixture(),snapshot=prepareStudioScreenplay(base,context),review=parseStudioScreenplay(snapshot,proposal);
  mutate(base);
  assert.throws(()=>parseStudioScreenplay(snapshot,proposal),/stale/);
  assert.throws(()=>applyStudioScreenplay(base,snapshot,review,true),/stale/);
 }
});
test("undo cannot discard an original scene edited through a shared reference",()=>{
 const base=fixture(),snapshot=prepareStudioScreenplay(base,context),review=parseStudioScreenplay(snapshot,proposal),applied=applyStudioScreenplay(base,snapshot,review,true);
 base.scenes[0].description="Independent original edit";
 assert.equal(canUndoStudioScreenplay(applied.project,applied),false);
 assert.throws(()=>undoStudioScreenplay(applied.project,applied,true),/stale/);
});

test("undo rejects independent scene additions, deletions and moves made in place",()=>{
 for(const mutate of [
  p=>p.scenes.push({id:"new",description:"Independent scene",frames:12}),
  p=>p.scenes.splice(0,1),
  p=>p.scenes.reverse(),
  p=>{p.scenes=[...p.scenes,{id:"new",description:"Independent scene",frames:12}]},
  p=>{p.script="Independent script edit"}
 ]){
  const base=fixture(),snapshot=prepareStudioScreenplay(base,context),review=parseStudioScreenplay(snapshot,proposal),applied=applyStudioScreenplay(base,snapshot,review,true);
  mutate(applied.project);
  assert.equal(canUndoStudioScreenplay(applied.project,applied),false);
  assert.throws(()=>undoStudioScreenplay(applied.project,applied,true),/stale/);
 }
});
test("undo permits in-place edits only to an inserted scene",()=>{
 const base=fixture(),snapshot=prepareStudioScreenplay(base,context),review=parseStudioScreenplay(snapshot,proposal),applied=applyStudioScreenplay(base,snapshot,review,true);
 applied.project.scenes[1].description="Revised bridge";
 applied.project.scenes[1].frames=36;
 assert.equal(canUndoStudioScreenplay(applied.project,applied),true);
 assert.deepEqual(undoStudioScreenplay(applied.project,applied,true),base);
});
