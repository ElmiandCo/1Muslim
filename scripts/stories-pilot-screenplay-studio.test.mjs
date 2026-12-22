import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareStudioScreenplay,parseStudioScreenplay,applyStudioScreenplay,undoStudioScreenplay,readStudioSupport} from '../app/search/stories-screenplay-draft.mjs';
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
 assert.throws(()=>undoStudioScreenplay({...applied.project},applied,true),/stale/);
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
