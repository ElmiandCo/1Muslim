import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {planHomeFrames} from "../app/lib/hudhud-continuity.ts";
import {
 hudHudOpenPublicPhotoSubject,hudHudOpenNarrationPhotoCues,hudHudOpenPhotoTopics
} from "../app/lib/hudhud-open-visual-intent.ts";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const explanation=[
 "Engine oil protects moving vehicle parts:",
 "1. **Lubrication:** reduces friction on engine surfaces.",
 "2. **Cooling:** carries heat away from critical areas.",
 "3. **Cleaning:** captures dirt and deposits."
].join("\n");

test("novel everyday objects automatically become SAFE source photo topics without manually adding a catalog entry",()=>{
 assert.equal(hudHudOpenPublicPhotoSubject("What does engine oil do?"),"engine oil");
 assert.equal(hudHudOpenPublicPhotoSubject("Tell me about octopuses"),"octopuses");
 assert.equal(hudHudOpenPublicPhotoSubject("How do jellyfish move?"),"jellyfish");
 assert.equal(hudHudOpenPublicPhotoSubject("Explain hydroponic greenhouses"),"hydroponic greenhouses");
 assert.equal(hudHudOpenPublicPhotoSubject("Microscopes"),"Microscopes");
 assert.equal(hudHudOpenPublicPhotoSubject("What are the best coffee grinders?"),"best coffee grinders");
 assert.equal(hudHudOpenPublicPhotoSubject("Tell me about my coworker's car"),null);
 assert.equal(hudHudOpenPublicPhotoSubject("What is my account password?"),null);
 assert.equal(hudHudOpenPublicPhotoSubject("Show photos of a patient medical record"),null);
 assert.equal(hudHudOpenPublicPhotoSubject("Please, no images of octopuses"),null);
 assert.equal(hudHudOpenPublicPhotoSubject("Recite Qur'an Surah Al-Fatiha"),null);
 assert.equal(hudHudOpenPublicPhotoSubject("https://private.local/file"),null);
 assert.equal(hudHudOpenPublicPhotoSubject("Tell me about user@example.com"),null);
});

test("narrated numbered headings get their own exact short source subjects and speech offsets",()=>{
 assert.deepEqual(hudHudOpenPhotoTopics("What does engine oil do?",explanation),[
  "engine oil","engine oil Lubrication","engine oil Cooling","engine oil Cleaning"
 ]);
 const cues=hudHudOpenNarrationPhotoCues("What does engine oil do?",explanation);
 assert.equal(cues.length,3);
 for(const cue of cues){
  assert.ok(explanation.slice(cue.start).startsWith(cue.spoken));
  assert.ok(cue.query.startsWith("engine oil "));
  assert.ok(cue.query.length<90);
 }
 assert.deepEqual(hudHudOpenNarrationPhotoCues("Tell me about my coworker",explanation),[]);
 assert.deepEqual(hudHudOpenNarrationPhotoCues("Tell me about octopuses","1. Conclusion\n2. In Summary"),[]);
});

test("existing HudHud picture and synced speech director serve ordinary topics automatically",()=>{
 const {subject,director,visualTrack,spokenPhotos,relevance}=hudHudMediaTestModules();
 assert.equal(subject.hudHudImageSubject("What does engine oil do?",explanation),null);
 const plan=director.planHudHudMedia("What does engine oil do?",explanation);
 assert.equal(plan.subject,"engine oil");
 assert.deepEqual(plan.topics.slice(0,4),hudHudOpenPhotoTopics("What does engine oil do?",explanation));
 assert.ok(plan.photoTarget>=6);
 const cues=visualTrack.hudHudVisualKeywordCues("What does engine oil do?",explanation);
 assert.ok(cues.some(cue=>cue.query==="engine oil Lubrication"));
 assert.ok(cues.some(cue=>cue.query==="engine oil Cooling"));
 const lubrication=cues.find(cue=>cue.query==="engine oil Lubrication");
 assert.ok(lubrication);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Engine oil lubrication process in a motor",lubrication),true);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Landscape photos of mountains",lubrication),false);
 assert.equal(relevance.hudHudPhotoIsRelevant("Engine oil being poured into a car","engine oil",explanation),true);
 assert.equal(relevance.hudHudPhotoIsRelevant("Cheetah at a zoo","engine oil",explanation),false);
});

test("real source-caption ranker accepts octopus singular vs plural and rejects unrelated wildlife",()=>{
 const {rank}=hudHudMediaTestModules();
 const images=[
  {title:"Blue-ringed octopus underwater photograph",
   pageUrl:"https://example.com/octopus",imageUrl:"https://example.com/octopus.jpg",
   thumbnailUrl:"https://example.com/octopus-thumb.jpg",source:"example.com"},
  {title:"African elephant herd at sunset",
   pageUrl:"https://example.com/elephant",imageUrl:"https://example.com/elephant.jpg",
   thumbnailUrl:"https://example.com/elephant-thumb.jpg",source:"example.com"}
 ];
 assert.deepEqual(rank.rankHudHudImageResults(images,"octopuses").map(x=>x.title),
  ["Blue-ringed octopus underwater photograph"]);
});

