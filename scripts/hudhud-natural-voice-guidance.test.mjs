import test from "node:test";
import assert from "node:assert/strict";
import {
 hudHudVoiceFloorAction,hudHudAdaptiveSubmitPauseMs,
 hudHudCheckInDecision,hudHudNaturalMediaIntro,hudHudSpokenSentenceEnded
} from "../app/lib/hudhud-natural-voice-guidance.ts";

test("continue a sentence while real-time color appears; explicit stop yields now",()=>{
 for(const voice of ["red red red","show me the color white","show me black"]){
  assert.equal(hudHudVoiceFloorAction(voice),"keep-sentence",voice);
 }
 for(const voice of ["wait wait wait","HudHud stop right there","hey hey"]){
  assert.equal(hudHudVoiceFloorAction(voice),"yield-now",voice);
 }
 assert.equal(hudHudVoiceFloorAction("Show me pictures of hyenas"),"finish-sentence");
 assert.equal(hudHudVoiceFloorAction("What is the Higgs boson?"),"finish-sentence");
 assert.equal(hudHudVoiceFloorAction("mm-hmm"),"keep-sentence");
});

test("natural pause length grows with paragraph length and corrections",()=>{
 assert.equal(hudHudAdaptiveSubmitPauseMs({words:3}),1800);
 assert.equal(hudHudAdaptiveSubmitPauseMs({words:15}),2100);
 assert.equal(hudHudAdaptiveSubmitPauseMs({words:30}),2600);
 assert.equal(hudHudAdaptiveSubmitPauseMs({words:85}),3000);
 assert.equal(hudHudAdaptiveSubmitPauseMs({words:85,corrections:6}),3500);
 assert.equal(hudHudAdaptiveSubmitPauseMs({words:95,explicitSend:true}),0);
});

test("check-ins never talk over the user, HudHud's unfinished sentence, or repeats",()=>{
 const base={userSpeaking:false,assistantSpeaking:false,quietMs:2100,interrupted:true,complexDraft:false};
 assert.equal(hudHudCheckInDecision(base),"listening");
 assert.equal(hudHudCheckInDecision({...base,userSpeaking:true}),"none");
 assert.equal(hudHudCheckInDecision({...base,assistantSpeaking:true}),"none");
 assert.equal(hudHudCheckInDecision({...base,alreadyCheckedIn:true}),"none");
 assert.equal(hudHudCheckInDecision({...base,quietMs:800}),"none");
 assert.equal(hudHudCheckInDecision({...base,interrupted:false}),"none");
 assert.equal(hudHudCheckInDecision({...base,quietMs:3100,complexDraft:true}),"review");
});

test("media introductions are grammatical even when the voice model gives noun fragments",()=>{
 for(const [kind,topic,expected] of [
  ["featured","whale","Here's a photo of a whale."],
  ["featured","elephant","Here's a photo of an elephant."],
  ["featured","octopus","Here's a photo of an octopus."],
  ["featured","Makkah","Here's a photo of Makkah."],
  ["gallery","cats","Here are photos of cats."],
  ["gallery","show me photos of cats","Here are photos of cats."],
  ["gallery","fox","Here are photos of foxes."],
  ["rundown","whales","Here's a rundown on whales."],
  ["rundown","the Kaaba","Here's a rundown on the Kaaba."],
  ["featured","Higgs boson","Here's a relevant photo."]
 ]){
  const actual=hudHudNaturalMediaIntro(kind,topic);
  assert.equal(actual,expected,kind+" "+topic);
  assert.doesNotMatch(actual,/here is (?:whale|photos?|a photos?)/i);
 }
});

test("user can politely interrupt after the CURRENT word instead of whole sentence",()=>{
 const words="The Higgs boson explains mass. Next we'll discuss other particles.";
 assert.equal(hudHudSpokenSentenceEnded(words,words.indexOf("Higgs")),true);
 assert.equal(hudHudSpokenSentenceEnded(words,words.indexOf("boson")+2),false);
 assert.equal(hudHudSpokenSentenceEnded(words,words.indexOf("Next")),true);
 assert.equal(hudHudSpokenSentenceEnded(words,words.indexOf("other")),true);
 assert.equal(hudHudSpokenSentenceEnded("Dr. Smith will explain this.",4),false);
 assert.equal(hudHudSpokenSentenceEnded("Dr. Smith will explain this.","Dr. Smith will explain this.".indexOf("will")),true);
 assert.equal(hudHudSpokenSentenceEnded(words,words.length),true);
 assert.equal(hudHudSpokenSentenceEnded(words,-1),false);
});
