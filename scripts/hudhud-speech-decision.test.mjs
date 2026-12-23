import assert from "node:assert/strict";
import test from "node:test";
import {hudHudSpeechDecision} from "../app/lib/hudhud-speech-decision.ts";

test("explicit enough ends the presentation without creating a search",()=>{
 for(const said of ["Okay that's enough","that's enough","end the presentation","stop explaining","you can stop now"]){
  assert.deepEqual(hudHudSpeechDecision(said),{kind:"end",query:""});
 }
});
test("interjections are not submitted",()=>{
 for(const said of ["mm hmm","uh","yes","right","okay"])
  assert.equal(hudHudSpeechDecision(said).kind,"idle");
});
test("pause is different from reset; slides remain local controls",()=>{
 assert.equal(hudHudSpeechDecision("wait wait").kind,"pause");
 assert.deepEqual(hudHudSpeechDecision("go back"),{kind:"slide",query:"",step:-1});
});
test("personal conversations never become search requests",()=>{
 const said="I'm feeling lonely and I need to talk to someone tonight";
 assert.deepEqual(hudHudSpeechDecision(said),{kind:"chat",query:said});
});
test("real questions become search only at utterance completion",()=>{
 const decision=hudHudSpeechDecision("What is the Higgs boson?");
 assert.equal(decision.kind,"search");
 assert.match(decision.query,/Higgs boson/);
});
test("thoughtful statements can be answered directly in chat",()=>{
 const said="I have been trying to understand my purpose for a long time";
 assert.equal(hudHudSpeechDecision(said).kind,"chat");
});
test("never infer empty requests",()=>{
 assert.equal(hudHudSpeechDecision("").kind,"idle");
});

test("brief social speech should submit conversational replies but never synthesize a web search",()=>{
 for(const utterance of [
  "Look, I earned a certificate",
  "For practicing violin",
  "And being patient",
  "Pretty exciting",
  "I'm proud of my progress",
  "She kept practicing every day"
 ]){
  const actual=hudHudSpeechDecision(utterance);
  assert.deepEqual(actual,{kind:"chat",query:utterance},utterance);
 }
 for(const utterance of ["mm-hmm","okay","I earned","I earned a","I learned I","stop right there"]){
  assert.notEqual(hudHudSpeechDecision(utterance).kind,"chat",utterance);
 }
});
