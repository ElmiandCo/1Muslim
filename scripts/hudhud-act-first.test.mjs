import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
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
 assert.equal(arrivalWord(text,text.indexOf("One Muslim"),true),"1Muslim");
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
 assert.match(view,/const current=decodedFrames\.at\(-1\)/);
 assert.match(view,/\{visibleFrames\.map\(frame=>/);
 assert.doesNotMatch(view,/\{frames\.map\(frame=>/);
});


// Deterministic foreground photo decode race on the actual live hook block.
function raceSource(source){
 const from=source.indexOf("    const decodeBatch=");
 const legacy=source.indexOf("    for(const approved of candidates.slice(0,4))");
 const to=source.indexOf("  }).catch(",Math.max(from,legacy));
 return source.slice(from<0?legacy:from,to);
}
async function exercisePhotoRace(body,scenario){
 class Signal{
  aborted=false; listeners=new Set();
  addEventListener(name,fn){if(name==="abort")this.listeners.add(fn)}
  removeEventListener(name,fn){this.listeners.delete(fn)}
 }
 class Controller{
  signal=new Signal();
  abort(){if(this.signal.aborted)return;this.signal.aborted=true;
   for(const fn of [...this.signal.listeners])fn();this.signal.listeners.clear()}
 }
 const images=[],active=[],timers=new Map(),controller=new Controller();
 let timerId=0;
 const doc={hidden:false};
 class FakeImage{
  naturalWidth=10;naturalHeight=10;onload=null;onerror=null;
  constructor(){images.push(this);this.decoded=new Promise(resolve=>{this.finishDecode=resolve})}
  decode(){return this.decoded}
  removeAttribute(){this.removed=true}
 }
 const candidates=Array.from({length:scenario==="single"?1:5},(_,i)=>({imageUrl:"https://example.org/"+i+".jpg",title:"Approved cat "+i}));
 const run=new Function("candidates","subject","publicLabel","controller","document","Image","safeGalleryUrl","currentActResult","setActive","setTimeout","clearTimeout","AbortController",
  "return (async()=>{let canceled=false;controller.signal.addEventListener('abort',()=>{canceled=true});"+body+"})()");
 const result=run(candidates,"cat","cat",controller,doc,FakeImage,x=>x,(a,b,s)=>a===b&&!s.aborted,x=>active.push(x),
  fn=>{const id=++timerId;timers.set(id,fn);return id},id=>timers.delete(id),Controller);
 const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve()};
 const initial=images.length;
 if(scenario==="first-ready"&&initial===2){
  void images[0].onload();void images[1].onload();images[1].finishDecode();await flush();
  images[0].finishDecode();await flush();
 }else if(scenario==="retry"&&initial===2){
  images[0].onerror();images[1].onerror();await flush();
  if(images[2]&&images[3]){images[2].naturalWidth=0;void images[2].onload();images[2].finishDecode();images[3].onerror();await flush()}
 }else if(scenario==="abort"){
  if(images[0])void images[0].onload();controller.abort();
  if(images[0])images[0].finishDecode();await flush();
 }else if(scenario==="timeout"&&initial===2){
  for(const fn of [...timers.values()])fn();await flush();
  if(images[2]){void images[2].onload();images[2].finishDecode();await flush()}
 }else if(scenario==="single"&&initial===1){
  void images[0].onload();images[0].finishDecode();await flush();
 }
 const snapshot={initial,started:images.length,published:active.map(x=>x.photo.imageUrl),removed:images.map(x=>!!x.removed),timers:timers.size};
 controller.abort();await result;
 return snapshot;
}
test("two approved decoders race; failed and obsolete frames cannot publish",async()=>{
 const body=stripTypeScriptTypes(raceSource(read("useHudHudLiveVoicePhotos.ts")));
 const ready=await exercisePhotoRace(body,"first-ready");
 assert.equal(ready.initial,2);assert.deepEqual(ready.published,["https://example.org/1.jpg"]);
 assert.equal(ready.removed[0],true);assert.equal(ready.timers,0);
 const retry=await exercisePhotoRace(body,"retry");
 assert.equal(retry.started,4);assert.deepEqual(retry.published,[]);assert.equal(retry.timers,0);
 const aborted=await exercisePhotoRace(body,"abort");
 assert.deepEqual(aborted.published,[]);assert.equal(aborted.timers,0);
 const timeout=await exercisePhotoRace(body,"timeout");
 assert.equal(timeout.started,4);assert.deepEqual(timeout.published,["https://example.org/2.jpg"]);assert.equal(timeout.timers,0);
 const single=await exercisePhotoRace(body,"single");
 assert.equal(single.started,1);assert.deepEqual(single.published,["https://example.org/0.jpg"]);assert.equal(single.timers,0);
});

test("mounted Act First image waits for real decode and keeps only the matching prior frame",()=>{
 const view=read("HudHudActPhoto.tsx");
 const block=view.slice(view.indexOf("function stageActFrame("),view.indexOf("// This component receives"));
 const {stage,settle}=new Function(stripTypeScriptTypes(block)+";return {stage:stageActFrame,settle:settleActFrame}")();
 const f=(id,subject,decoded=false,src="image-"+id)=>({id,subject,decoded,src,photo:{title:subject}});
 const prior=f(1,"cat",true),next=f(2,"cat"),third=f(3,"cat"),dog=f(4,"dog");
 const waiting=stage([prior],next);
 const held={...prior,retained:true};
 assert.deepEqual(waiting.filter(x=>x.decoded),[held]);
 assert.deepEqual(settle(waiting,2,false),[held]);
 assert.deepEqual(settle(waiting,2,true).map(x=>x.decoded),[true,true]);
 const superseded=stage(waiting,third);
 assert.deepEqual(superseded,[held,third]);
 assert.equal(settle(superseded,2,true),superseded);
 assert.deepEqual(stage(waiting,dog),[dog]);
 const same=stage([prior],{...f(5,"cat",false,prior.src),photo:{title:"updated"}});
 assert.equal(same[0].id,1);assert.equal(same[0].decoded,true);assert.equal(same[0].photo.title,"updated");
 assert.match(view,/if\(img\.decode\)await img\.decode\(\)/);
 assert.match(view,/visibility:"hidden",animation:"none"/);
 assert.match(view,/decodedFrames\.length<2/);
 assert.match(view,/frame\.retained\?\{animation:"none"\}/);
 assert.equal(settle([prior],1,true)[0],prior);
 assert.match(view,/frame\.id!==pending\.id\|\|frame\.decoded/);
});

test("returning to a retained Act First image cancels its obsolete successor",()=>{
 const view=read("HudHudActPhoto.tsx");
 const block=view.slice(view.indexOf("function stageActFrame("),view.indexOf("// This component receives"));
 const {stage,settle}=new Function(stripTypeScriptTypes(block)+";return {stage:stageActFrame,settle:settleActFrame}")();
 const prior={id:1,src:"a",subject:"cat",photo:{title:"Cat A"},decoded:true};
 const next={id:2,src:"b",subject:"cat",photo:{title:"Cat B"},decoded:false};
 const back={...prior,id:3,decoded:false,photo:{title:"Cat A updated"}};
 const waiting=stage([prior],next);
 const reverted=stage(waiting,back);
 assert.deepEqual(reverted,[{...prior,photo:back.photo,retained:true}]);
 assert.equal(settle(reverted,2,true),reverted);
 assert.deepEqual(stage(settle(waiting,2,true),back),reverted);
 const samePending=stage(waiting,{...next,id:4});
 assert.equal(samePending.length,2);assert.equal(samePending[1].id,2);
});

test("ordinary public eclipse conversation activates verified live photo pipeline without a show command",()=>{
 for(const [spoken,subject] of [["Tell me about solar eclipses","solar eclipse"],["solar eclipse","solar eclipse"],["Explain a lunar eclipse","lunar eclipse"]]){
  assert.equal(actTopic(spoken),subject);
 }
 const hook=read("useHudHudLiveVoicePhotos.ts");
 assert.match(hook,/actTopic\(liveTranscript\)\|\|hudHudLivePhotoSubject\(liveTranscript\)/);
 assert.match(hook,/actTopic\(question\)\|\|hudHudLivePhotoSubject\(question\)/);
 assert.match(hook,/prefetchHudHudTopicPhotos\(subject,controller.signal\)/);
 assert.match(hook,/hudHudPhotoIsRelevant/);
 assert.match(hook,/controller.abort\(\)/);
 assert.equal(actTopic("no images of solar eclipses"),"");
 assert.equal(actTopic("my private medical eclipse report"),"");
});
