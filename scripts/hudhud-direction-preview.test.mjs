import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
import {hudHudDirectionScene,hudHudDirectionRequest,hudHudDirectionBeat,HUDHUD_DIRECTION_PREVIEW_MS} from "../app/lib/hudhud-direction-intent.mjs";

test("Qibla and prayer requests open the Kaaba direction view",()=>{
 for(const q of ["Can I see the Qibla?","what direction do I pray in?",
  "Which way should I face for salah?","Show me the direction to Makkah",
  "Hey HudHud, where is the Kaaba direction?"])
  assert.equal(hudHudDirectionScene(q),"qibla",q);
});
test("general directions show compass without falsely labeling a destination Qibla",()=>{
 for(const q of ["Hey, can I see the compass?","What direction is north?",
  "Show directions to the park","How do I navigate east?"])
  assert.equal(hudHudDirectionScene(q),"compass",q);
 assert.equal(hudHudDirectionScene("What is weather?","Head northeast then turn left."),"compass");
 assert.equal(hudHudDirectionScene("can I see the compass","Qibla is the direction Muslims pray toward."),"compass");
 assert.equal(hudHudDirectionScene("Show me the Qibla compass","It points toward the Kaaba."),"qibla");
});
test("unrelated conversation doesn't open a motion/location UI",()=>{
 for(const q of ["Can you hear me?","Tell me about cats","Explain prayer times",
  "What happened in Makkah's history?","I have a question about my phone"])
  assert.equal(hudHudDirectionScene(q),null,q);
 assert.equal(hudHudDirectionScene("",""),null);
});

