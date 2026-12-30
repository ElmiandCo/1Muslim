import "./hudhud-home-conversation.test.mjs";
import "./hudhud-usage-rewards.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudSmartSpeechPlan,hudHudLatestVoiceIntent,hudHudBriefSocialTurn} from "../app/lib/hudhud-smart-speech.mjs";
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
test("ordinary Home's audio offer waits four seconds after entry; real speech interrupts welcome",()=>{
 const member=source("app/search/SearchMemberHome.tsx");
 assert.match(member,/landingSilentUntil=useRef\(Date\.now\(\)\+4000\)/);
 assert.match(member,/landingVoiceInterrupted=useRef\(false\)/);
 const arrival=source("app/search/HudHudArrival.tsx");
 assert.match(arrival,/if\(!entryReady\|\|!owner\)return/);
 assert.match(arrival,/window\.setTimeout\(\(\)=>setVisit\(old=>\(\{\.\.\.old,ready:true\}\)\),4000\)/);
 assert.match(member,/!entry&&\(!arrival\.offer\|\|!member/);
 assert.match(member,/greet\(false\)/);
 assert.match(member,/Date\.now\(\)<landingSilentUntil\.current/);
 assert.match(member,/if\(greetingGuard\.current\.active\)\{stopAudio\(\);setWelcomeActive\(false\)\}/);
 assert.doesNotMatch(member,/setTimeout\(greet,/);
 assert.doesNotMatch(source("app/search/SearchGuestHudHudHome.tsx"),/setTimeout\(\(\)=>welcome\(\)/);
 assert.match(member,/\(!entry&&landingVoiceInterrupted\.current\)\|\|speechTranscribing\.current/);
 assert.match(member,/landingVoiceInterrupted\.current=true/);
 assert.doesNotMatch(member,/hudHudBackchannelCue\(/);
});
test("one mic continues a long turn; only deliberate end-of-thought auto-submits",()=>{
 const member=source("app/search/SearchMemberHome.tsx");
 const guest=source("app/lib/use-hudhud-guest-voice-caption.ts");
 assert.match(member,/unfinishedVoice=useRef\(""\)/);
 assert.match(member,/const deferBrowserChunk=\(\)=>/);
 assert.match(member,/setSearch\(correctedPreview\)/);
 assert.match(member,/const review=hudHudVoiceSearchReview\(snapshot,pendingSearchReview.current,searchHabit.current\)/);
 // The long-turn guard still rejects unfinished requests. Only the exact
 // first-party reply matcher can take the separate local conversation lane.
 assert.match(member,/const local=fastLocalTurn\(snapshot\);/);
 assert.match(member,/if\(!local&&!plan\.autoSubmit&&review\.kind==="pass"&&!conversationTurn\(snapshot\)&&!\(pendingAssistantOffer\.current&&hudHudChoiceReply\(snapshot\)\)\)return/);
 assert.match(member,/const fastLocalTurn=\(words:string\)=>[^\n]+&&shortLocalVoiceTurn\(words\);/);
 assert.match(member,/if\(local&&\(!micEnabledByTap\.current\|\|!fastLocalTurn\(snapshot\)\)\)return/);
 assert.match(member,/local\?HUDHUD_LOCAL_VOICE_FALLBACK_MS:plan\.silenceMs/);
 assert.match(guest,/const localAllowed=\(\)=>fastLocal\.current&&!spoken\.current&&!quranOpen\.current&&!followup\.current&&!pendingSearch\.current&&!pendingVisual\.current;/);
 assert.match(member,/plan\.silenceMs\+\(allFinal\?0:500\)/);
 assert.match(guest,/rec\.continuous=true/);
 assert.match(guest,/unfinishedVoice\.current=full/);
 assert.match(guest,/if\(!smart\.autoSubmit\)\{pending=null/);
 assert.match(guest,/smart\.silenceMs\+\(stable\?0:500\)/);
 assert.match(guest,/callbacks\.current\.onPreview\?\.\(hudHudVoiceLiveDraft\(full\)\)/);
});
test("concise public discovery and full private-in-session HudHud context are separate",()=>{
 const member=source("app/search/SearchMemberHome.tsx");
 const guest=source("app/search/SearchGuestHudHudHome.tsx");
 const stage=source("app/profile/ProfileImmersiveStage.tsx");
 assert.match(member,/setRequest\(\{query:shortQuery,voiceContext:resolvedPhoto\|\|\(displayTopic&&!turn\.photoReference\?question:undefined\)/);
 assert.match(member,/const resolvedPhoto=homePhotoRequest\(turn\)/);
 assert.match(member,/if\(mode!=="chat"&&!turn\.photoReference\)void prefetchMemberResults\(shortQuery\)/);
 assert.match(stage,/const voiceMessage=request\.voiceContext\?\.trim\(\)\.slice\(0,1800\)\|\|q/);
 assert.match(stage,/request\.turn\?homeAskPayload\(request\.turn,q,hudHudResponseLanguage\(\)\)/);
 assert.match(guest,/body:JSON\.stringify\(homeAskPayload\(turn,shortQuery,hudHudResponseLanguage\(\)\)\)/);
 assert.doesNotMatch(guest,/history:\[\]/);
 assert.match(guest,/onVoiceQuestion\?\.\(turn\.photoReference&&!resolvedPhoto\?"":hudHudTitle\(shortQuery\)\)/);
 assert.match(guest,/onPublicSearch\?\.\(turn\.photoReference\?resolvedPhoto\|\|"":shortQuery\)/);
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

test("latest explicitly corrected voice topic replaces old cat in the actual AI request, not just the title",()=>{
 const cases=[
  ["OK can I see photos of a cat Actually I wanna see Egypt","show me photos of Egypt","images of Egypt"],
  ["OK are you able to understand me OK can I see photos of a cat Actually I wanna see Egypt","show me photos of Egypt","images of Egypt"],
  ["I want to see photos of cats. Actually I want to see pictures of Egypt","I want to see pictures of Egypt","images of Egypt"],
  ["Can we see photos of a cat actually can we see images of Egypt","can we see images of Egypt","images of Egypt"],
  ["Show me pictures of horses No wait show me photos of green Lamborghinis","show me photos of green Lamborghinis","images of green Lamborghinis"],
 ];
 for(const [raw,corrected,topic] of cases){
  const plan=hudHudSmartSpeechPlan(raw);
  assert.equal(hudHudLatestVoiceIntent(raw),corrected,raw);
  assert.equal(plan.autoSubmit,true,raw);
  assert.equal(plan.kind,"search",raw);
  assert.equal(plan.topic,topic,raw);
  assert.equal(plan.context,corrected,raw);
  assert.ok(!/photos? of a cat(?:[?.]|\\s|$)/i.test(plan.context),raw);
 }
});
test("ordinary questions with 'actually' are NOT mistaken for a new topic",()=>{
 const raw="Did ancient Egyptians actually worship cats or just respect them?";
 const plan=hudHudSmartSpeechPlan(raw);
 assert.equal(hudHudLatestVoiceIntent(raw),raw);
 assert.equal(plan.context,raw);
 assert.equal(plan.autoSubmit,true);
 assert.equal(hudHudSmartSpeechPlan("Actually I wanna see Egypt").topic,"Egypt");
});
test("a corrected private visual subject never enters a public image query",()=>{
 for(const raw of [
  "Show me photos of my home address",
  "Look up pictures of my password",
  "Can we see photos of a cat actually show me images of my home address",
  "Show me cats. No wait find images of my secret",
 ]){
  const plan=hudHudSmartSpeechPlan(raw);
  assert.equal(plan.autoSubmit,false,raw);
  assert.equal(plan.kind,"wait",raw);
 }
});

test("brief social voice turns use the existing quiet chat lane without public image search",()=>{
 // Entirely synthetic examples: no user's voice, child story, or private
 // transcript is embedded in regression fixtures.
 for(const utterance of [
  "Look, I earned a certificate",
  "For practicing violin",
  "And being patient",
  "Pretty exciting",
  "I'm proud of my progress",
  "She kept practicing every day",
  "I learned to be patient",
  "We played table tennis"
 ]){
  assert.equal(hudHudBriefSocialTurn(utterance),true,utterance);
  const plan=hudHudSmartSpeechPlan(utterance);
  assert.equal(plan.kind,"chat",utterance);
  assert.equal(plan.autoSubmit,true,utterance);
  assert.equal(plan.context,utterance,utterance);
  assert.equal(plan.topic,"",utterance);
  assert.ok(plan.silenceMs>=2100,utterance);
 }
});
test("thinking noises, uncertain clauses, controls, private data and requests stay out of social chat",()=>{
 for(const utterance of [
  "mm-hmm","okay","uh huh","wait wait","stop right there",
  "I earned","I earned a","I learned I","I played soccer in","I was watching a video",
  "I got a certificate but","Show me a kite","I got my password",
  "Are you listening?"
 ]){
  assert.equal(hudHudBriefSocialTurn(utterance),false,utterance);
  assert.notEqual(hudHudSmartSpeechPlan(utterance).kind==="chat"&&
   hudHudSmartSpeechPlan(utterance).autoSubmit,true,utterance);
 }
});
