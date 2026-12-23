/** Regression checks for the exact cheetah/dog, Constitution and Prophet
 * thumbnail mix-ups. Executed before production builds as well as locally.
 * Imports the same pure TypeScript decision functions used by HudHud. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve,dirname,extname} from "node:path";
import ts from "typescript";
const modules=new Map();
function load(path){
 const absolute=resolve(path.endsWith(".ts")||path.endsWith(".mjs")?path:path+".ts");
 if(modules.has(absolute))return modules.get(absolute).exports;
 const source=readFileSync(absolute,"utf8");
 // The test harness executes CJS functions. Treat a public .mjs dependency
 // as TypeScript source for transpilation; the filename does not change on disk.
 const code=ts.transpileModule(source,{fileName:absolute.endsWith(".mjs")?absolute+".ts":absolute,compilerOptions:{
  module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true
 }}).outputText;
 const module={exports:{}};modules.set(absolute,module);
 const requireLocal=(name)=>{
  if(!name.startsWith("."))throw new Error("Unexpected external import: "+name);
  return load(resolve(dirname(absolute),name.replace(/\.tsx?$/,"")));
 };
 new Function("module","exports","require",code)(module,module.exports,requireLocal);
 return module.exports;
}
const root=process.cwd();
const image=load(resolve(root,"app/lib/hudhud-image-subject"));
const relevance=load(resolve(root,"app/lib/hudhud-media-relevance"));
const director=load(resolve(root,"app/lib/hudhud-media-director"));
const chooser=load(resolve(root,"app/lib/hudhud-scene-photo"));
const check=(want,title,question,context="")=>
 assert.equal(relevance.hudHudPhotoIsRelevant(title,question,context),want,
  title+" should "+(want?"match":"not match")+" "+question);
assert.equal(image.hudHudImageSubject("Which is the fastest land animal?"),"cheetah");
assert.equal(image.hudHudImageSubject("Show me a cheetah"),"cheetah");
assert.equal(image.hudHudImageSubject("When was the U.S. Constitution adopted in 1787?"),"US Constitution");
check(false,"Beagle puppy portrait","How fast can a cheetah run?");
check(false,"African leopard resting","How fast can a cheetah run?");
check(true,"Running cheetah in the savannah","How fast can a cheetah run?");
check(false,"Wildlife and animals","Which is the fastest land animal?");
check(false,"Modern industrial park","Explain the Industrial Revolution");
check(false,"Fourth industrial revolution robotics","Explain the Industrial Revolution");
check(true,"A textile mill in 1830","Explain the Industrial Revolution");
check(true,"United States Constitution We the People manuscript","When was the US Constitution adopted?");
check(false,"Indian Constitution document","When was the US Constitution adopted?");
check(false,"White House garden","When was the US Constitution adopted?");
check(false,"Washington Monument in America","When was the United States founded?",
 "The Constitution was adopted in 1787 and took effect in 1789.");
check(true,"United States Constitution We the People","When was the United States founded?",
 "The Constitution was adopted in 1787 and took effect in 1789.");
assert.equal(chooser.selectHudHudScenePhoto([
 {title:"Beagle puppy portrait",imageUrl:"https://example.com/dog",pageUrl:"https://example.com/dog"},
 {title:"Cheetah sprinting",imageUrl:"https://example.com/cheetah",pageUrl:"https://example.com/cheetah"}
],"Cheetahs accelerate quickly.","How fast do cheetahs run?").title,"Cheetah sprinting");
assert.equal(chooser.selectHudHudScenePhoto([
 {title:"Beagle puppy portrait",imageUrl:"https://example.com/dog",pageUrl:"https://example.com/dog"}
],"Cheetah sprinting.","How fast do cheetahs run?"),null);
const animalPlan=director.planHudHudMedia("How fast can a cheetah run?",
 "A cheetah is a fast animal. They move fast for a few seconds. ".repeat(8)+"There were a lot of attempts.");
assert.equal(animalPlan.subject,"cheetah");
assert.equal(animalPlan.videoTarget,0);
assert.equal(animalPlan.videoSubject,null);
assert.equal(director.planHudHudMedia("Can you show a cheetah video?","Cheetah runs fast").videoRequested,true);
assert.equal(director.planHudHudMedia("Tell me the story of Prophet Lut","A prophet").videoSubject,"prophet lut");
assert.equal(director.planHudHudMedia("I have a lot of work at my job","A lot to do").videoSubject,null);
assert.equal(relevance.hudHudVideoIsRelevant("Prophet Lut and Sodom and Gomorrah","Cheetah speed",null),false);
assert.equal(relevance.hudHudVideoIsRelevant("Cheetah sprinting documentary","Cheetah speed",null),true);
// First revelation at the Cave of Hira: the answer names a public location
// even when the question asks only "where?" Neither mountains nor portraits
// of the Prophet are an acceptable replacement.
const firstRevelationQuestion="Where did Prophet Muhammad receive his first revelation?";
const firstRevelationAnswer="The Prophet Muhammad received the first revelation in the Cave of Hira on Jabal al-Nour outside Makkah.";
const place=load(resolve(root,"app/lib/hudhud-visual-places"));
assert.equal(image.hudHudImageSubject(firstRevelationQuestion,firstRevelationAnswer),"Cave of Hira");
assert.deepEqual(image.hudHudImageTopics(firstRevelationQuestion,firstRevelationAnswer),[
 "Cave of Hira","Jabal al Nour Hira cave"
]);
assert.equal(place.hudHudVerifiedPlaceSubject(firstRevelationQuestion,firstRevelationAnswer),"Cave of Hira");
assert.equal(place.hudHudVerifiedPlaceSubject("Where is my private account?","The Cave of Hira"),null);
const hiraPhotos=place.hudHudCuratedPlacePhotos(firstRevelationQuestion,firstRevelationAnswer);
assert.equal(hiraPhotos.length,3);
for(const photo of hiraPhotos){
 assert.match(photo.imageUrl,/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//);
 assert.match(photo.pageUrl,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  assert.match(photo.source,/CC BY-SA (?:3|4)\.0/);
  assert.equal(place.hudHudApprovedPlaceVisual(photo.imageUrl,"Cave of Hira",firstRevelationAnswer,photo.pageUrl),true);
 assert.equal(relevance.hudHudPhotoIsRelevant(photo.title,"Cave of Hira","The first revelation"),true);
}
check(false,"Himalayan mountain landscape",firstRevelationQuestion,firstRevelationAnswer);
check(false,"Masjid al Haram mosque courtyard in Makkah",firstRevelationQuestion,firstRevelationAnswer);
check(false,"Portrait of Prophet Muhammad",firstRevelationQuestion,firstRevelationAnswer);
check(false,"Hira the business owner headshot",firstRevelationQuestion,firstRevelationAnswer);
check(true,"Jabal al-Nour with Cave of Hira",firstRevelationQuestion,firstRevelationAnswer);
assert.equal(chooser.selectHudHudScenePhoto(hiraPhotos,firstRevelationAnswer,"Cave of Hira")?.title,
 "Modern visitors at the entrance to the Cave of Hira, Makkah");
// A Brave photo with a convincing title is still not visual verification.
assert.equal(place.hudHudApprovedPlaceVisual(
 "https://example.com/not-the-cave.jpg","Cave of Hira",firstRevelationAnswer),false);
assert.equal(place.hudHudApprovedPlaceVisual(
 hiraPhotos[0].imageUrl,"Cave of Hira",firstRevelationAnswer,"https://example.com/false-source"),false);
assert.equal(place.hudHudApprovedPlaceVisual(
 "https://example.com/cheetah.jpg","Show me a cheetah","Cheetahs run fast"),true);
assert.equal(image.hudHudImageSubject("Show photos of a 2017 white Range Rover"),
 "2017 white Range Rover");
check(false,"2017 black Range Rover Sport","2017 white Range Rover Sport");
check(false,"2015 white Range Rover Sport","2017 white Range Rover Sport");
check(false,"2017 white BMW SUV","2017 white Range Rover Sport");
check(true,"2017 white Range Rover Sport front view","2017 white Range Rover Sport");
const hiraPlan=director.planHudHudMedia(firstRevelationQuestion,firstRevelationAnswer);
assert.equal(hiraPlan.subject,"Cave of Hira");
assert.ok(hiraPlan.photoTarget>=3);
assert.equal(hiraPlan.videoTarget,0); // do not confuse Hijrah with the first revelation.
assert.equal(hiraPlan.videoSubject,null);
assert.equal(director.planHudHudMedia("Play a Cave of Hira video",firstRevelationAnswer).videoRequested,true);

// Savannah cat ≠ an African savanna, a cheetah or HudHud's own bird logo.
const voiceChoice=load(resolve(root,"app/lib/hudhud-voice-confirmation"));
assert.equal(image.hudHudImageSubject("What are Savannah cats?"),"Savannah cat");
assert.equal(image.hudHudImageSubject("Show me actual photos of Savannah cats like cheetahs"),"Savannah cat");
assert.deepEqual(image.hudHudImageTopics("Savannah cats", "Spotted coat."),["Savannah cat"]);
assert.equal(relevance.hudHudPresentationSubject("Savannah cats look like cheetahs"),"savannah-cat");
check(true,"Savannah cat kitten with spotted coat","Savannah cats");
check(true,"F2 Savannah cats breed","Savannah cats");
check(false,"Cheetah cub in the African savannah","Savannah cats");
check(false,"Savanna grassland photography","Savannah cats");
check(false,"Common orange tabby cat","Savannah cats");
check(false,"HudHud blue purple bird digital mascot","Savannah cats");
check(false,"Savannah cats and cheetahs comparison","Savannah cats");
assert.equal(director.planHudHudMedia("Savannah cats","Tall spotted domestic breed.").subject,"Savannah cat");
assert.equal(chooser.selectHudHudScenePhoto([
 {title:"Cheetah safari portrait",imageUrl:"https://example.com/wildcat",pageUrl:"https://example.com/wildcat"},
 {title:"Savannah cat domestic F2 kitten",imageUrl:"https://example.com/savannah",pageUrl:"https://example.com/savannah"}
],"Savannah cats have long legs.","Savannah cats")?.title,"Savannah cat domestic F2 kitten");
assert.equal(voiceChoice.hudHudBriefChoice("Yeah."),"yes");
assert.equal(voiceChoice.hudHudBriefChoice("nope"),"no");
assert.equal(voiceChoice.hudHudBriefChoice("Tell me about cats"),null);
assert.equal(voiceChoice.hudHudVoiceConfirmRequest("HudHud, I said yeah",null),"yes");
assert.equal(voiceChoice.hudHudVoiceConfirmRequest("yes HudHud confirm it","yes"),"yes");
assert.equal(voiceChoice.hudHudVoiceConfirmRequest("HudHud confirm it","no"),"no");
assert.equal(voiceChoice.hudHudVoiceConfirmRequest("HudHud confirm it",null),null);
assert.equal(voiceChoice.hudHudPhotoFollowup("yes","What are Savannah cats?",
 "Would you like to see photos of savannas?"),
 "Show me real photographs of Savannah cat.");
assert.equal(voiceChoice.hudHudPhotoFollowup("no","What are Savannah cats?",
 "Would you like to see photos of savannas?"),
 "No thanks. Please continue without photos.");
assert.equal(voiceChoice.hudHudPhotoFollowup("yes","What are Savannah cats?",
 "Savannah cats are domestic hybrid cats."),null);
const memberFile=readFileSync(resolve(root,"app/search/SearchMemberHome.tsx"),"utf8");
const layeredFile=readFileSync(resolve(root,"app/components/HudHudLayeredPresentation.tsx"),"utf8");
assert.match(memberFile,/smhReadyToSend/);
assert.match(memberFile,/hudHudVoiceConfirmRequest/);
assert.match(memberFile,/hudHudPhotoFollowup/);
assert.match(memberFile,/if\(!micEnabledByTap\.current\|\|!autoMicEnabled\|\|!member\|\|paused\|\|nameEditor\|\|!pageVisible\|\|micPermission!=="granted"\|\|listening\|\|document\.hidden/);
assert.doesNotMatch(memberFile,/search\.trim\(\)&&!hudHudBriefChoice\(search\)/);
assert.match(layeredFile,/photo&&hasLoadedPicture\?"photo":pillarCard\?"topic":"none"/);
assert.doesNotMatch(layeredFile,/Waiting for a matching sourced photo/);
 assert.doesNotMatch(layeredFile,/HudHud is showing this image\. Continue to hear the next part of the story/);

console.log("HudHud media editorial regression checks passed.");