test("prior identity-accurate visual subjects, movie posters, privacy and no-image optouts remain intact",()=>{
 const {director,subject}=hudHudMediaTestModules();
 assert.match(director.planHudHudMedia("Tell me about hyenas","Hyenas live in clans").subject||"",/^hyenas?$/i);
 assert.equal(director.planHudHudMedia("Show the Avengers movies chronologically","1. The Avengers (2012)").subject,"Avengers movie poster");
 assert.equal(director.planHudHudMedia("Tell me about Prophet Muhammad","The Prophet taught the people").photoTarget>=0,true);
 assert.equal(director.planHudHudMedia("Tell me about my medical report","Octopuses are intelligent").topics.length,0);
 assert.equal(director.planHudHudMedia("Tell me about octopuses without images","Octopuses live at sea").photoTarget,0);
 assert.equal(subject.hudHudImageSubject("show me a red Lamborghini",""),"red Lamborghini");
});

test("Explore publishes source-credited real images and both narrator cards subscribe without extra AI calls",()=>{
 const bridge=read("app/search/hudhud-home-sourced-photos.ts");
 const rail=read("app/search/SearchFeatureRails.tsx");
 const hook=read("app/search/useHudHudTopicImages.ts");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 assert.match(rail,/publishHomeSourcedPhotos\(lastQuery,photos\)/);
 assert.match(rail,/const publicTopic=planHudHudMedia\(lastQuery,""\)\.subject\|\|lastQuery/);
 assert.match(rail,/encodeURIComponent\(publicTopic\)/);
 assert.match(rail,/publishHomeSourcedPhotos\(query\.trim\(\)\|\|lastQuery,sourced\)/);
 assert.match(hook,/useHomeSourcedPhotos\(question\)/);
 assert.match(hook,/hudHudSharedPhotoMatchesPresentation\(photo\.title,decision\.keywordCues,\s*passage=>hudHudPhotoIsRelevant\(photo\.title,question,passage\),answer\)/);
 assert.match(hook,/hudHudApprovedPlaceVisual\(url,question,answer,photo\.pageUrl\)/);
 assert.match(hook,/const combined=\[\.\.\.curated,\.\.\.shared,\.\.\.searched\]/);
 assert.match(hook,/if\(spaceDiscovery&&!hudHudBroadSpaceCaptionMatches\(photo\.title\)\)return false/);
 assert.match(stack,/if\(spaceDiscovery&&!hudHudBroadSpaceCaptionMatches\(image\.title\)\)return \[\]/);
 assert.doesNotMatch(hook,/spaceFallback|spaceRelevant/);
 assert.doesNotMatch(stack,/spaceRelevant|spaceDiscovery\?sourceImages\[0\]/);
 assert.match(hook,/return matchesContext\(photo\.title,screenQuery\|\|question\)&&topicalTitle\(photo\.title,question\)&&visualEvidence/);
 assert.match(stack,/const relevant=compound\?visualEvidence/);
 assert.match(bridge,/MAX_QUERIES=16/);
 assert.match(bridge,/TTL_MS=180_000/);
 assert.match(bridge,/useSyncExternalStore/);
 assert.doesNotMatch(bridge,/fetch\(|localStorage|sessionStorage|navigator\.sendBeacon|postMessage\(/);
 assert.match(stack,/useHudHudTopicImages\(privateConversation\|\|requestedVerseKey\|\|directionMode\|\|noWebPhotos\?"private":question/); // Qibla/live compass and greetings skip unrelated third-party image searches.
 assert.match(layer,/useHudHudTopicImages\(privateConversation\?"private":question/);
 assert.match(hook,/sourcePhotos\(subject,controller\.signal\)/);
 assert.match(hook,/rankHudHudImageResults\(payload\.results,subject\)/);
 assert.doesNotMatch(bridge,/process\.env|BRAVE_SEARCH_API_KEY|OPENAI_API_KEY/);
});

test("an explicit unavailable photo keeps its honest fallback and does not silently restart public retrieval",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(stack,/const noWebPhotos=[^\n]*line\?\.homeVisual==="unavailable"/);
 assert.match(stack,/const presentationVisible=[^\n]*line\?\.homeVisual!=="unavailable"/);
 assert.match(stack,/if\(line\?\.homeVisual==="unavailable"(?:\|\|[^)]*)?\)return \[\];/);
 assert.match(stack,/Verified image unavailable/);
 assert.match(stack,/Slide \{sceneIndex\+1\} of \{scenes\.length\}/);
 assert.match(stack,/if\(spaceDiscovery&&!hudHudBroadSpaceCaptionMatches\(image\.title\)\)return \[\]/);
});

test("layered decode attempt has one terminal outcome, a deadline and synchronous scene cancellation",async()=>{
 // Exercise the actual mounted effect body with a deterministic clock and
 // deferred browser decode; no provider, credentials or real user data.
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const effect=layer.match(/useLayoutEffect\(\(\)=>\{\n  if\(!photo\?\.src\)return;([\s\S]*?)\n \},\[photo\?\.src,pictureKey\]\);/);
 assert.ok(effect,"image attempt must invalidate at layout commit");
 function fixture(){
  let img,timerId=0,time=0,resolve,reject;
  const tasks=new Map(),events=[],lastSettledPicture={current:null};
  const photo={src:"https://example.com/cat.jpg"};
  const promise=new Promise((a,b)=>{resolve=a;reject=b});
  class Image{
   constructor(){img=this;this.naturalWidth=10;this.naturalHeight=10;this.complete=false}
   decode(){return promise}
  }
  const clock={
   setTimeout(fn,ms){const id=++timerId;tasks.set(id,{fn,at:time+ms});return id},
   clearTimeout(id){tasks.delete(id)}
  };
  // Both legacy and scoped readiness setters are supplied so this regression
  // survives reconciliation with the current Home renderer.
  const run=new Function("photo","Image","window","imageLoadFailed","lastSettledPicture","setLoadedPhotoSrc","setLoadedPicture","pictureKey",
   "return (()=>{if(!photo?.src)return;"+effect[1]+"})()");
  const cleanup=run(photo,Image,clock,url=>events.push(["failed",url]),lastSettledPicture,
   src=>events.push(["ready",src]),value=>events.push(["ready",value.src]),"scene");
  const tick=ms=>{
   time+=ms;
   for(const [id,task] of [...tasks])if(task.at<=time){tasks.delete(id);task.fn()}
  };
  return {img,events,cleanup,resolve,reject,tick,tasks,lastSettledPicture,photo};
 }
 let f=fixture();
 f.tick(7999);assert.deepEqual(f.events,[]);
 f.tick(1);assert.deepEqual(f.events,[["failed",f.photo.src]]);f.cleanup();
 f=fixture();let loading=f.img.onload();f.tick(8000);f.resolve();await loading;
 assert.deepEqual(f.events,[["failed",f.photo.src]]);assert.equal(f.lastSettledPicture.current,null);f.cleanup();
 f=fixture();loading=f.img.onload();f.resolve();await loading;f.tick(8000);
 assert.deepEqual(f.events,[["ready",f.photo.src]]);assert.equal(f.tasks.size,0);f.cleanup();
 f=fixture();loading=f.img.onload();f.cleanup();f.resolve();await loading;f.tick(8000);
 assert.deepEqual(f.events,[]);assert.equal(f.tasks.size,0);
 f=fixture();f.img.naturalWidth=0;loading=f.img.onload();f.resolve();await loading;f.tick(8000);
 assert.deepEqual(f.events,[["failed",f.photo.src]]);f.cleanup();
 f=fixture();loading=f.img.onload();f.img.onerror();f.resolve();await loading;
 assert.deepEqual(f.events,[["failed",f.photo.src]]);f.cleanup();
 f=fixture();loading=f.img.onload();f.reject(new Error("decode"));await loading;f.tick(8000);
 assert.deepEqual(f.events,[["failed",f.photo.src]]);f.cleanup();
});

test("Home frame planner keeps distinct query-backed segment originals and collapses proven mirrors",()=>{
 const first={imageUrl:"https://images.example.org/render?id=travel&w=640",title:"Family road trip vehicle"};
 const duplicate={imageUrl:"https://images.example.org/render?id=travel&w=1024",title:"Family holiday vehicle"};
 const prayer={imageUrl:"https://images.example.org/render?id=prayer&w=640",title:"Muslim family prayer"};
 const meal={imageUrl:"https://encrypted-tbn0.gstatic.com/images?q=tbn:MealExample12345",title:"Halal family meal"};
 const learning={imageUrl:"https://encrypted-tbn0.gstatic.com/images?q=tbn:LearnExample12345",title:"Children learning together"};
 const bonding={imageUrl:"https://mirror.example.org/bonding.jpg",pageUrl:"https://commons.wikimedia.org/wiki/File:Family_bonding.jpg",title:"Family bonding together"};
 const mirror={imageUrl:"https://other.example.org/bonding.jpg",pageUrl:"https://commons.wikimedia.org/w/index.php?title=File%3AFamily%20bonding.jpg",title:"Family gathering"};
 const frames=planHomeFrames([first,duplicate,prayer,meal,learning,bonding,mirror],
  "Muslim family road trip",["Family road trip vehicle","Muslim family prayer","Halal family meal","Children learning together","Family bonding together"]);
 assert.equal(frames.length,5);
 assert.deepEqual(new Set(frames),new Set([first,prayer,meal,learning,bonding]));
 assert.equal(frames.includes(duplicate),false);
 assert.equal(frames.includes(mirror),false);
});
