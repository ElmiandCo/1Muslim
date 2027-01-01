import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import {hudHudNamedBirdCaption} from "../app/lib/hudhud-public-scene-topics.ts";
import {
 HUDHUD_SINGLE_DIRECTOR_FADE_MS,HUDHUD_SINGLE_DIRECTOR_HOLD_MS,
 HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX,hudHudChooseThreeQueuedPhotos,
 hudHudCinematicTransitionFor,hudHudRapidCueTransition,HUDHUD_RAPID_CUE_TRANSITION_MS
} from "../app/lib/hudhud-single-photo-director.ts";
import {hudHudConversationalWelcome} from "../app/lib/hudhud-conversational-welcome.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const item=(url,title,lane,order)=>({
 photo:{src:"https://images.example.org/"+url+".jpg",title,source:"Verified source"},
 lane,order
});

test("one initial verified photo is held; up to eight candidates share one director",()=>{
 const photoA=item("first","Engine oil in vehicle","scene",0);
 const photoB=item("second","Engine oil lubrication process","rotation",1);
 const photoC=item("third","Engine oil cooling system","spoken",2);
 const photoD=item("fourth","Engine oil scene","spoken",3);
 assert.equal(HUDHUD_SINGLE_DIRECTOR_HOLD_MS,3200);
 assert.equal(HUDHUD_SINGLE_DIRECTOR_FADE_MS,1000);
 assert.equal(HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX,8);
 assert.equal(hudHudChooseThreeQueuedPhotos([photoA,photoB,photoC,photoD],
  photoA.photo.src,"Engine oil cooling",[])?.photo.src,photoC.photo.src);
 assert.equal(hudHudChooseThreeQueuedPhotos([photoA,photoB,photoC,photoD],
  null,"Engine oil cooling",[])?.photo.src,photoC.photo.src);
 // Later sources join one ranked queue rather than create competing timers.
 assert.equal(hudHudChooseThreeQueuedPhotos([photoA,photoB,photoC,photoD],
  photoA.photo.src,"Engine oil lubrication",[])?.photo.src,photoC.photo.src);
 assert.equal(hudHudChooseThreeQueuedPhotos([photoA],photoA.photo.src,
  "Engine oil",[]),null);
});
test("recently shown frames lose priority to the next relevant contender",()=>{
 const a=item("a","Cat in home","scene",0),b=item("b","Cat resting","rotation",1),
  c=item("c","Cat walking","rotation",2);
 assert.equal(hudHudChooseThreeQueuedPhotos([a,b,c],a.photo.src,
  "Cat walking",[b.photo.src])?.photo.src,c.photo.src);
 assert.equal(hudHudChooseThreeQueuedPhotos([a,b,c],a.photo.src,
  "Cat walking",[b.photo.src,c.photo.src]),null);
 assert.equal(hudHudChooseThreeQueuedPhotos([a,b,c],a.photo.src,
  "Cat walking",[])?.photo.src,c.photo.src);
 assert.equal(hudHudChooseThreeQueuedPhotos([
  {photo:{src:"javascript:alert(1)",title:"Cat"},lane:"spoken",order:0},b
 ],null,"Cat",[])?.photo.src,b.photo.src);
});
test("premium variants are exclusively one of six 1.5 second transitions",()=>{
 const css=read("app/components/hudhud-layered-presentation.css");
 const variants=new Set(["fade","slide","drop","drop-right","gradient","swipe"]);
 for(let i=0;i<100;i++)assert.ok(variants.has(hudHudCinematicTransitionFor("https://example.org/"+i+".jpg",i)));
 for(const key of [...variants].filter(x=>x!=="fade"))
  assert.match(css,new RegExp('data-transition="'+key+'"'));
 assert.match(css,/hldPhotoCurrent\{[\s\S]*?1500ms cubic-bezier/);
 assert.match(css,/hldPhotoPrevious/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
test("one cue director owns swaps; rejected images clear and late batches cannot displace first photo",()=>{
 const hook=read("app/lib/use-hudhud-single-photo-director.ts");
 const layered=read("app/components/HudHudLayeredPresentation.tsx");
 assert.match(hook,/const st=state.current/);
 assert.doesNotMatch(hook,/\b(?:setTimeout|setInterval)\s*\(/);
 assert.match(hook,/hudHudChooseThreeQueuedPhotos\(safe,null,spokenContext\)/);
 assert.match(hook,/st\.current=next/);
 assert.match(hook,/!blocked.includes\(item.photo.src\)/);
 assert.match(hook,/const retained=st.current\?safe.find/);
 assert.match(hook,/st\.key!==presentationKey/);
 assert.doesNotMatch(layered,/setScenePhotoTick|setInterval\(\(\)=>setScenePhotoTick/);
 assert.match(layered,/useHudHudSinglePhotoDirector\(\{/);
 assert.match(layered,/if\(syncedPhoto\?\.src\)offer\(syncedPhoto,"spoken"\)/);
 assert.match(layered,/offer\(automaticPhoto,"scene"\)/);
 assert.match(layered,/if\(!syncedCue\)for\(const entry of scenePhotoPool\)offer\(entry,"rotation"\)/);
 assert.match(layered,/const renderPhoto=photo\|\|heldPicture;/);
 assert.match(layered,/renderPhoto&&hasLoadedPicture\?<><div className="hldPhotoCrossfade" data-transition=\{hudHudCinematicTransitionFor\(renderPhoto\.src,visualIndex\)\}/);
 assert.match(layered,/<img className="hldPhotoCurrent" key=\{renderPhoto\.src\} data-ready=\{shownPhotoSrc===renderPhoto\.src\?"true":"false"\}\s*src=\{renderPhoto\.src\}/);
 assert.match(layered,/onError=\{\(\)=>imageLoadFailed\(renderPhoto\.src\)\}/);
});
test("the actually visible Search Home image shares the same director, never its own slideshow",()=>{
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-cards.css");
 assert.match(stage,/onDirectedPhotoChange\?\.\(photo\)/);
 assert.match(home,/onDirectedPhotoChange=\{acceptDirectedPhoto\}/);
 assert.match(home,/const requestedDirectedUrl=hasReply\?safeGalleryUrl\(activeDirectedPhoto\?\.src\):null/);
 assert.match(home,/const directedUrl=requestedDirectedUrl&&directedSourceImage&&/);
 assert.match(home,/hasReply\?\(manualPhoto\?photoUrl:directedUrl\|\|photoUrl\)/);
 assert.match(home,/previousPresentedUrl&&<img className="shcPresentPrevious"/);
 assert.match(home,/className=\{hasReply\?"shcPresentCurrent"/);
 assert.match(home,/onLoad=\{async event=>\{[\s\S]*?await decodeHomePhoto\(img,imageUrl\)[\s\S]*?if\(!ready\)\{failHomePhoto\(imageUrl\);return\}[\s\S]*?if\(!presentationVisible\)fastPhoto\.onPhotoLoaded\(imageUrl\);\s*if\(hasReply\)homePhotoReady\(imageUrl\)/);
 assert.match(css,/shcPresentCurrent\[data-ready="true"\]\{/);
 assert.match(css,/animation:shcPhotoDirectorFade 1500ms/);
 assert.doesNotMatch(home,/setScenePhotoTick|setInterval\(\(\)=>setScenePhotoTick/);
});
test("only an explicitly armed microphone can interrupt slides and hiding the page disarms it",()=>{
 const member=read("app/search/SearchMemberHome.tsx"),
  guest=read("app/lib/use-hudhud-guest-voice-caption.ts");
 assert.match(member,/speaking\|\|Boolean\(homeStoryboard\?\.playing\)\|\|speechPending/);
 assert.match(member,/listening\|\|bargeInActive/);
 assert.match(member,/if\(document.hidden\)\{disarmMic\(\);stopAudio\(\)\}/);
 assert.match(member,/micEnabledByTap\.current=false;\s*setPaused\(true\);stopRecognition\(\)/);
 assert.match(member,/enabled:micEnabledByTap.current&&autoMicEnabled/);
 assert.match(guest,/wanted\.current=true/);
 assert.match(guest,/document.hidden\)stopListening\(\)/);
 assert.match(guest,/rec\.continuous=true/);
 assert.doesNotMatch(member,/MediaRecorder/);
});
test("greetings are warm, Islamically grounded, varied and never claim secretly listening",()=>{
 const six=Array.from({length:6},(_,d)=>hudHudConversationalWelcome("Amina",null,1_800_000_000_000+d*86400000));
 assert.equal(new Set(six).size,6);
 assert.ok(six.every(s=>s.includes("As-salamu alaykum")));
 assert.ok(six.some(s=>s.includes("wa rahmatullahi wa barakatuh")));
 assert.ok(six.some(s=>/hey|what's going on|good to see/i.test(s)));
 assert.ok(six.every(s=>!/I'm recording|always listening|phone control/i.test(s)));
});


test("owner screenshot: correct blue jay is never replaced by a pelican in the same spoken beat",()=>{
 const blue=item("blue-jay","Blue jay perched in a tree","scene",0);
 const pelican=item("pelican","Australian pelican on water","spoken",1);
 const context="Blue Jays are striking, medium-sized birds.";
 assert.equal(hudHudChooseThreeQueuedPhotos([pelican,blue],null,context,[])?.photo.src,blue.photo.src);
 assert.equal(hudHudChooseThreeQueuedPhotos([pelican],null,context,[]),null);
 assert.equal(hudHudChooseThreeQueuedPhotos([pelican],blue.photo.src,context,[blue.photo.src]),null);
 const hook=read("app/lib/use-hudhud-single-photo-director.ts");
 assert.match(hook,/hudHudChooseThreeQueuedPhotos\(\[item\],null,spokenContext\)/);
 assert.match(hook,/return eligible.find/);
});


// Execute the actual paused director hook against a deterministic hook/effect
// harness, without network, real timers or a browser. UI integration still
// runs in the existing build and browser suites.

function exerciseDirectorHook(loadHook,choose,namedBird,hold,max){
 const cases=[];
 function makeRunner(){
  const slots=[],effects=[];let cursor=0;
  const useState=initial=>{const i=cursor++;if(!(i in slots))slots[i]=initial;
   return [slots[i],value=>{slots[i]=typeof value==="function"?value(slots[i]):value}];};
  const useRef=initial=>{const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i];};
  const useEffect=(callback,deps)=>{const i=cursor++;const prior=slots[i];
   if(!prior||deps.some((x,j)=>!Object.is(x,prior.deps[j]))||deps.length!==prior.deps.length){
    effects.push(()=>{prior?.cleanup?.();slots[i]={deps,cleanup:callback()};});
   }};
  const use=loadHook(useState,useRef,useEffect,choose,namedBird,hold,max);
  return props=>{cursor=0;const before=use(props);while(effects.length)effects.shift()();
   cursor=0;const after=use(props);while(effects.length)effects.shift()();return {before,after};};
 }
 const src=s=>"https://images.example.org/"+s+".jpg";
 const item=(s,title=s)=>({photo:{src:src(s),title,source:"Verified source"},lane:"scene",order:0});
 const a=item("cat","Cat"),b=item("dog","Dog"),c=item("cat2","Cat sleeping"),blue=item("jay","Blue jay"),pelican=item("pelican","Pelican");
 const base={presentationKey:"one",sceneKey:"a",spokenContext:"Cat",playing:false,pinned:null,blocked:[]};
 const check=(name,actual,expected)=>cases.push({name,actual:actual?.src??null,expected:expected?.photo.src??null});
 let render=makeRunner();
 check("initial",render({...base,contenders:[a]}).after,a);
 check("next scene",render({...base,sceneKey:"b",spokenContext:"Dog",contenders:[b]}).after,b);
 check("back to seen scene",render({...base,contenders:[a]}).after,a);
 render=makeRunner();render({...base,contenders:[a]});
 check("same scene stale frame hidden immediately",render({...base,contenders:[c]}).before,null);
 check("same scene replacement while paused",render({...base,contenders:[c]}).after,c);
 check("empty eligible list",render({...base,contenders:[]}).after,null);
 check("late seen source returns",render({...base,contenders:[c]}).after,c);
 check("blocked only",render({...base,contenders:[c],blocked:[c.photo.src]}).after,null);
 check("blocked candidate cannot reopen",render({...base,contenders:[c],blocked:[c.photo.src]}).after,null);
 render=makeRunner();render({...base,contenders:[a]});
 const newTurn=render({...base,presentationKey:"two",spokenContext:"Dog",contenders:[b]});
 check("new turn hides old before effects",newTurn.before,null);check("new turn selects new",newTurn.after,b);
 render=makeRunner();render({...base,spokenContext:"Blue jay",contenders:[blue]});
 check("named bird mismatch",render({...base,spokenContext:"Blue jay",contenders:[pelican]}).after,null);
 check("named bird recovers",render({...base,spokenContext:"Blue jay",contenders:[pelican,blue]}).after,blue);
 render=makeRunner();render({...base,spokenContext:"Birds",contenders:[pelican]});
 const exact=render({...base,spokenContext:"Blue jay",contenders:[pelican,blue]});
 check("late ineligible candidate cannot remain painted before effects",exact.before,null);
 check("eligible exact candidate replaces stale frame",exact.after,blue);
 render=makeRunner();render({...base,spokenContext:"Blue jay",contenders:[blue]});
 const corrected={...blue,photo:{...blue.photo,title:"Australian pelican"}};
 const correctedFrame=render({...base,spokenContext:"Blue jay",contenders:[corrected]});
 check("corrected caption on same URL rejects existing frame immediately",correctedFrame.before,null);
 check("corrected caption cannot keep invalid selected image",correctedFrame.after,null);
 const recovery=render({...base,spokenContext:"Blue jay",contenders:[corrected,item("jay2","Blue jay in flight")]});
 check("corrected source does not prevent later valid recovery",recovery.after,item("jay2","Blue jay in flight"));
 // Documentary hero first, one approved supporting visual during a long
 // explanation, and the hero again for its summary. No timer or new media.
 render=makeRunner();
 const schoolHero=item("water-cycle","Water cycle"),support={
  ...item("evaporation","Water cycle evaporation"),lane:"rotation",order:1
 };
 const school={...base,presentationKey:"school",sceneKey:"water",playing:true,
  narrationLength:240,spokenContext:"Water cycle evaporation",contenders:[schoolHero,support]};
 check("documentary opens on key image",render({...school,narrationChar:0}).after,schoolHero);
 check("documentary uses related visual mid-explanation",render({...school,narrationChar:140}).after,support);
 check("documentary returns key visual for summary",render({...school,narrationChar:215}).after,schoolHero);
 check("paused documentary keeps chosen frame",render({...school,narrationChar:140,playing:false}).after,schoolHero);
 check("short narration stays on key visual",render({...school,playing:true,
  narrationLength:70,narrationChar:50}).after,schoolHero);
 check("new session never inherits previous visual",render({...school,presentationKey:"next-school",
  narrationChar:0,contenders:[]}).after,null);
 render=makeRunner();render({...base,contenders:[a]});
 const credit={...a,photo:{...a.photo,title:"Cat resting",source:"Updated verified source"}};
 const updated=render({...base,contenders:[credit]});
 cases.push({name:"same URL caption updated immediately",actual:updated.before?.title,expected:credit.photo.title});
 cases.push({name:"same URL attribution updated immediately",actual:updated.after?.source,expected:credit.photo.source});
 return cases;
}

test("recover eligible photos after revisiting, correction, slow batches and pause without replaying blocked images",()=>{
 const raw=read("app/lib/use-hudhud-single-photo-director.ts");
 const js=stripTypeScriptTypes(raw,{mode:"strip"}).replace(/^import[\s\S]*?;\s*/gm,"").replace("export function useHudHudSinglePhotoDirector","function useHudHudSinglePhotoDirector");
 const loadHook=new Function("useState","useRef","useLayoutEffect","hudHudChooseThreeQueuedPhotos","hudHudNamedBirdCaption","HUDHUD_SINGLE_DIRECTOR_HOLD_MS","HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX",js+"\nreturn useHudHudSinglePhotoDirector;");
 for(const c of exerciseDirectorHook(loadHook,hudHudChooseThreeQueuedPhotos,hudHudNamedBirdCaption,HUDHUD_SINGLE_DIRECTOR_HOLD_MS,HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX))
  assert.equal(c.actual,c.expected,c.name);
});


test("portrait decode shares the retrieval deadline and releases a stalled worker",async()=>{
 const raw=read("app/search/useHudHudPortraits.ts");
 const start=raw.indexOf("export function decodeHudHudPortrait");
 const end=raw.indexOf("const identity=",start);
 assert.ok(start>=0&&end>start);
 const js=stripTypeScriptTypes(raw.slice(start,end),{mode:"strip"}).replace("export function","function");
 const images=[];
 class FakeImage{
  constructor(){
   images.push(this);this.naturalWidth=0;this.naturalHeight=0;
   this.promise=new Promise((resolve,reject)=>{this.pass=resolve;this.fail=reject});
  }
  decode(){return this.promise}
  removeAttribute(name){if(name==="src")this.src=""}
 }
 const decode=new Function("Image",js+"\nreturn decodeHudHudPortrait")(FakeImage);
 const url="https://upload.wikimedia.org/example.jpg";
 let controller=new AbortController(),pending=decode(url,controller.signal);
 images.at(-1).naturalWidth=1;images.at(-1).naturalHeight=1;images.at(-1).pass();
 assert.equal(await pending,true,"real pixels accepted");
 controller=new AbortController();pending=decode(url,controller.signal);
 images.at(-1).pass();
 assert.equal(await pending,false,"zero pixels rejected");
 controller=new AbortController();pending=decode(url,controller.signal);
 images.at(-1).fail(new Error("decode error"));
 assert.equal(await pending,false,"broken image rejected");
 controller=new AbortController();pending=decode(url,controller.signal);
 const late=images.at(-1);
 let released=false;
 pending.then(()=>{released=true});
 await Promise.resolve();
 assert.equal(released,false,"worker is waiting for pixels");
 controller.abort();await Promise.resolve();await Promise.resolve();
 assert.equal(released,true,"deadline or turn cancellation releases worker even if decode never resolves");
 assert.equal(await pending,false);
 assert.equal(late.src,"","cancelled source cleared");
 late.naturalWidth=1;late.naturalHeight=1;late.pass();
 assert.equal(await pending,false,"late completion cannot be promoted");
 controller=new AbortController();controller.abort();
 const count=images.length;
 assert.equal(await decode(url,controller.signal),false);
 assert.equal(images.length,count,"already cancelled request never starts an image");
 // Both worker slots use the same bounded decoder and skip failed pixels.
 assert.match(raw,/setTimeout\(stop,14000\)/);
 assert.match(raw,/if\(!await decodeHudHudPortrait\(photo.imageUrl,request.signal\)\|\|\s*request.signal.aborted\|\|controller.signal.aborted\)continue/);
 assert.match(raw,/finally\{clearTimeout\(timer\);controller.signal.removeEventListener/);
 assert.match(raw,/Promise.all\(\[worker\(\),worker\(\)\]\)/);
});

test("portrait frame follows the spoken identity through slow retrieval, continuation and rewind",()=>{
 const raw=read("app/search/useHudHudPortraits.ts");
 const start=raw.indexOf("const identity=");
 const end=raw.indexOf("// The scene clock",start);
 assert.ok(start>=0&&end>start);
 const js=stripTypeScriptTypes(raw.slice(start,end),{mode:"strip"}).replace("export function","function");
 const timeline=read("app/lib/hudhud-person-timeline.ts");
 const spoken=stripTypeScriptTypes(timeline.slice(timeline.indexOf("export function spokenPerson")),{mode:"strip"}).replace("export function","function");
 const select=new Function(spoken+"\n"+js+"\nreturn selectHudHudPortraitFrame;")();
 
 const a={title:"John Adams"},b={title:"James Monroe"};
 const cues=[{scene:0,start:0,name:a.title,role:"president"},
  {scene:0,start:30,name:b.title,role:"president"},
  {scene:2,start:12,name:a.title,role:"president"}];
 const scenes=[{narration:"John Adams served one term.   James Monroe served two."},
  {narration:"He was president for two terms."},{narration:"Next comes: John Adams."},
  {narration:"The White House is a building."},{narration:"He served one term."}];
 const onlyA=new Map([["president:John Adams",a]]),onlyB=new Map([["president:James Monroe",b]]);
 const both=new Map([...onlyA,...onlyB]);
 const cases=[
  ["first name",0,0,onlyA,true,a],
  ["before the next name",0,29,onlyA,true,a],
  ["new name missing",0,30,onlyA,true,null],
  ["late previous name cannot displace new",0,31,both,true,b],
  ["rewind ignores future portrait",0,0,onlyB,true,null],
  ["pronoun continuation waits for exact person",1,0,onlyA,true,null],
  ["pronoun continuation uses timeline predecessor",1,0,both,true,b],
  ["next scene before explicit cue",2,0,both,true,null],
  ["next named scene",2,12,both,true,a],
  ["non-person scene",3,0,both,false,null],
  ["discontinuous pronoun cannot resurrect portrait",4,0,both,false,null],
  ["new turn no ready map",0,30,undefined,true,null]
 ];
 for(const [label,scene,offset,items,active,photo] of cases)
  assert.deepEqual(select(cues,scenes,scene,offset,items),{active,photo},label);

 assert.match(raw,/return selectHudHudPortraitFrame\(cues,scenes,scene,offset,ready\?\.turn===turn\?ready.items:undefined\)/);
});


test("Home DOM image decode releases stalled frames, rejects stale pixels and clears its timer",async()=>{
 const raw=read("app/lib/hudhud-rendered-photo.ts");
 const start=raw.indexOf("export async function decodeHomePhoto");
 const end=raw.indexOf("export function watchHomePhoto",start);
 assert.ok(start>=0&&end>start);
 const js=stripTypeScriptTypes(raw.slice(start,end),{mode:"strip"}).replace("export async function","async function");
 const timers=new Map();let timerId=0;
 const decode=new Function("setTimeout","clearTimeout",js+"\nreturn decodeHomePhoto;")(
  (fn,ms)=>{assert.equal(ms,4000);timers.set(++timerId,fn);return timerId},
  id=>timers.delete(id));
 const url="https://images.example.org/cat.jpg";
 const fake=()=>{
  let pass,fail;
  const p=new Promise((resolve,reject)=>{pass=resolve;fail=reject});
  return {img:{complete:true,naturalWidth:50,naturalHeight:50,currentSrc:url,src:url,isConnected:true,decode:()=>p},pass,fail};
 };
 for(const scenario of ["success","error","zero pixels","stale source","detached","timeout"]){
  const f=fake(),pending=decode(f.img,url);
  if(scenario==="error")f.fail(new Error("broken"));
  else if(scenario==="timeout")for(const fn of timers.values())fn();
  else{
   if(scenario==="zero pixels")f.img.naturalWidth=0;
   if(scenario==="stale source")f.img.currentSrc=url+"?new";
   if(scenario==="detached")f.img.isConnected=false;
   f.pass();
  }
  assert.equal(await pending,scenario==="success",scenario);
  assert.equal(timers.size,0,scenario+" timer cleanup");
  if(scenario==="timeout"){f.pass();assert.equal(await pending,false,"late completion remains rejected")}
 }
});

function exerciseDirectorPaint(loadHook,choose,namedBird,hold,max){
 const cases=[];
 const item=(id,title,lane="scene",order=0)=>({photo:{src:"https://images.example.org/"+id+".jpg",title,source:"Verified source"},lane,order});
 const a=item("cat","Cat"),b=item("dog","Dog"),c=item("cat2","Cat resting","rotation",1);
 const base={presentationKey:"one",sceneKey:"a",spokenContext:"Cat",playing:false,pinned:null,blocked:[]};
 function runner(){
  const slots=[],layout=[],passive=[],timers=new Map();let cursor=0,dirty=false,props,photo,id=0;
  const useState=initial=>{const i=cursor++;if(!(i in slots))slots[i]=initial;
   return [slots[i],value=>{const n=typeof value==="function"?value(slots[i]):value;
    if(!Object.is(n,slots[i])){slots[i]=n;dirty=true}}];};
  const useRef=initial=>{const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i]};
  const effect=queue=>(callback,deps)=>{const i=cursor++,prior=slots[i];
   if(!prior||deps.length!==prior.deps.length||deps.some((x,j)=>!Object.is(x,prior.deps[j]))){
    slots[i]={deps,cleanup:prior?.cleanup};
    queue.push(()=>{prior?.cleanup?.();slots[i].cleanup=callback()});
   }};
  const use=loadHook(useState,useRef,effect(passive),effect(layout),choose,namedBird,hold,max,
   {hidden:false},fn=>{timers.set(++id,fn);return id},timer=>timers.delete(timer));
  function render(){
   for(let limit=0;limit<20;limit++){
    cursor=0;dirty=false;photo=use(props);
    while(layout.length)layout.shift()();
    if(!dirty)return photo;
   }
   throw new Error("layout reconciliation did not settle");
  }
  return {paint(p){props=p;return render()},
   settle(){while(passive.length){while(passive.length)passive.shift()();render()}return photo},
   count:()=>timers.size,
   fire(){const batch=[...timers.values()];timers.clear();for(const fn of batch)fn();return render()}};
 }
 const check=(name,actual,expected)=>cases.push({name,actual,expected});
 let r=runner();
 check("first eligible candidate before paint",r.paint({...base,contenders:[a]})?.src??null,a.photo.src);r.settle();
 check("same subject survives late batch",r.paint({...base,contenders:[a,c]})?.src??null,a.photo.src);r.settle();
 check("new scene eligible candidate before paint",r.paint({...base,sceneKey:"b",spokenContext:"Dog",contenders:[b]})?.src??null,b.photo.src);r.settle();
 check("new turn eligible candidate before paint",r.paint({...base,presentationKey:"two",contenders:[a]})?.src??null,a.photo.src);r.settle();
 check("blocked current replaced before paint",r.paint({...base,presentationKey:"two",contenders:[a,c],blocked:[a.photo.src]})?.src??null,c.photo.src);r.settle();
 check("no verified candidate stays empty for caller fallback",r.paint({...base,presentationKey:"three",contenders:[]})?.src??null,null);r.settle();
 r=runner();r.paint({...base,contenders:[a,c],playing:true});r.settle();
 check("no rotation clock while playing",r.count(),0);
 check("pause keeps photo before paint",r.paint({...base,contenders:[a,c]})?.src??null,a.photo.src);
 check("pause cancels old clock before paint",r.count(),0);r.settle();
 r.paint({...base,contenders:[a,c],playing:true});
 check("resume never arms a photo rotation clock",r.count(),0);r.settle();
 check("elapsed time alone cannot displace the eligible subject",r.fire()?.src??null,a.photo.src);
 check("repeated same subject stays held across a cue",r.paint({...base,sceneKey:"same-subject-repeat",contenders:[a,c],playing:true})?.src??null,a.photo.src);
 check("actual new subject replaces the old image",r.paint({...base,sceneKey:"b",spokenContext:"Dog",contenders:[b],playing:true})?.src??null,b.photo.src);
 check("return to a previously seen subject is allowed",r.paint({...base,contenders:[a],playing:true})?.src??null,a.photo.src);
 r=runner();r.paint({...base,contenders:[a,c],playing:true});r.settle();
 check("new turn without media cannot inherit old photo",r.paint({...base,presentationKey:"two",contenders:[]})?.src??null,null);
 check("new turn cancels previous clock before paint",r.count(),0);r.settle();
 return cases;
}

test("eligible image selection and pause cancellation reconcile before the next paint",()=>{
 const raw=read("app/lib/use-hudhud-single-photo-director.ts");
 const js=stripTypeScriptTypes(raw,{mode:"strip"}).replace(/^import[\s\S]*?;\s*/gm,"").replace("export function useHudHudSinglePhotoDirector","function useHudHudSinglePhotoDirector");
 const loadHook=new Function("useState","useRef","useEffect","useLayoutEffect","hudHudChooseThreeQueuedPhotos","hudHudNamedBirdCaption","HUDHUD_SINGLE_DIRECTOR_HOLD_MS","HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX","document","setTimeout","clearTimeout",js+"\nreturn useHudHudSinglePhotoDirector;");
 for(const c of exerciseDirectorPaint(loadHook,hudHudChooseThreeQueuedPhotos,hudHudNamedBirdCaption,HUDHUD_SINGLE_DIRECTOR_HOLD_MS,HUDHUD_SINGLE_DIRECTOR_QUEUE_MAX))
  assert.equal(c.actual,c.expected,c.name);
});

test("rapid distinct spoken cues use one bounded transition; long passages and repeated subjects do not",()=>{
 const a={start:0,query:"Transformers 2007"},b={start:90,query:"Revenge of the Fallen 2009"},c={start:170,query:"Transformers 2007"};
 assert.equal(HUDHUD_RAPID_CUE_TRANSITION_MS,280);
 assert.equal(hudHudRapidCueTransition([a,b,c],a),"rapid-left");
 assert.equal(hudHudRapidCueTransition([a,b,c],b),"rapid-right");
 assert.equal(hudHudRapidCueTransition([a,b,c],c),"rapid-left");
 assert.equal(hudHudRapidCueTransition([a,{start:50,query:a.query}],a),null);
 assert.equal(hudHudRapidCueTransition([a,{start:450,query:b.query}],a),null);
 for(const path of ["app/components/HudHudLayeredPresentation.tsx","app/search/SearchHudHudCardStack.tsx"]){
  assert.match(read(path),/data-rapid-transition=/);
  assert.match(read(path),/hudHudPhotoMatchesSpokenCue/);
 }
 for(const path of ["app/components/hudhud-layered-presentation.css","app/search/search-hudhud-cards.css"]){
  assert.match(read(path),/280ms/);assert.match(read(path),/prefers-reduced-motion:reduce/);
 }
});


test("director treats resized variants as one source asset during narration",()=>{
 const a=item("road","Family road trip","scene",0);
 const resized={...a,photo:{...a.photo,src:a.photo.src+"?w=900"},lane:"spoken",order:1};
 const b=item("family","Family road trip","scene",2);
 const context="Family road trip";
 assert.equal(hudHudChooseThreeQueuedPhotos([resized,b],a.photo.src,context)?.photo.src,b.photo.src);
 assert.equal(hudHudChooseThreeQueuedPhotos([resized,b],null,context,[a.photo.src])?.photo.src,b.photo.src);
 assert.equal(hudHudChooseThreeQueuedPhotos([resized],a.photo.src,context),null);
 assert.equal(hudHudChooseThreeQueuedPhotos([resized],null,context,[a.photo.src]),null);
 assert.equal(hudHudChooseThreeQueuedPhotos([a,resized,b],null,context)?.photo.src,resized.photo.src);
 const first={...a,photo:{...a.photo,src:"https://images.example.org/view?id=1"}};
 const second={...resized,photo:{...resized.photo,src:"https://images.example.org/view?id=2"}};
 assert.equal(hudHudChooseThreeQueuedPhotos([first,second],first.photo.src,context)?.photo.src,second.photo.src);
 const duplicates=Array.from({length:8},(_,i)=>({...a,order:i+1,photo:{...a.photo,src:a.photo.src+"?w="+(i+10)}}));
 assert.equal(hudHudChooseThreeQueuedPhotos([a,...duplicates,{...b,lane:"spoken",order:20}],null,context)?.photo.src,b.photo.src);
});

test("fresh spoken cue is not starved by the first eight queue entries",()=>{
 const earlier=Array.from({length:8},(_,i)=>item("earlier"+i,"Family road trip","rotation",i));
 const meal=item("meal","Halal food meal","spoken",20);
 const prayer=item("prayer","Prayer Salah","scene",21);
 const late=item("late","Road trip","rotation",22);
 const seen=earlier.map(x=>x.photo.src);
 assert.equal(hudHudChooseThreeQueuedPhotos([...earlier,meal],null,"Halal food meal")?.photo.src,meal.photo.src);
 assert.equal(hudHudChooseThreeQueuedPhotos([...earlier,meal],null,"Halal food meal",seen)?.photo.src,meal.photo.src);
 assert.equal(hudHudChooseThreeQueuedPhotos([...earlier,prayer],null,"Prayer Salah",seen.map(src=>src+"?w=320"))?.photo.src,prayer.photo.src);
 assert.equal(hudHudChooseThreeQueuedPhotos(earlier,null,"Family road trip",seen),null);
 assert.equal(hudHudChooseThreeQueuedPhotos([...earlier,meal,prayer,late],meal.photo.src,"Prayer Salah",seen)?.photo.src,prayer.photo.src);
 const tied={...late,photo:{...late.photo,src:"https://images.example.org/other.jpg"},order:23};
 assert.equal(hudHudChooseThreeQueuedPhotos([late,tied],null,"Road trip")?.photo.src,late.photo.src);
});


test("Director cannot rotate to another rendition of the already displayed original",()=>{
 const a=item("first","Family praying together","scene",0);
 const alias=item("alias","Family praying together","spoken",1);
 const b=item("meal","Family sharing halal meal","rotation",2);
 a.photo.pageUrl=alias.photo.pageUrl="https://commons.wikimedia.org/wiki/File:Family_prayer.jpg";
 assert.equal(hudHudChooseThreeQueuedPhotos([a,alias,b],a.photo.src,"Family prayer")?.photo.src,b.photo.src);
 assert.equal(hudHudChooseThreeQueuedPhotos([a,alias,b],null,"Family prayer",[a.photo.src])?.photo.src,b.photo.src);
 assert.equal(hudHudChooseThreeQueuedPhotos([a,alias],alias.photo.src,"Family prayer"),null);
 // Normal article pages can contain several distinct photos.
 a.photo.pageUrl=alias.photo.pageUrl="https://example.org/family";
 assert.equal(hudHudChooseThreeQueuedPhotos([a,alias],a.photo.src,"Family prayer")?.photo.src,alias.photo.src);
 const hook=read("app/lib/use-hudhud-single-photo-director.ts");
 assert.ok(hook.includes("x.photo.source,x.photo.pageUrl"));
 assert.ok(hook.includes("previous?.pageUrl===next?.pageUrl"));
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 assert.ok(stage.includes("photo?.source,photo?.pageUrl,photo?.pinned"));
 assert.ok(stage.includes("line.content,candidate.pageUrl)&&"));
});
