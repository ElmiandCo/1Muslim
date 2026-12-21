import test from "node:test";
import assert from "node:assert/strict";
import {
 createHudHudVoiceTurnCoordinator,hudHudProvisionalVisualSubject
} from "../app/lib/hudhud-voice-turn-coordinator.ts";

test("Higgs → wait → live new-topic previews → exactly one new search",()=>{
 const engine=createHudHudVoiceTurnCoordinator();
 const prior=engine.currentGeneration();
 const stop=engine.receive({id:"interrupt-1",text:"Wait wait wait",final:true});
 assert.equal(stop.kind,"interrupt");
 assert.equal(engine.isCurrentGeneration(prior),false);
 const preview=engine.receive({id:"new-topic",text:"Now show me photos of Jupiter",final:false});
 assert.equal(preview.kind,"preview");
 assert.equal(preview.query,"show me photos of Jupiter");
 assert.equal(preview.mediaSubject,"Jupiter");
 const submitted=engine.receive({id:"new-topic",text:"Now show me photos of Jupiter",final:true});
 assert.equal(submitted.kind,"submit");
 assert.equal(submitted.query,"show me photos of Jupiter");
 assert.equal(submitted.cancelPrevious,true);
 assert.equal(engine.isCurrentGeneration(preview.generation),false);
 assert.equal(engine.receive({id:"new-topic",text:"Now show me photos of Jupiter",final:true}).kind,"ignore");
 assert.equal(engine.submitAfterSilence("new-topic").kind,"ignore");
 assert.equal(engine.receive({id:"manual-submit",text:"Submit this",final:true}).kind,"ignore");
});
test("explicit submit this commits the uncommitted reviewed draft, once",()=>{
 const engine=createHudHudVoiceTurnCoordinator({autoSubmit:false});
 const pending=engine.receive({id:"image-request",text:"I want pictures of cats",final:true});
 assert.equal(pending.kind,"ready");
 assert.equal(pending.query,"show me pictures of cats");
 const submission=engine.receive({id:"submit-command",text:"HudHud submit this",final:true});
 assert.equal(submission.kind,"submit");
 assert.equal(submission.query,"show me pictures of cats");
 assert.equal(engine.receive({id:"submit-command",text:"HudHud submit this",final:true}).kind,"ignore");
 assert.equal(engine.receive({id:"submit-command-again",text:"Submit this",final:true}).kind,"ignore");
});
test("silence fallback commits one valid interim request when WebKit never finalizes",()=>{
 const engine=createHudHudVoiceTurnCoordinator();
 assert.equal(engine.receive({id:"safari-1",text:"Show me images of the moon",final:false}).kind,"preview");
 const first=engine.submitAfterSilence("safari-1");
 assert.equal(first.kind,"submit");
 assert.equal(first.query,"Show me images of the moon");
 assert.equal(engine.submitAfterSilence("safari-1").kind,"ignore");
 assert.equal(engine.receive({id:"safari-1",text:"Show me images of the moon",final:true}).kind,"ignore");
});
test("revised interim topic invalidates prior media epoch before sending",()=>{
 const engine=createHudHudVoiceTurnCoordinator();
 const first=engine.receive({id:"turn",text:"Show me pictures of hyenas",final:false});
 const correction=engine.receive({id:"turn",text:"Actually show me pictures of elephants",final:false});
 assert.equal(correction.kind,"preview");
 assert.equal(correction.mediaSubject,"elephants");
 assert.equal(engine.isCurrentGeneration(first.generation),false);
 const sent=engine.receive({id:"turn",text:"Actually show me pictures of elephants",final:true});
 assert.equal(sent.kind,"submit");
 assert.equal(sent.query,"show me pictures of elephants");
});
test("wake words interrupt without opening a paid search or zombie draft",()=>{
 const engine=createHudHudVoiceTurnCoordinator({autoSubmit:false});
 engine.receive({id:"a",text:"Show me photos of Cheetahs",final:false});
 assert.equal(engine.receive({id:"b",text:"Hey hey hey",final:true}).kind,"interrupt");
 assert.equal(engine.receive({id:"c",text:"Submit this",final:true}).kind,"ignore");
 assert.equal(engine.receive({id:"d",text:"What is the Higgs boson",final:true}).kind,"ready");
 const slide=engine.receive({id:"e",text:"Next slide",final:true});
 assert.equal(slide.kind,"slide");
 assert.equal(slide.step,1);
});
test("unrelated narration or private details never generate provisional image hints",()=>{
 const engine=createHudHudVoiceTurnCoordinator();
 assert.equal(engine.receive({id:"x",text:"I was just thinking about the weather",final:true}).kind,"ignore");
 const a=engine.receive({id:"z",text:"What is quantum gravity",final:false});
 const b=engine.receive({id:"z",text:"What is quantum gravity",final:false});
 assert.equal(a.generation,b.generation);
 for(const text of [
  "show me photos of my child","show me pictures of my spouse",
  "show me images of patient records","show me photos of john@example.com",
  "show me photos of account 123456789","show me pictures of my address"
 ]){
  assert.equal(hudHudProvisionalVisualSubject(text),null,text);
 }
 assert.equal(hudHudProvisionalVisualSubject("show me photographs of the moon"),"photographs of the moon");
 assert.equal(hudHudProvisionalVisualSubject("show me photos of black holes"),"black holes");
 assert.equal(hudHudProvisionalVisualSubject("show me images of giraffes"),"giraffes");
});
test("finalized new query wins over old topic; same words can be asked in a new turn",()=>{
 const engine=createHudHudVoiceTurnCoordinator();
 const a=engine.receive({id:"t1",text:"What is the Higgs boson?",final:true});
 const b=engine.receive({id:"t2",text:"Forget the Higgs boson. Now show me pictures of Saturn",final:true});
 assert.equal(a.kind,"submit");
 assert.equal(b.kind,"submit");
 assert.equal(b.query,"show me pictures of Saturn");
 assert.equal(engine.isCurrentGeneration(a.generation),false);
 const c=engine.receive({id:"t3",text:"Now show me pictures of Saturn",final:true});
 assert.equal(c.kind,"submit");
});
test("clearing a session invalidates old callbacks and leaves no pending data",()=>{
 const engine=createHudHudVoiceTurnCoordinator({autoSubmit:false});
 const preview=engine.receive({id:"u1",text:"Show me photos of whales",final:false});
 engine.reset();
 assert.equal(engine.isCurrentGeneration(preview.generation),false);
 assert.equal(engine.submitAfterSilence("u1").kind,"ignore");
 assert.equal(engine.receive({id:"u2",text:"Submit this",final:true}).kind,"ignore");
});