test("HudHud embeds a single tap-to-enable dial and leaves standalone Profile controls intact",()=>{
 const source=read("app/components/ProfileQiblaCompass.tsx");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-qibla-preview.css");
 assert.match(source,/<button type="button" className="qcnCompass qcnCompassDisplay" onClick=\{startEmbedded\}/);
 assert.match(source,/if\(embedded\)return;\s*locate\(\)/);
 assert.match(source,/if\(!live\)void activate\(\);\s*if\(!locationBusy&&!coords\)locate\(\)/);
 assert.match(source,/Tap the compass/);
 assert.match(source, /\{!embedded&&<button type="button" className="qcnInfo"/);
 assert.match(source, /\{!embedded&&<div className="qcnGuidance"/);
 assert.match(source, /\{!embedded&&<div className="qcnCockpit"/);
 assert.doesNotMatch(source, /qcnEmbeddedBearing/);
 // Profile's stand-alone Qibla tools must remain available there.
 assert.match(source, /\{!embedded&&<nav className="qcnControls"/);
 assert.doesNotMatch(stack,/shcDirectionActions|1muslim:search-direction-action/);
 assert.doesNotMatch(source,/1muslim:search-direction-action/);
 assert.match(source,/embedded&&live\?turnLabel/);
 assert.match(source,/const bearing=useMemo\(\(\)=>coords\?bearingToKaaba\(coords.latitude,coords.longitude\):null,\[coords\]\)/);
 assert.match(source,/KAABA<\/text>/);
 assert.match(source,/\{!embedded&&<span className="qcnForward">YOUR PHONE<\/span>\}/);
 assert.match(css,/\.qcnEmbedded \.qcnCompassWrap\{/);
 assert.match(css,/container-type:size/);
 assert.match(css,/\.qcnEmbedded \.qcnCockpit,\s*\.qcnEmbedded \.qcnControls\{display:none!important\}/);
 assert.match(css,/grid-template-rows:auto auto minmax\(0,1fr\)/);
 assert.match(css,/\.qcnEmbedded \.qcnGuidance,/);
 assert.match(css,/qcnPrompt 3\.45s/);
 assert.match(css,/13\.04%,71\.01%/);
});

test("HudHud knows and launches its real compass instead of denying it",async()=>{
 const {HUDHUD_COMPASS_CAPABILITY,hudHudCompassFeatureReply}=await import("../app/lib/hudhud-direction-intent.mjs");
 for(const q of ["Can I see the compass?","Do you have a compass?","Show me Qibla","What direction do I pray in?"]){
  const answer=hudHudCompassFeatureReply(q);
  assert.ok(answer?.includes("compass"),q);
  assert.doesNotMatch(answer,/\b161°|44°|GPS is allowed|permission granted/i);
 }
 assert.equal(hudHudCompassFeatureReply("Explain the history of compasses"),null);
 assert.equal(hudHudCompassFeatureReply("Tell me about the Kaaba"),null);
 assert.ok(HUDHUD_COMPASS_CAPABILITY.includes("DOES have a built-in live compass"));
 assert.match(read("app/api/discover/ask/route.ts"),/hudHudCompassFeatureReply\(message\)/);
 assert.match(read("app/api/hudhud-premium/route.ts"),/HUDHUD_COMPASS_CAPABILITY/);
 assert.match(read("app/search/SearchGuestHudHudHome.tsx"),/!hudHudDirectionScene\(activeQuestion\)/);
});

test("the current prayer step alone can request a compass; the rest stay visual",()=>{
 const lesson="How do I pray Salah step by step?";
 const passage="Make wudu. Stand facing the Qibla. Say the opening takbir. Recite Al-Fatihah. Bow and prostrate.";
 assert.equal(hudHudDirectionRequest(lesson),null);
 for(const text of ["Make wudu","Say the opening takbir","Recite Al-Fatihah","Bow and prostrate"]){
  assert.equal(hudHudDirectionBeat(passage,passage.indexOf(text)),null,text);
 }
 assert.equal(hudHudDirectionBeat(passage,passage.indexOf("Stand facing")).mode,"qibla");
 assert.equal(hudHudDirectionBeat(passage,-1),null);
 for(const question of ["Teach me how to pray facing the Qibla step by step","Explain Wudu and Qibla before Salah","Tell me about the Kaaba","What is the right way to wash my hands for wudu?","How do I make wudu?"])
  assert.equal(hudHudDirectionRequest(question),null,question);
 assert.equal(hudHudDirectionBeat("2. Face the Qibla.",-1).mode,"qibla");
 assert.equal(hudHudDirectionBeat("Make wudu and then face the Qibla.",0),null);
 assert.equal(hudHudDirectionBeat("Make wudu and then face the Qibla.",21).mode,"qibla");
 const comma="Make wudu, face the Qibla, say Takbir.";
 assert.equal(hudHudDirectionBeat(comma,0),null);
 assert.equal(hudHudDirectionBeat(comma,comma.indexOf("face")).mode,"qibla");
 assert.equal(hudHudDirectionBeat(comma,comma.indexOf("say")),null);
 assert.equal(hudHudDirectionRequest("Show me how to pray facing the Qibla"),null);
 assert.equal(hudHudDirectionRequest("What is the direction to the Kaaba?"),"qibla");
 assert.equal(hudHudDirectionBeat("Turn your head to the right during tasleem.",0),null);
 assert.equal(HUDHUD_DIRECTION_PREVIEW_MS,10000);
});
test("compass cameo never owns the photo/narration lifecycle",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx"),preview=read("app/search/HudHudDirectionPreview.tsx"),css=read("app/search/search-qibla-preview.css");
 assert.doesNotMatch(stack,/hudHudDirectionScene\(question,line\?\.content/);
 assert.match(stack,/scene\?\.kind==="passage"\|\|scene\?\.kind==="answer"/);
 assert.match(stack,/activeChar:storyboard\?\.activeChar\?\?-1,sceneIndex/);
 assert.match(stack,/<HudHudDirectionLayer mode=/);
 assert.match(stack,/!singleHero&&hasReply&&line&&!requestedVerseKey&&!directDirectionRequest&&<div className="shcStoryOverlay"/);
 assert.match(preview,/remaining=HUDHUD_DIRECTION_PREVIEW_MS/);
 assert.match(preview,/embedded autoActivate active=\{!!mode\}/);
 assert.match(preview,/onActivate=\{onKeep\}/);
 assert.match(preview,/Keep open/);
 assert.match(preview,/Close compass and continue presentation/);
 assert.match(css,/hhDirectionOut \.28s/);
 assert.doesNotMatch(css,/height:clamp\(420px,58svh,570px\)/);
});
