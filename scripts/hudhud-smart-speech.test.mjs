import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudSmartSpeechPlan} from "../app/lib/hudhud-smart-speech.mjs";
const source=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("a long narrated question submits its short topic but RETAINS every word for HudHud",()=>{
 const full="Hey HudHud, I was watching a documentary about ancient Egypt, "+
  "and they were talking about how Egyptians treated cats. "+
  "I want to understand whether they actually worshipped cats or just respected them.";
 const p=hudHudSmartSpeechPlan(full);
 assert.equal(p.kind,"search");
 assert.equal(p.autoSubmit,true);
 assert.equal(p.context,full);
 assert.ok(p.silenceMs>=1750);
 assert.match(p.topic,/cats/i);
 assert.match(p.topic,/worshipped/i);
 assert.ok(p.topic.length<=90);
 assert.ok(!p.topic.includes("watching a documentary"));
});
test("one-word topics and explicit requests auto-submit; no forced long query in the bar",()=>{
 for(const [raw,expected] of [
  ["Show me purple fruits","purple fruits"],
  ["I want to know about basketball","basketball"],
  ["Search for gorillas","gorillas"]
 ]){
  const plan=hudHudSmartSpeechPlan(raw);
  assert.equal(plan.kind,"search",raw);
  assert.equal(plan.topic.toLowerCase(),expected,raw);
  assert.equal(plan.context,raw);
  assert.equal(plan.autoSubmit,true);
 }
});
test("natural thinking pauses and open-ended monologues never silently search",()=>{
 for(const raw of [
  "Hello", "Okay", "I was watching a documentary yesterday",
  "Tell me why ancient Egyptians kept cats, but",
  "I want to understand the history, and",
  "I am feeling stressed about",
  "Um, so"
 ]){
  const plan=hudHudSmartSpeechPlan(raw);
  assert.equal(plan.autoSubmit,false,raw);
  assert.equal(plan.kind,"wait",raw);
 }
});
test("private conversations are directed to HudHud chat, not public images or search",()=>{
 for(const raw of [
  "Can we talk about something personal?",
  "I want to know about my bank account",
  "Tell me about my medical records"
 ]){
  const plan=hudHudSmartSpeechPlan(raw);
  assert.equal(plan.kind,"chat",raw);
  assert.equal(plan.autoSubmit,true,raw);
  assert.equal(plan.topic,"",raw);
  assert.equal(plan.context,raw);
 }
});
test("signed-in Home is silent for first four seconds and stops welcome if user talks",()=>{
 const member=source("app/search/SearchMemberHome.tsx");
 assert.match(member,/landingSilentUntil=useRef\(Date\.now\(\)\+4000\)/);
 assert.match(member,/landingVoiceInterrupted=useRef\(false\)/);
 assert.match(member,/setTimeout\(greet,Math\.max\(0,landingSilentUntil\.current-Date\.now\(\)\)\)/);
 assert.match(member,/landingVoiceInterrupted\.current\|\|speechTranscribing\.current/);
 assert.match(member,/landingVoiceInterrupted\.current=true/);
 assert.doesNotMatch(member,/hudHudBackchannelCue\(/);
});
test("one mic continues a long turn; only deliberate end-of-thought auto-submits",()=>{
 const member=source("app/search/SearchMemberHome.tsx");
 const guest=source("app/lib/use-hudhud-guest-voice-caption.ts");
 assert.match(member,/unfinishedVoice=useRef\(""\)/);
 assert.match(member,/const deferBrowserChunk=\(\)=>/);
 assert.match(member,/setSearch\(correctedPreview\)/);
 assert.match(member,/if\(!plan\.autoSubmit\)return/);
 assert.match(member,/plan\.silenceMs\+\(allFinal\?0:500\)/);
 assert.match(guest,/rec\.continuous=true/);
 assert.match(guest,/unfinishedVoice\.current=full/);
 assert.match(guest,/if\(!smart\.autoSubmit\)\{pending=null/);
 assert.match(guest,/smart\.silenceMs\+\(stable\?0:500\)/);
 assert.match(guest,/callbacks\.current\.onPreview\?\.\(smart\.topic\)/);
});
test("concise public discovery and full private-in-session HudHud context are separate",()=>{
 const member=source("app/search/SearchMemberHome.tsx");
 const guest=source("app/search/SearchGuestHudHudHome.tsx");
 const stage=source("app/profile/ProfileImmersiveStage.tsx");
 assert.match(member,/setRequest\(\{query:shortQuery,voiceContext:displayTopic\?question:undefined/);
 assert.match(stage,/const voiceMessage=request\.voiceContext\?\.trim\(\)\.slice\(0,1800\)\|\|q/);
 assert.match(stage,/JSON\.stringify\(\{query:q\.slice\(0,90\),message:voiceMessage,history:previous\}\)/);
 assert.match(guest,/body:JSON\.stringify\(\{message:q\.slice\(0,1800\),query:shortQuery,history:\[\]\}\)/);
 assert.match(guest,/onVoiceQuestion\?\.\(topic\|\|text\)/);
 assert.match(guest,/onOpenResults\(visualQuestion\)/);
});


test("named public Egypt picture requests act without a redundant clarification loop",()=>{
 const complete=[
  "Photos of Egypt",
  "Show me pictures of Egypt",
  "I want to see photos of Egypt",
  "I'm looking for photos of Egypt",
  "Egypt I'm interested in Egypt and photos of Egypt",
  "I'm interested in Egypt. Photos of Egypt",
 ];
 for(const raw of complete){
  const plan=hudHudSmartSpeechPlan(raw);
  assert.equal(plan.autoSubmit,true,raw);
  assert.equal(plan.kind,"search",raw);
  assert.equal(plan.topic,"images of Egypt",raw);
  assert.equal(plan.context,raw,raw);
  assert.ok(plan.silenceMs<2200,raw);
 }
 // Only a final, recognized request is committed by the existing mic gate.
 for(const partial of [
  "Egypt",
  "I'm interested in Egypt",
  "I was reading about Egypt",
  "Photos of Egypt and",
  "I don't want to see photos of Egypt",
  "Show me photos of my password",
  "I want photos of my home address",
 ]) {
  const plan=hudHudSmartSpeechPlan(partial);
  assert.ok(plan.kind!=="search"||plan.topic!=="images of Egypt",partial);
 }
});

test("private photo subjects never fall back into public Search Home",()=>{
 for(const spoken of [
  "Show me photos of my home address",
  "Find pictures of my password",
  "I want images of our bank account",
  "Show photos of my private message",
  "Find images of my secret"
 ]){
  const plan=hudHudSmartSpeechPlan(spoken);
  assert.equal(plan.autoSubmit,false,spoken);
  assert.equal(plan.kind,"wait",spoken);
 }
});
