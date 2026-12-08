import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {correctWakeWord,queryProgress,wakeConfidence} from "../app/lib/hudhud-living-query.ts";
import {hudHudVoiceLiveDraft,hudHudVoiceSettledPlan} from "../app/lib/hudhud-voice-live-draft.mjs";
import {makePlaybackGuard} from "../app/lib/hudhud-playback-echo.ts";
import {hudHudSpeechDecision} from "../app/lib/hudhud-speech-decision.ts";
import {hudHudLiveColorCue} from "../app/lib/hudhud-live-color-intent.ts";
import {welcomeCanLoadGame} from "../app/lib/hudhud-conversational-welcome.ts";
import {HudHudFlight} from "../app/lib/hudhud-flight.ts";

test("the last corrected action owns the draft, search, swatch and status",()=>{
 for(const raw of ["color blue, never mind, rivers, show me rivers","um color blue never mind rivers show me rivers",
    "show me images of cats, no I mean rivers","show me photos of dogs, I meant rivers"]){
  const plan=hudHudVoiceSettledPlan(raw);
  assert.equal(hudHudVoiceLiveDraft(raw),"show me images of rivers");
  assert.equal(plan.autoSubmit,true);
  assert.equal(plan.kind,"search");
  assert.equal(plan.context,"show me images of rivers");
  assert.equal(hudHudLiveColorCue(plan.context),null);
  assert.equal(queryProgress(plan.context),"Searching for images of rivers");
 }
 assert.equal(hudHudVoiceLiveDraft("find cities, new topic, uh explain eclipses"),"explain eclipses");
 assert.equal(hudHudVoiceLiveDraft("show me, um, pictures of rivers"),"show me pictures of rivers");
 assert.equal(hudHudLiveColorCue(hudHudVoiceLiveDraft("color blue, never mind")),null);
 assert.equal(hudHudVoiceSettledPlan("show me cats, scratch that").autoSubmit,false);
 assert.equal(queryProgress("explain eclipses"),"Explaining eclipses");
 assert.equal(queryProgress("compare Rome and Cairo"),"Comparing Rome and Cairo");
 assert.equal(queryProgress("open prayer times"),"Opening prayer times");
 assert.equal(queryProgress("find my address"),"Preparing your answer");
});

test("ordinary speech, quoted text and unfinished turns retain their owners",()=>{
 for(const text of ["What does never mind mean?","Translate never mind into Arabic",
  "Tell me about the phrase never mind in English","Why do I mean so much to my family?",
  "Compare rivers and lakes", "never mind","Surah 114 verse 4","Do not show pictures of my address"]){
  assert.equal(hudHudVoiceLiveDraft(text),text);
 }
 assert.equal(hudHudVoiceSettledPlan("um show me images of").autoSubmit,false);
});

test("ordinary objects of a verb or title keep their complete request",()=>{
 for(const text of ["Tell me about Nevermind by Nirvana","Explain how to forget that traumatic event",
   "What happens if I forget that password?","Show me pictures of the album Nevermind"]){
  assert.equal(hudHudVoiceLiveDraft(text),text);
 }
 for(const text of ["Tell me about Nevermind by Nirvana","Explain how to forget that traumatic event"])
  assert.equal(hudHudVoiceSettledPlan(text).autoSubmit,true);
});

test("carry the visual intent only to the subject of a replacement clause",()=>{
 for(const correction of ["I mean I want to see Egypt","I meant I would like to see Egypt","no wait I wanna see Egypt"]){
  const text="Show me photos of cats, "+correction;
  assert.equal(hudHudVoiceSettledPlan(text).context,"show me photos of Egypt");
  assert.equal(queryProgress(hudHudVoiceLiveDraft(text)),"Searching for images of Egypt");
 }
 assert.equal(hudHudVoiceLiveDraft("Show me photos of cats, I mean explain the Nile"),"explain the Nile");
});

