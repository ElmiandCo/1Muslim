import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 ACT_FADE_MS,STABLE_MS,actAcknowledgment,actTopic,actSearchTopic,arrivalScript,arrivalVisit,arrivalWord,
 canCarryPhoto,canDisplayActPhoto,currentActResult
} from "../app/lib/hudhud-act-first.ts";
import {hudHudConversationalWelcome,welcomeDemo} from "../app/lib/hudhud-conversational-welcome.ts";

const read=path=>readFileSync(new URL("../app/search/"+path,import.meta.url),"utf8");
const memory=()=>{
 const data=new Map();
 return {getItem:key=>data.get(key)??null,setItem:(k,v)=>data.set(k,v)};
};
test("one visit per session and independent guest/member introductions, then retire",()=>{
 const local=memory(),tab=memory();
 assert.equal(arrivalVisit(local,tab,"guest"),1);
 assert.equal(arrivalVisit(local,tab,"guest"),1);
 assert.equal(arrivalVisit(local,memory(),"guest"),2);
 assert.equal(arrivalVisit(local,tab,"member:alice"),1);
 assert.equal(arrivalVisit(local,memory(),"guest"),3);
 assert.equal(arrivalVisit(local,memory(),"guest"),4);
 assert.equal(arrivalVisit(local,memory(),"guest"),4);
 const scripts=[1,2,3,4].map(n=>arrivalScript(n,"Hello.",welcomeDemo));
 assert.match(scripts[0],/Future City/);
 assert.match(scripts[1],/mountain lion/);
 assert.ok(scripts[2].length<scripts[1].length);
 assert.equal(scripts[3],"");
});
test("voice offsets own the welcome, interruption cannot enqueue the next keyword",()=>{
 const text=arrivalScript(1,"Hello.",welcomeDemo);
 assert.equal(arrivalWord(text,0,true),"");
 assert.equal(arrivalWord(text,text.indexOf("Welcome"),true),"Welcome");
 assert.equal(arrivalWord(text,text.indexOf("One Muslim"),true),"One Muslim");
 assert.equal(arrivalWord(text,text.length,true),"");
 assert.equal(arrivalWord(text,text.indexOf("One Muslim"),false),"");
 const view=read("HudHudArrival.tsx");
 assert.match(view,/duration:1350/);
 assert.match(view,/motion\?\.cancel\(\)/);
 assert.doesNotMatch(view,/getUserMedia|SpeechRecognition/);
});
test("welcome preserves meaningful Unicode marks and bounded names",()=>{
 for(const name of ["مُحمَّد","O’Neil","Jose\u0301"]){
  assert.ok(hudHudConversationalWelcome(name+" Family",null).includes(name.normalize("NFC")+"."));
 }
 assert.ok(hudHudConversationalWelcome("𐐀".repeat(31),null).includes("𐐀".repeat(28)+"."));
});
test("resolve corrections, discard cancelled subjects, prefer exact compounds",()=>{
 for(const [speech,label] of [
  ["show me mountains","mountains"],["mountains lions","mountain lion"],
  ["tell me about a mountain lion","mountain lion"],["show me sea lions","sea lion"],
  ["cats, never mind",""],["show me cats, never mind, red heels","red heels"],
  ["red heels no wait polar bear","polar bear"],["show me a red panda","red panda"],
  ["I mean New York City","New York"],["cats or dogs",""],["Puma shoes",""],
  ["I saw a mountain lion at dusk","mountain lion"],["um, well",""]
 ]){
  assert.equal(actTopic(speech),label,speech);
  if(label)assert.equal(actTopic(label),label);
 }
});
test("only a public label can leave local voice handling",()=>{
 for(const value of ["my dog","cats at 32 Main Street","show me blood on red heels","private message about whales",
  "my address, never mind, red heels","dogs and a password","read Quran about ants",
  "myname@example.com in New York","show me a photo of Sam","no images of red heels",
  "show me a picture of Prophet Jesus with a lion","show me videos of lions","dog medical report"]){
  assert.equal(actTopic(value),"",value);
 }
 assert.equal(actTopic("Can you look up how fast a mountain lion runs"),"mountain lion");
 assert.equal(actSearchTopic("Show me photos of a mountain lion"),"images of mountain lion");
 assert.equal(actSearchTopic("Tell me about mountain lions"),"mountain lion");
 assert.equal(actSearchTopic("Show my dogs"),"");
 assert.equal(actAcknowledgment(""),"");
 assert.doesNotMatch(actAcknowledgment("mountain lion"),/found|verified|finished|\?/i);
});
test("abort even an identical late request, retain only a related decoded frame",()=>{
 const old=new AbortController(),next=new AbortController();
 old.abort();
 assert.equal(currentActResult("mountains","mountains",old.signal),false);
 assert.equal(currentActResult("mountains","mountain lion",next.signal),false);
 assert.equal(currentActResult("mountain lion","mountain lion",next.signal),true);
 assert.equal(canCarryPhoto("mountains","mountain lion"),false);
 assert.equal(canCarryPhoto("mountains","red heels"),false);
 assert.equal(canCarryPhoto("mountains",""),false);
 assert.equal(ACT_FADE_MS,1500);assert.ok(STABLE_MS>0&&STABLE_MS<600);
 const source=read("useHudHudLiveVoicePhotos.ts");
 assert.ok(source.indexOf("await img.decode()")<source.indexOf("setActive({subject,photo:approved})"));
 assert.match(source,/controller\.abort\(\)/);
 for(const guard of ["safeGalleryUrl(photo.pageUrl)","hudHudFamilyPhotoMetadataAllowed","hudHudPhotoIsSuitableDisplayFormat","visualEvidence"]){
  assert.ok(source.includes(guard));
 }
 const act=read("HudHudActPhoto.tsx");
 assert.match(act,/topic===stable\?stable:""/);
 assert.match(act,/clearTimeout\(timer\)/);
 assert.match(read("hudhud-arrival.css"),/hhActLeave 1500ms/);
});
test("guest and member share the same consented visual presenter and retain the original voice context",()=>{
 for(const file of ["SearchGuestHudHudHome.tsx","SearchMemberHome.tsx"]){
  const source=read(file);
  assert.match(source,/startWelcome=\{arrival\.offer/);
  assert.match(source,/settledVoice=/);
  assert.match(source,/actAcknowledgment\(actTopic\(/);
  assert.match(source,/\.prime\(\)/);
 }
 const stack=read("SearchHudHudCardStack.tsx");
 assert.match(stack,/listening&&liveTranscript\.trim\(\)/);
 assert.match(stack,/!pinned&&!privateConversation&&!showingOffer&&!showingMembership&&!freeLimitReached/);
 // Only an explicit public preview or a settled turn can reach the presenter.
 assert.match(stack,/const voiceLabel=actTopic\(settledVoice\)/);
 assert.match(stack,/const explicitPreview=earlyVoice&&!privateConversation&&!requestedVerseKey/);
 assert.match(stack,/const actSubject=explicitPreview\?actTopic\(interimIntent\.topic\):\s*!earlyVoice&&!liveTranscript\.trim\(\)&&\(preparing\|\|hasReply\)\?voiceLabel:""/);
 assert.match(stack,/actAllowed&&<HudHudActPhoto topic=\{actSubject\} settled=\{!earlyVoice&&!!voiceLabel\}/);
 assert.doesNotMatch(stack,/earlyVoice\?actTopic\(liveTranscript\)/);
 assert.doesNotMatch(stack,/hhTapCluster/);
});

test("exact subject carry and bounded empty handoff never display a previous topic",()=>{
 for(const [prior,next,expected] of [
  ["mountains","mountain lion",false],["cat","dog",false],["dog","cat",false],
  ["lion","sea lion",false],["panda","red panda",false],["Iron Man","iron",false],
  ["red heels","blue heels",false],["Egypt","New York",false],
  ["cat","cat",true],["mountain lion","mountain lion",true],["Iron Man","Iron Man",true],
  ["","cat",false],["cat","",false],["","",false]
 ]){
  assert.equal(canCarryPhoto(prior,next),expected,prior+" -> "+next);
  assert.equal(canDisplayActPhoto(prior,next,false),expected);
  if(next)assert.equal(canDisplayActPhoto(prior,next,true),expected);
 }
 assert.equal(canDisplayActPhoto("cat","",true),true);
 assert.equal(canDisplayActPhoto("","",true),false);
 // Both outgoing and incoming painted nodes must be selected by the same
 // subject guard, not merely the latest frame's credit.
 const view=read("HudHudActPhoto.tsx");
 assert.match(view,/const visibleFrames=frames\.filter\(frame=>canDisplayActPhoto\(frame\.subject,topic,bridge\)\)/);
 assert.match(view,/const current=visibleFrames\.at\(-1\)/);
 assert.match(view,/\{visibleFrames\.map\(frame=>/);
 assert.doesNotMatch(view,/\{frames\.map\(frame=>/);
});
