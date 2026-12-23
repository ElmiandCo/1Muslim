import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const {narrated,subject}=hudHudMediaTestModules();
const q="explain rockets to me with images";
const answer="Rockets use three main steps:\n1. Fuel: Rockets carry fuel and an oxidizer because there is no air in space.\n2. Ignition: Rocket engines burn the fuel in a combustion chamber.\n3. Thrust: Gases escape through a rocket nozzle to produce thrust.";
const image=(title,id)=>({
 title,imageUrl:"https://images.example.org/"+id+".jpg",
 thumbnailUrl:"https://images.example.org/thumb-"+id+".jpg",
 pageUrl:"https://photos.example.org/"+id,source:"Public photo provider"
});
const rocket=image("Rocket launching into space","rocket"),
 fuel=image("Rocket fuel oxidizer tanks","fuel"),
 chamber=image("Rocket engine combustion chamber ignition","chamber"),
 nozzle=image("Rocket nozzle exhaust thrust plume","nozzle"),
 car=image("Ford Mustang Shelby GT sports car","car");

test("each numbered rocket explanation receives a bounded public image search",()=>{
 assert.deepEqual(narrated.hudHudRocketBeatPhotoTopics(q,answer),[
  "rocket fuel oxidizer","rocket engine combustion chamber","rocket thrust nozzle"
 ]);
 const topics=subject.hudHudImageTopics(q,answer);
 assert.equal(topics[0].toLowerCase().includes("rocket"),true);
 assert.deepEqual(topics.slice(1,4),narrated.hudHudRocketBeatPhotoTopics(q,answer));
 assert.equal(topics.length,4);
 assert.deepEqual(narrated.hudHudRocketBeatPhotoTopics("Tell me about elephants",answer),[]);
 assert.equal(subject.hudHudImageSubject("Help with my confidential rocket account",answer),null);
});

test("the current numbered bullet has its own source-caption matching photo",()=>{
 const pool=[rocket,fuel,chamber,nozzle,car];
 const used=new Set([rocket.imageUrl]);
 const passages=[
  ["1. Fuel: Rockets carry fuel and oxidizer.",fuel],
  ["2. Ignition: Fuel burns in the rocket combustion chamber.",chamber],
  ["3. Thrust: Exhaust gases exit the rocket nozzle to create thrust.",nozzle]
 ];
 for(const [passage,expected] of passages){
  const chosen=narrated.selectHudHudNarratedPhoto(pool,passage,q,used);
  assert.equal(chosen?.imageUrl,expected.imageUrl,passage);
  used.add(chosen.imageUrl);
 }
});

test("missing rocket part photographs hold a relevant rocket visual, not a car",()=>{
 const relevant=narrated.selectHudHudNarratedPhoto([car,rocket],
  "2. Ignition: Fuel burns inside the rocket combustion chamber.",q);
 assert.equal(relevant?.imageUrl,rocket.imageUrl);
 const impossible=narrated.selectHudHudNarratedPhoto([car,image("Elephant on grass","elephant")],
  "3. Thrust: The rocket accelerates from nozzle thrust.",q);
 assert.equal(impossible,null);
});

test("Search Home holds each storyboard scene image and never reverts to its idle gallery mid-answer",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const subj=read("app/lib/hudhud-image-subject.ts");
 assert.match(card,/const scenePhotos=useMemo\(\(\)=>\{/);
 assert.match(card,/const sceneIndex=storyboard&&hasReply\?/);
 assert.match(card,/const currentPhoto=hasReply\?/);
 assert.match(card,/scenePhotos\[sceneIndex\]/);
 assert.match(card,/selectHudHudNarratedPhoto\(sourceImages,beat,question,used\)/);
 assert.match(card,/const basePhotoUrl=displayedPreview\?/);
 assert.match(card,/setPromotedPhoto\(\{frameKey,photo:/);
 assert.match(card,/promotedPhoto\?\.frameKey===frameKey&&sourceImages\.some/);
 assert.match(card,/hasSceneBeats=scenes\.filter\(item=>item\.kind==="passage"\)\.length>1/);
 assert.match(subj,/hudHudRocketBeatPhotoTopics\(question,answer\)/);
 assert.doesNotMatch(card,/provided\|\|selectHudHudScenePhoto/);
 assert.doesNotMatch(card,/const imageUrl=isAnswerMode\?photoUrl:commandCenter/);
 assert.doesNotMatch(card,/new Audio\(/);
 assert.match(card,/fetch\("\/api\/web-search\/images\?q="/);
 // The user-approved personalized reel may rotate on a timer only while idle.
 assert.match(card,/if\(!idleMotionActive\)return/);
 assert.match(card,/!hasReply&&!preparing&&!question\.trim\(\)&&!liveTranscript\.trim\(\)/);
 assert.match(card,/const basePhotoUrl=displayedPreview\?/);
});