test("only a confident, addressed wake can interrupt, including across result boundaries",()=>{
 for(const value of ["head head","hood hood","Hey head head, wait","hey heart, stop"]){
  const corrected=correctWakeWord(value,.97);
  assert.match(corrected,/^HudHud/);
  assert.equal(hudHudSpeechDecision(corrected).kind,"pause");
  assert.equal(correctWakeWord(value,.49),value);
 }
 for(const text of ["heart","heart health","Hey heart disease","heart stop","head head injuries","a head head collision"]){
  assert.equal(correctWakeWord(text,.99),text);
 }
 assert.equal(correctWakeWord("head head"),"head head");
 const segments=[{text:"previous",confidence:1},{text:"head head",confidence:.2},{text:"show me rivers",confidence:.99}];
 assert.equal(wakeConfidence(segments,"head head show me rivers"),.2);
 assert.equal(wakeConfidence(segments,"show me rivers"),.99);
});

test("a spoken self-introduction and delayed name cannot self-interrupt",()=>{
 let t=0;
 const guard=makePlaybackGuard(()=>t),end=guard.begin("Hi, I’m HudHud. Here is the game.");
 for(const name of ["HudHud","head head","hood hood"])assert.equal(guard.matches(name),true);
 assert.equal(guard.matches("HudHud, stop"),false);
 end();t=1400;assert.equal(guard.matches("head head"),true);
 t=2100;assert.equal(guard.matches("head head"),false);
 const done=guard.begin("Rivers can reach the ocean");
 assert.equal(guard.matches("HudHud"),false);done();
});

test("flight visits a word without resting on it and returns to the photo pane",()=>{
 const focus={left:145,right:225,top:490,bottom:520};
 const space={w:390,h:700,upper:{left:0,right:390,top:0,bottom:345},lower:{left:0,right:390,top:355,bottom:700},
  visible:{left:0,right:390,top:0,bottom:700},blocked:[focus],active:true,photo:true,energy:.8,reduce:false,listening:false,focus};
 const flight=new HudHudFlight(space);
 for(let i=0;i<460;i++)flight.step(1/60,space);
 assert.ok(flight.p.y>355&&flight.p.y+flight.radius<focus.top&&Math.abs(flight.p.x-185)<55);
 assert.ok(flight.radius<27);
 for(let i=0;i<230;i++)flight.step(1/60,space);
 assert.ok(flight.p.y<345);
});

test("a constrained connection keeps the title and independent compass deadline without importing the game",()=>{
 assert.equal(welcomeCanLoadGame(),true);
 assert.equal(welcomeCanLoadGame({effectiveType:"4g",downlink:12}),true);
 for(const hints of [{saveData:true},{effectiveType:"2g"},{effectiveType:"slow-2g"},{effectiveType:"3g"},{downlink:.6}])
  assert.equal(welcomeCanLoadGame(hints),false);
 assert.equal(welcomeCanLoadGame(undefined,true),false);
 assert.equal(welcomeCanLoadGame(undefined,false,false),false);
 const cue=readFileSync(new URL("../app/search/HudHudWelcomeCue.tsx",import.meta.url),"utf8");
 assert.match(cue,/if\(game\)timer=window\.setTimeout\(finish,3000\)[\s\S]*if\(!welcomeCanLoadGame[\s\S]*return cleanup;[\s\S]*void import/);
 assert.match(cue,/!painted&&<strong>Future City/);
});

test("the welcome uses a timed live render without joining a lobby or requesting devices",()=>{
 const source=readFileSync(new URL("../app/search/HudHudWelcomeCue.tsx",import.meta.url),"utf8");
 assert.match(source,/camera\.frame\(/);
 assert.match(source,/setTimeout\(finish,3000\)/);
 assert.match(source,/camera\?\.release\(\)/);
 assert.match(source,/<ProfileQiblaCompass embedded mode="compass"/);
 assert.doesNotMatch(source,/<SharedGameLobby|getUserMedia|requestPermission|geolocation/);
});