test("late ASR final from abandoned Higgs request cannot replace newer topic",()=>{
 const engine=createHudHudVoiceTurnCoordinator();
 const first=engine.receive({id:"old-topic",text:"Show me photos of Higgs boson",final:false});
 const next=engine.receive({id:"new-topic",text:"Show me pictures of whales",final:false});
 assert.equal(first.kind,"preview");
 assert.equal(next.kind,"preview");
 assert.equal(engine.receive({id:"old-topic",text:"Show me photos of Higgs boson",final:true}).kind,"ignore");
 const accepted=engine.receive({id:"new-topic",text:"Show me pictures of whales",final:true});
 assert.equal(accepted.kind,"submit");
 assert.equal(accepted.query,"Show me pictures of whales");
});
test("a late final cannot re-open a draft after the owner explicitly says submit this",()=>{
 const engine=createHudHudVoiceTurnCoordinator({autoSubmit:false});
 assert.equal(engine.receive({id:"draft",text:"Show me photos of Jupiter",final:false}).kind,"preview");
 assert.equal(engine.receive({id:"submit",text:"Submit this",final:true}).kind,"submit");
 assert.equal(engine.receive({id:"draft",text:"Show me photos of Jupiter",final:true}).kind,"ignore");
});
test("duplicate wake/control results do not retrigger a stop or consume a turn",()=>{
 const engine=createHudHudVoiceTurnCoordinator();
 const stop=engine.receive({id:"w1",text:"wait wait",final:false});
 const repeat=engine.receive({id:"w1",text:"wait wait",final:true});
 assert.equal(stop.kind,"interrupt");
 assert.equal(repeat.kind,"ignore");
 assert.equal(engine.isCurrentGeneration(stop.generation),true);
 const newQuery=engine.receive({id:"w1",text:"wait wait, show me photos of the moon",final:true});
 assert.equal(newQuery.kind,"submit");
 assert.equal(newQuery.query,"show me photos of the moon");
});
