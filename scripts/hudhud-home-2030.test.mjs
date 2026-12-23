import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {historicalTopic,historicalImageEvidence,homeFrameKey} from "../app/lib/hudhud-home-media.ts";
import {RIBBON_STRANDS,progressAfter,soundEnergy,followEnergy,strandPath} from "../app/lib/hudhud-ribbon.ts";
import {hudHudQuickGreeting} from "../app/lib/hudhud-quick-greeting.ts";
import {hudHudVoiceSettledPlan} from "../app/lib/hudhud-voice-live-draft.mjs";
const read=p=>readFileSync(new URL("../app/"+p,import.meta.url),"utf8");

test("Industrial Revolution requires caption evidence, not incidental modern industry",()=>{
 const subject="Explain the Industrial Revolution";
 for(const title of ["Modern industrial park","Industrial revolution 4th wave","Electric car","A smart factory","AI generated industrial revolution",""]){
  assert.equal(historicalImageEvidence(title,subject),false,title);
 }
 for(const title of ["A spinning jenny","Textile mill in 1830","The Industrial Revolution, engraving","Victorian ironworks"])
  assert.equal(historicalImageEvidence(title,subject),true,title);
 assert.equal(historicalTopic("What is the Fourth Industrial Revolution?"),false);
 assert.equal(historicalImageEvidence("A car","Show a car"),null);
 const key=homeFrameKey("guest-1",subject,0,"engines");
 for(const other of [["guest-2",subject,0,"engines"],["guest-1",subject,1,"engines"],
  ["guest-1",subject,0,"mills"],["guest-1","Show me a car",0,"engines"]])
  assert.notEqual(homeFrameKey(...other),key);
 const photos=read("search/useHudHudTopicImages.ts");
 assert.match(photos,/JSON.stringify\(\[question,subjects,imageLimit\]\)/);
 assert.match(photos,/data.key===key/);
 assert.match(photos,/if\(!active\)return/);
 assert.match(photos,/hudHudFamilyPhotoMetadataAllowed/);
});
test("short spoken greetings finish locally and never turn into public image queries",()=>{
 for(const phrase of ["Hi","Hello HudHud","Hello there","Assalamu alaikum","As-salamu alaykum","السلام عليكم","Are you there?","Hey HudHud, are you still there?","Can you hear me?"]){
  assert.ok(hudHudQuickGreeting(phrase),phrase);
  const plan=hudHudVoiceSettledPlan(phrase);
  assert.deepEqual([plan.kind,plan.autoSubmit,plan.topic],["chat",true,""],phrase);
 }
 for(const words of ["Are you there for the entire meeting?","Hi, explain the Industrial Revolution","Hello, show me Mecca","Hello and","yes","no"])
  assert.equal(hudHudQuickGreeting(words),null,words);
});
test("two double helices with eight rails enter, settle, reverse and unwind over 1000 ms",()=>{
 const blank=new Float32Array(512);
 assert.equal(soundEnergy(blank),0);
 assert.equal(soundEnergy(blank.fill(.001)),0);
 const quiet=soundEnergy(blank.fill(.012)),loud=soundEnergy(blank.fill(.12));
 assert.ok(loud>quiet&&quiet>.16);
 assert.ok(followEnergy(0,1,20)>.5);
 assert.ok(followEnergy(1,0,20)>.8);
 assert.ok(followEnergy(1,0,700)<.005);
 assert.equal(progressAfter(0,true,500,false),.5);
 assert.equal(progressAfter(.5,false,150,false),.35);
 assert.equal(progressAfter(0,true,1000,false),1);
 assert.equal(progressAfter(1,false,1000,false),0);
 assert.equal(progressAfter(0,true,0,true),1);
 assert.equal(progressAfter(1,false,0,true),0);
 assert.equal(RIBBON_STRANDS,8);
 const paths=Array.from({length:RIBBON_STRANDS},(_,i)=>strandPath(i,1,0,0,blank));
 assert.equal(new Set(paths).size,8);
 assert.ok(paths.every(p=>p.includes("L600.00 ")&&!p.includes("NaN")));
 assert.ok(strandPath(1,.5,.8,0,blank).includes("L300.00 "));
 assert.ok(!strandPath(1,.5,.8,0,blank).includes("L600.00 "));
 assert.notEqual(strandPath(1,1,.8,0,blank),paths[1]);
 for(const [index,path] of paths.entries()){
  assert.notEqual(path,strandPath(index,1,0,1,blank));
  assert.notEqual(path,strandPath(index,1,quiet,0,blank));
  assert.equal(strandPath(index,1,0,0,blank.fill(0)),path);
  assert.equal(strandPath(index,1,0,0,blank,true),strandPath(index,1,0,1,blank,true));
 }
 const ribbon=read("components/HudHudVoiceRibbon.tsx");
 assert.doesNotMatch(ribbon,/wordPulse|userWords|MediaRecorder|fetch\(|localStorage/);
 assert.match(ribbon,/if\(listening&&!speaking\)void monitor/);
 assert.match(ribbon,/if\(ended\|\|document.hidden\).*track.stop/);
});
for(const who of ["guest","member"]){
 test(who+" Home owns its turn and cannot rearm from permission, a late result or a slide",()=>{
  const guest=who==="guest";
  const page=read("search/"+(guest?"SearchGuestHudHudHome":"SearchMemberHome")+".tsx");
  assert.match(page,/hudHudQuickGreeting\(/);
  assert.match(page,/onMicOff=\{/);
  if(guest){
   const hook=read("lib/use-hudhud-guest-voice-caption.ts");
   const landing=read("search/SearchGuestLanding.tsx");
   assert.match(landing,/if\(value\.trim\(\)\)micStop\.current\?\.\(\)/);
   assert.match(page,/registerMicStop\?\.\(dictation\.stopListening\)/);
   assert.match(hook,/old\.onstart=null;.*old\.abort\(\)/);
   assert.doesNotMatch(hook,/result.state==="granted"[^}]*startRecognition/);
   assert.match(hook,/if\(recognizer.current!==rec\|\|!wanted.current\)return/);
   assert.equal(hook.match(/callbacks.current.onQuestion\(/g).length,hook.match(/stopListening\(\);callbacks.current.onQuestion\(/g).length);
   assert.match(page,/if\(spokenQuestion\)dictation.stopListening\(\)/);
   assert.match(page,/lastLine.current=null;setLine\(null\);setStoryboard\(null\)/);
  }else{
   assert.match(page,/if\(text.trim\(\)\)disarmMic\(\)/);
   assert.match(page,/micEnabledByTap.current=false;\s*setPaused\(true\);stopRecognition\(\)/);
   assert.match(page,/if\(!micEnabledByTap.current\|\|recognition.current/);
   assert.match(page,/enabled:micEnabledByTap.current&&autoMicEnabled/);
   assert.match(page,/if\(greeting\)\{[^}]*setCreatedImage\(null\);setClosingIllustration\(null\);[^}]*setManualDraft\(""\)/);
   assert.match(page,/if\(!revising\)\{\s*homeImageReply.current=null;setHomeStoryboard\(null\);setCardReply\(null\)/);
  }
 });
}
