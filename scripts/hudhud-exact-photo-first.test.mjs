import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const {subject,relevance,rank,director}=hudHudMediaTestModules();
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const result=(title,index=0)=>({
 title,pageUrl:"https://example.org/gallery/"+index,
 imageUrl:"https://example.org/media/"+index+".jpg",
 thumbnailUrl:"https://example.org/thumb/"+index+".jpg",
 source:"example.org",width:1400,height:900
});

test("public spoken objects, exact car model and modifiers are preserved in image keywords",()=>{
 assert.equal(subject.hudHudImageSubject("How fast is the Toyota Supra?"),"Toyota Supra");
 assert.equal(subject.hudHudImageSubject("What is the top speed of a car?"),"sports car");
 assert.ok(subject.hudHudImageTopics("How fast can cars go?","The Toyota Supra and Porsche 911 are sports cars.").includes("Toyota Supra"));
 assert.ok(subject.hudHudImageTopics("How fast can cars go?","The Toyota Supra and Porsche 911 are sports cars.").includes("Porsche 911"));
 assert.equal(subject.hudHudImageSubject("Show me photos of purple mango watermelon"),"purple mango watermelon");
 assert.equal(subject.hudHudImageSubject("banana surfing Hawaii"),"banana surfing Hawaii");
 assert.equal(subject.hudHudImageSubject("Show me photos of Lamborghinis"),"Lamborghini");
 assert.equal(subject.hudHudImageSubject("Where is my private address?"),null);
});

test("bat narration always supplies a real bat image subject, even after a vague voice follow-up",()=>{
 const answer="**Bats are unique mammals**—they are the only mammals capable of true flight.";
 assert.equal(subject.hudHudImageSubject("Tell me about bats",answer),"bats");
 assert.equal(subject.hudHudImageSubject("Here",answer),"bats");
 assert.ok(subject.hudHudImageTopics("Here",answer).includes("bats"));
 assert.equal(subject.hudHudImageSubject("Where is my private address?",answer),null);
 assert.equal(subject.hudHudImageSubject("Compare baseball bats and gloves",answer),"baseball bat");
 assert.equal(relevance.hudHudPhotoIsRelevant("Bat flying over a cave","Here",answer),true);
 assert.equal(relevance.hudHudPhotoIsRelevant("Flying fox fruit bat roosting","Here",answer),true);
 assert.equal(relevance.hudHudPhotoIsRelevant("Elephant herd on savannah","Here",answer),false);
 assert.equal(relevance.hudHudPhotoIsRelevant("Wooden baseball bat and ball","Here",answer),false);
 const ranked=rank.rankHudHudImageResults([
  result("Wooden baseball bat",0),result("Bats in a cave at dusk",1),
  result("Fruit bat hanging upside down",2)
 ],"bats");
 assert.deepEqual(ranked.map(p=>p.title).sort(),["Bats in a cave at dusk","Fruit bat hanging upside down"].sort());
});

test("Toyota Supra images match the spoken Supra beat, not merely its brand",()=>{
 const q="How fast can sports cars go?";
 const beat="For example, a Toyota Supra can reach 155 mph.";
 assert.equal(relevance.hudHudPhotoIsRelevant("2024 Toyota Supra sports car",q,beat),true);
 assert.equal(relevance.hudHudPhotoIsRelevant("2024 Toyota Corolla",q,beat),false);
 assert.equal(relevance.hudHudCarBrandMatches("Toyota Corolla Sedan","Toyota Supra"),false);
 assert.equal(relevance.hudHudSourceMatchesSubject("2024 Toyota Supra sports car","Toyota Supra"),true);
 const ranked=rank.rankHudHudImageResults([result("Toyota Corolla",0),result("Toyota Supra",1),result("Supra accessories",2)],"Toyota Supra");
 assert.deepEqual(ranked.map(item=>item.title),["Toyota Supra"]);
});

test("composite fruit/action queries never substitute an unrelated partial-match photo",()=>{
 const mix=rank.rankHudHudImageResults([
  result("Purple mango",0),result("Purple mango watermelon art",1),
  result("Yellow watermelon",2)
 ],"purple mango watermelon");
 assert.deepEqual(mix.map(item=>item.title),["Purple mango watermelon art"]);
 const location=rank.rankHudHudImageResults([
  result("Surfer on the ocean",0),result("Banana surfboard in Hawaii surfing contest",1)
 ],"banana surfing Hawaii");
 assert.deepEqual(location.map(item=>item.title),["Banana surfboard in Hawaii surfing contest"]);
});

test("real photos hydrate concurrently, but a blank source is never a huge full screen waiting slide",()=>{
 const hook=read("app/search/useHudHudTopicImages.ts");
 const component=read("app/components/HudHudLayeredPresentation.tsx");
 const homeCss=read("app/search/search-magnetic-home.css");
 const css=read("app/components/hudhud-layered-presentation.css");
 const imageRoute=read("app/api/web-search/images/route.ts");
 const askRoute=read("app/api/discover/ask/route.ts");
 const provider=read("lib/server/one-muslim-image-search.ts");
 assert.match(imageRoute,/const cached=cachedSearchImages\(mediaQuery\)/);
 assert.match(askRoute,/const cached=cachedSearchImages\(mediaQuery\)/);
 assert.match(askRoute,/const found=cached\|\|await searchImages\(mediaQuery\)/);
 assert.ok(imageRoute.indexOf("const cached=cachedSearchImages(mediaQuery)")<imageRoute.indexOf('claimSearchQuota(req,"images")'));
 assert.match(provider,/export function cachedSearchImages\(query:string\):ImageSearchResponse\|null/);
 assert.match(provider,/expires:Date\.now\(\)\+180_000/);
 assert.match(hook,/const inflight=new Map/);
 assert.match(hook,/if\(running&&!running\.controller\.signal\.aborted\)return subscribe\(running,signal\)/);
 assert.match(hook,/hudHudBoundedTopicSearch\(exact,base,facets\.map\(item=>item\.query\),decision\.keywordCues\.map\(cue=>cue\.query\),\s*sharedOpeningCovered\?decision\.topics\[0\]:undefined\)/);
 const narrated=["prayer","halal meals","learning","family bonding"];
 const planned=director.hudHudBoundedTopicSearch("family car",["family car",...narrated],Array.from({length:12},(_,i)=>"facet "+i),narrated);
 assert.equal(planned.length,10);
 assert.deepEqual(planned.slice(0,5),["family car",...narrated]);
 assert.equal(new Set(planned.map(s=>s.toLowerCase())).size,10);
 const covered=director.hudHudBoundedTopicSearch("Family Car",["family car",...narrated],["family car","facet"],narrated,"family car");
 assert.deepEqual(covered, [...narrated,"facet"]);
 assert.match(hook,/Math\.min\(3,subjects\.length\)/);
 assert.match(hook,/encodeURIComponent\(subject\)/);
 assert.doesNotMatch(hook,/encodeURIComponent\(question\)/);
 assert.match(component,/\.\.\.hudHudImageTopics\(question,line\.content\)\.slice\(1\)/);
 assert.match(component,/const hasLoadedPicture=Boolean\(shownPhotoSrc\)/);
 assert.match(component,/hasLoadedPicture\?"photo":pillarCard\?"topic":"none"/);
 assert.match(component,/pillarCard\?<HudHudPillarStage card=\{pillarCard\}/);
 assert.match(component,/if\(img\.decode\)await img\.decode\(\);\s*if\(!live\)return/);
 // All decode failure paths use the same terminal guard: late results
 // must not mark a timed-out or canceled image as ready.
 assert.match(component,/if\(!img\.naturalWidth\|\|!img\.naturalHeight\)\{failed\(\);return\}/);
 assert.match(component,/catch\{failed\(\)\}/);
 assert.match(component,/const failed=\(\)=>\{if\(stop\(\)\)imageLoadFailed\(photo\.src\)\}/);
 assert.match(component,/const stop=\(\)=>\{\s*if\(!live\)return false;\s*live=false;window\.clearTimeout\(timer\);img\.onload=null;img\.onerror=null;\s*return true;/);
 assert.match(component,/if\(!stop\(\)\)return;\s*lastSettledPicture\.current=photo;setLoaded(?:PhotoSrc|Picture)\(/);
 assert.match(component,/timer=window\.setTimeout\(failed,8000\)/);
 assert.doesNotMatch(component,/Waiting for a matching sourced photo/);
 assert.match(homeCss,/During an answer, the photograph stays above membership/);
 assert.match(css,/\.hldDeck\[data-media="none"\] \.hldMedia\{display:none\}/);
 assert.match(css,/transition:opacity 1500ms/);
 assert.match(component,/useHudHudSinglePhotoDirector/);
});


test("new named cartoons and character pairs resolve without a hard-coded media catalog",()=>{
 const q="Tell me about Tom and Jerry";
 const mixed="What's the best part of America to live in, and tell me about Tom and Jerry";
 assert.equal(subject.hudHudImageSubject(q),"Tom and Jerry");
 assert.equal(subject.hudHudImageSubject(mixed),"Tom and Jerry");
 assert.equal(subject.hudHudImageSubject("Show pictures of Tom & Jerry"),"Tom & Jerry");
 assert.equal(subject.hudHudImageSubject("Show me photos of tom and jerry"),"tom and jerry");
 assert.equal(subject.hudHudImageSubject("Tell me about Mickey Mouse"),"Mickey Mouse");
 assert.equal(subject.hudHudImageSubject("Tell me about SpongeBob SquarePants"),"SpongeBob SquarePants");
 assert.equal(subject.hudHudImageSubject("What are my private photos?"),null);
});

test("named-screen-character image gate requires BOTH names and no merchandise substitution",()=>{
 const q="Tell me about Tom and Jerry";
 const beat="Tom and Jerry are animated rivals.";
 assert.equal(relevance.hudHudSourceMatchesSubject("Tom & Jerry cartoon screenshot",q),true);
 assert.equal(relevance.hudHudPhotoIsRelevant("Tom and Jerry original animated series",q,beat),true);
 assert.equal(relevance.hudHudPhotoIsRelevant("Tom &amp; Jerry cartoon still",q,beat),true);
 assert.equal(relevance.hudHudPhotoIsRelevant("Tom Cruise portrait","Tom and Jerry",beat),false);
 assert.equal(relevance.hudHudPhotoIsRelevant("Jerry Seinfeld onstage",q,beat),false);
 assert.equal(relevance.hudHudPhotoIsRelevant("Tom and Jerry plush dolls",q,beat),false);
 const imgs=[
  result("Tom Cruise portrait",0),
  result("Tom & Jerry original animation still",1),
  result("Jerry Seinfeld portrait",2),
  result("Tom and Jerry plush figurine",3)
 ];
 const ranked=rank.rankHudHudImageResults(imgs,"Tom and Jerry");
 assert.deepEqual(ranked.map(item=>item.title),["Tom & Jerry original animation still"]);
});

test("image source planning retries exact named subject and never uses mascot for answer",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const full=read("app/components/HudHudLayeredPresentation.tsx");
 const provider=read("lib/server/one-muslim-image-search.ts");
 const css=read("app/search/search-hudhud-cards.css");
 assert.match(home,/hasMatchingPrimaryImage/);
 assert.match(home,/hudHudPhotoIsRelevant\(image\.title,question,""\)/);
 assert.match(home,/hasReply\|\|preparing\|\|question\.trim\(\)\|\|privateConversation\?<div className="shcPhotoFallback shcSourceUnavailable"/);
 assert.doesNotMatch(home,/Finding a matching photo for this point/);
 assert.match(home,/HudHud visual companion/);
 assert.match(full,/matchingProvidedImages/);
 assert.match(full,/alwaysVisualStage\?<div className="hldBirdCanvas hldSourceUnavailable"/);
 assert.match(full,/HudHudPresentationOrb visible=\{Boolean\(alwaysVisualStage&&mediaKind==="none"\)\}/);
 assert.match(provider,/relevantBrave<6&&isPublicCommonsImageQuery\(normalized\)/);
 assert.match(css,/\.shcSourceUnavailable/);
});


test("layered readiness and retained credits are scoped to the current scene before effects run",()=>{
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const extract=name=>{
  const match=layer.match(new RegExp("const "+name+"=([\\s\\S]*?);"));
  assert.ok(match,name);return match[1];
 };
 const names=["loadedPhotoSrc","approvedFallback","approvedRetainedPicture","previousPicture","gapCandidate","heldPicture","renderPhoto","shownPhotoSrc","hasLoadedPicture"];
 // Execute actual production retention expressions. Only leaf metadata
 // predicates and the scene allocation are deterministic fixtures.
 const ready=new Function("fixture",
  "const {loadedPicture,pictureKey,previousPictureState,matchesContext,exactBeat,isBlockedPhoto,photo,portraitMode,lastSettledPicture,privateConversation,explicitTextOnly,hudHudConversationNeedsNoWebPhotos,question,visualEvidence,compound,hudHudPhotoIsRelevant,visualQuestion,visualIndex,hudHudCarBrandMatches,hudHudApprovedPlaceVisual,line,syncedCue,hudHudPhotoMatchesSpokenCue,syncedPhoto,hudHudPhotoAssetKey,hudHudPhotoReservedForOtherScene,perScenePhotos,activeVisualBeat,activeVisualSubject,screenPosterStory,hudHudPhotoMatchesBeatCategory,activeBeatCategory,currentNamedPlace,hudHudSourceMatchesSubject}=fixture;"+
  names.map(name=>"const "+name+"="+extract(name).replace("candidate:Photo|null|undefined","candidate").replace("candidate:Photo","candidate")+";").join("")+"return {hasLoadedPicture,shownPhotoSrc};");
 const cat={src:"https://example.org/cat.jpg",title:"cat"},dog={src:"https://example.org/dog.jpg",title:"dog"};
 const scenario=(decoded,previous,photo=cat,portrait=false,blocked=[],beat="cat",options={})=>
  ready({loadedPicture:decoded,pictureKey:"scene-b",previousPictureState:previous,matchesContext:(title,subject)=>title===subject,exactBeat:beat,
   isBlockedPhoto:src=>blocked.includes(src),photo,portraitMode:portrait,lastSettledPicture:{current:options.last||null},
   privateConversation:Boolean(options.private),explicitTextOnly:Boolean(options.textOnly),hudHudConversationNeedsNoWebPhotos:()=>Boolean(options.noWeb),
   question:"cat",visualEvidence:()=>options.evidence!==false,compound:null,hudHudPhotoIsRelevant:title=>title===beat,
   visualQuestion:"cat",visualIndex:0,hudHudCarBrandMatches:()=>true,hudHudApprovedPlaceVisual:()=>options.place!==false,line:{content:"cat"},
   syncedCue:options.cue??null,hudHudPhotoMatchesSpokenCue:(title,cue)=>title===cue.query,syncedPhoto:options.cue?(options.synced??photo):null,
   hudHudPhotoAssetKey:src=>src,hudHudPhotoReservedForOtherScene:()=>Boolean(options.reserved),perScenePhotos:[],
   activeVisualBeat:beat,activeVisualSubject:beat,screenPosterStory:false,hudHudPhotoMatchesBeatCategory:()=>true,activeBeatCategory:"fixture",
   currentNamedPlace:null,hudHudSourceMatchesSubject:()=>true});
 assert.deepEqual(scenario(null,null,cat,true),{hasLoadedPicture:false,shownPhotoSrc:undefined});
 assert.deepEqual(scenario({key:"scene-a",src:cat.src},null),{hasLoadedPicture:false,shownPhotoSrc:undefined});
 assert.deepEqual(scenario({key:"scene-b",src:cat.src},null),{hasLoadedPicture:true,shownPhotoSrc:cat.src});
 assert.deepEqual(scenario(null,{key:"scene-a",photo:cat}),{hasLoadedPicture:false,shownPhotoSrc:undefined});
 assert.deepEqual(scenario(null,{key:"scene-b",photo:dog}),{hasLoadedPicture:false,shownPhotoSrc:undefined});
 assert.deepEqual(scenario(null,{key:"scene-b",photo:cat},dog,false),{hasLoadedPicture:true,shownPhotoSrc:cat.src});
 assert.deepEqual(scenario(null,{key:"scene-b",photo:cat},dog,false,[cat.src]),{hasLoadedPicture:false,shownPhotoSrc:undefined});
 assert.deepEqual(scenario({key:"scene-b",src:dog.src},{key:"scene-b",photo:cat},dog),{hasLoadedPicture:true,shownPhotoSrc:dog.src});
 // A temporary selector gap must not blank the exact same decoded scene.
 const visible={hasLoadedPicture:true,shownPhotoSrc:cat.src},empty={hasLoadedPicture:false,shownPhotoSrc:undefined};
 assert.deepEqual(scenario({key:"scene-b",src:cat.src},null,null,false,[],"cat",{last:cat}),visible);
 assert.deepEqual(scenario(null,{key:"scene-b",photo:cat},null),visible);
 assert.deepEqual(scenario({key:"scene-a",src:cat.src},null,null,false,[],"cat",{last:cat}),empty);
 assert.deepEqual(scenario(null,{key:"scene-a",photo:cat},null),empty);
 assert.deepEqual(scenario(null,{key:"scene-b",photo:dog},null),empty);
 assert.deepEqual(scenario(null,{key:"scene-b",photo:cat},null,false,[cat.src]),empty);
 assert.deepEqual(scenario(null,{key:"scene-b",photo:{...cat,pinned:true}},null),empty);
 assert.deepEqual(scenario(null,{key:"scene-b",photo:cat},null,true),empty);
 for(const options of [{private:true},{textOnly:true},{noWeb:true},{evidence:false},{place:false}]){
  assert.deepEqual(scenario(null,{key:"scene-b",photo:cat},null,false,[],"cat",options),empty);
 }
 assert.match(layer,/renderPhoto&&hasLoadedPicture\?<><div className="hldPhotoCrossfade"/);
 assert.match(layer,/key=\{renderPhoto\.src\} data-ready=\{shownPhotoSrc===renderPhoto\.src\?"true":"false"\}/);
 assert.match(layer,/onError=\{\(\)=>imageLoadFailed\(renderPhoto\.src\)\}/);
 // Repeated references to the same exact subject do not create a new decode key.
 assert.match(layer,/const visualBeatKey=JSON\.stringify\(\[visualIndex,\(syncedCue\?\.query\|\|exactBeat\|\|""\)\.trim\(\)\.toLowerCase\(\)\|\|null\]\)/);
 assert.match(layer,/const pictureKey=JSON\.stringify\(\[presentationKey,visualBeatKey,portraitMode\]\)/);
 assert.deepEqual(scenario(null,{key:"scene-b",photo:cat},null,false,[],"cat",{reserved:true}),empty);
 const dogCue={query:"dog"};
 assert.deepEqual(scenario(null,{key:"scene-b",photo:dog},dog,false,[],"cat",{cue:dogCue,synced:{...dog,src:"https://example.org/other-dog.jpg"}}),empty);
 assert.deepEqual(scenario(null,{key:"scene-b",photo:cat},dog,false,[],"cat",{cue:dogCue}),empty);
 assert.deepEqual(scenario(null,{key:"scene-b",photo:dog},dog,false,[],"cat",{cue:dogCue}),{hasLoadedPicture:true,shownPhotoSrc:dog.src});
 assert.deepEqual(scenario({key:"scene-b",src:dog.src},null,dog,false,[],"cat",{cue:dogCue}),{hasLoadedPicture:true,shownPhotoSrc:dog.src});
 assert.deepEqual(scenario(null,{key:"scene-b",photo:cat},null,false,[],"cat",{cue:dogCue}),empty);
 assert.match(layer,/setLoadedPicture\(\{key:pictureKey,src:photo\.src\}\)/);
 assert.match(layer,/mediaKind==="photo"&&shownPhoto&&hasLoadedPicture\?\[creditedPhoto\|\|shownPhoto\]/);
 assert.match(layer,/const creditedPhoto=shownPhotoSrc\?mediaPhotos\.find/);
});
