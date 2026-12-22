import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudPublicTopicsInAnswer,hudHudPublicBeatFocus,hudHudDomesticBeatFocus,hudHudNamedBirdCaption} from "../app/lib/hudhud-public-scene-topics.ts";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
import {buildHudHudSceneVisuals} from "../app/lib/hudhud-scene-visual.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("every paragraph, list item and numbered point can contribute its own exact public scene subject",()=>{
 const text="Prophet Sulayman learned about birds.\n2. An ant warned the colony.\n- Dinosaurs differ from chickens.\nForests and waterfalls are habitats.";
 assert.deepEqual(hudHudPublicTopicsInAnswer(text).slice(0,6).map(t=>t.id),
  ["birds","ants","dinosaurs","chickens","forests","waterfalls"]);
 assert.equal(hudHudPublicBeatFocus("3. An ant warned the colony.")?.id,"ants");
 assert.equal(hudHudPublicBeatFocus("4. Volcanoes can erupt.")?.id,"volcanoes");
 assert.equal(hudHudPublicBeatFocus("Here is a verified Qur'an ayah.")?.id,undefined);
});
test("no private, unverified persons or scripture can be constructed into an image query",()=>{
 const topics=hudHudPublicTopicsInAnswer("Ants, birds, dinosaurs, chickens, volcanoes, lions, elephants.");
 assert.ok(topics.every(t=>!/\b(?:Prophet|Allah|president|password|account)\b/i.test(t.query)));
 assert.equal(hudHudPublicBeatFocus("Lions are hunting.")?.caption.test("Elephant in a grassland"),false);
 assert.equal(hudHudPublicBeatFocus("An ant warned the group.")?.caption.test("Ant colony close-up"),true);
 assert.ok(hudHudPublicTopicsInAnswer(("Ants, lions, dinosaurs, chickens, birds, volcanoes, forests, oceans, giraffes, tigers, whales, penguins, Mars, Saturn. ").repeat(3)).length<=12);
});
test("image retrieval AND downstream image acceptance use the current narration subject",()=>{
 const plan=read("app/lib/hudhud-media-director.ts");
 const gate=read("app/lib/hudhud-media-relevance.ts");
 const visual=read("app/lib/hudhud-scene-visual.ts");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const hook=read("app/search/useHudHudTopicImages.ts");
 assert.match(plan,/hudHudPublicTopicsInAnswer\(answer,12\)/);
 assert.match(gate,/hudHudPublicBeatFocus\(passage\)/);
 assert.match(gate,/beatSubject\.caption\.test\(title\)/);
 assert.match(visual,/HUDHUD_PUBLIC_PHOTO_TOPICS/);
 assert.match(home,/hudHudPublicBeatFocus\(scene\.narration\)/);
 assert.match(home,/beatSubject\|\|sceneIndex>0\?null:sourceImages\[0\]/);
 assert.match(stage,/hudHudPublicTopicsInAnswer\(line\.content,12\)/);
 assert.match(stage,/scenes\.some\(part=>hudHudPhotoIsRelevant\(photo\.title,visualQuestion,part\.narration\)\)/);
 assert.match(hook,/decision\.topics\.slice\(0,10\)/);
 assert.match(hook,/Math\.min\(3,subjects\.length\)/);
 assert.match(hook,/inflight\.get\(key\)/);
});

test("category and relevance both choose the first-mentioned elephant, not the later lion",()=>{
 const beat="Elephants and lions live in African grasslands.";
 assert.equal(hudHudPublicBeatFocus(beat)?.id,"elephants");
 const [scene]=buildHudHudSceneVisuals([{kind:"passage",narration:beat}]);
 assert.equal(scene.topic,"elephants");
 assert.equal(hudHudPublicBeatFocus(beat)?.caption.test("Elephant matriarch in grassland"),true);
 assert.equal(hudHudPublicBeatFocus(beat)?.caption.test("Lion stalking prey"),false);
});
test("subject alias checks do not require irrelevant search query filler words",()=>{
 const examples=[
  ["A bee visits a flower","Bee close-up","bees"],
  ["Butterflies emerge from cocoons","Butterflies on flowers","butterflies"],
  ["Volcanoes can erupt","Volcano eruption","volcanoes"],
  ["An ant warned the others","Ant colony","ants"]
 ];
 const relevant=read("app/lib/hudhud-media-relevance.ts");
 const hook=read("app/search/useHudHudTopicImages.ts");
 assert.match(relevant,/return beatSubject\.caption\.test\(title\)/);
 assert.match(hook,/publicTopic\.caption\.test\(photo\.title\)/);
 for(const [beat,caption,topic] of examples){
  const match=hudHudPublicBeatFocus(beat);
  assert.equal(match?.id,topic);
  assert.equal(match?.caption.test(caption),true);
 }
});

test("domestic cats and dogs retain precedence over incidental wild-species comparisons",()=>{
 const comparisons=[
  ["Cats are different from lions.","Domestic cat portrait","Lion stalking prey","cats"],
  ["Dogs and wolves are related.","Golden retriever dog","Gray wolf in forest","dogs"]
 ];
 const relevance=hudHudMediaTestModules().relevance;
 for(const [beat,goodTitle,badTitle,expected] of comparisons){
  assert.equal(hudHudDomesticBeatFocus(beat),expected);
  assert.equal(buildHudHudSceneVisuals([{kind:"passage",narration:beat}])[0].topic,expected);
  assert.equal(relevance.hudHudPhotoIsRelevant(goodTitle,"Explain wild and domestic animals",beat),true);
  assert.equal(relevance.hudHudPhotoIsRelevant(badTitle,"Explain wild and domestic animals",beat),false);
 }
});
test("provider ranking preserves explicit bee and butterfly caption aliases, not stock or unrelated photos",()=>{
 const ranked=hudHudMediaTestModules().rank.rankHudHudImageResults;
 const publicTopics=hudHudPublicTopicsInAnswer("Bees and butterflies pollinate flowers.");
 const build=(title,slug,source="commons.wikimedia.org")=>({
  title,imageUrl:"https://images.example.org/"+slug+".jpg",
  thumbnailUrl:"https://images.example.org/tn-"+slug+".jpg",
  pageUrl:"https://commons.wikimedia.org/wiki/File:"+slug+".jpg",source,
  width:1280,height:900
 });
 const bee=publicTopics.find(x=>x.id==="bees");
 const butterfly=publicTopics.find(x=>x.id==="butterflies");
 assert.ok(bee&&butterfly);
 assert.deepEqual(ranked([build("Bee close-up","bee"),build("Lion wildlife","lion")],bee.query).map(x=>x.title),["Bee close-up"]);
 assert.deepEqual(ranked([build("Butterflies on flowers","butterfly"),build("Elephant wildlife","elephant")],butterfly.query).map(x=>x.title),["Butterflies on flowers"]);
 assert.deepEqual(ranked([build("Bee close-up","bee-stock","shutterstock")],bee.query),[]);
 assert.deepEqual(ranked([build("Bee close-up","bee")],"completely different arbitrary topic"),[]);
});

test("Niagara Falls landmark wins over an incidental 'waterfalls' category",()=>{
 const beat="Niagara Falls is a group of waterfalls on the border.";
 const [scene]=buildHudHudSceneVisuals([{kind:"passage",narration:beat}]);
 const relevant=hudHudMediaTestModules().relevance;
 assert.equal(hudHudPublicBeatFocus(beat)?.id,"waterfalls");
 assert.equal(scene.topic,"unmatched");
 assert.equal(relevant.hudHudPhotoIsRelevant("Niagara Falls waterfall","Show me Niagara Falls",beat),true);
 assert.equal(relevant.hudHudPhotoIsRelevant("Waterfall in Oregon","Show me Niagara Falls",beat),false);
});
test("Savannah cat breed question cannot become a generic domestic-cat illustration",()=>{
 const question="Tell me about Savannah cats";
 const passage="Savannah cats have distinctive spotted coats.";
 const relevant=hudHudMediaTestModules().relevance;
 assert.equal(buildHudHudSceneVisuals([{kind:"passage",narration:passage}])[0].topic,"cats");
 assert.equal(relevant.hudHudPhotoIsRelevant("Domestic cat portrait",question,passage),false);
 assert.equal(relevant.hudHudPhotoIsRelevant("Savannah cat breed portrait",question,passage),true);
});

test("bird aliases keep source-backed hoopoe and eagle photographs visible in narrated bird beats",()=>{
 const relevance=hudHudMediaTestModules().relevance;
 const rank=hudHudMediaTestModules().rank.rankHudHudImageResults;
 const bird=hudHudPublicTopicsInAnswer("The hoopoe bird brought news.")[0];
 const cases=[
  ["The hoopoe bird brought news to Prophet Sulayman.","Common hoopoe on a tree branch"],
  ["Eagles are large birds of prey.","Bald eagle portrait"]
 ];
 const img=(title,index)=>({
  title,imageUrl:"https://images.example.org/bird-"+index+".jpg",
  pageUrl:"https://commons.wikimedia.org/wiki/File:bird-"+index+".jpg",
  thumbnailUrl:"https://images.example.org/thumb-bird-"+index+".jpg",
  source:"commons.wikimedia.org",width:1600,height:1100
 });
 for(const [beat,caption] of cases){
  const [scene]=buildHudHudSceneVisuals([{kind:"passage",narration:beat}]);
  assert.equal(scene.topic,"birds");
  assert.equal(bird.caption.test(caption),true);
  assert.equal(relevance.hudHudPhotoIsRelevant(caption,"Tell me about Prophet Sulayman",beat),true);
  assert.equal(rank([img(caption,1)],bird.query).length,1);
 }
});

test("named bird species cannot borrow different bird photos from the generic provider category",()=>{
 const relevant=hudHudMediaTestModules().relevance;
 const q="Tell me about eagles";
 const beat="Eagles are large birds of prey.";
 assert.equal(hudHudNamedBirdCaption(beat)?.test("Bald eagle wildlife portrait"),true);
 assert.equal(hudHudNamedBirdCaption(beat)?.test("House sparrow on branch"),false);
 assert.equal(relevant.hudHudPhotoIsRelevant("Bald eagle wildlife portrait",q,beat),true);
 assert.equal(relevant.hudHudPhotoIsRelevant("House sparrow on a branch",q,beat),false);
 const hoopoe="The hoopoe bird brought news to Prophet Sulayman.";
 assert.equal(relevant.hudHudPhotoIsRelevant("Common hoopoe on tree branch","Tell me the story",hoopoe),true);
 assert.equal(relevant.hudHudPhotoIsRelevant("Bald eagle portrait","Tell me the story",hoopoe),false);
 assert.equal(hudHudNamedBirdCaption("Birds can migrate"),null);
});

test("named leopards and horses outrank generic forests and mountains without losing exact caption proof",()=>{
 const relevant=hudHudMediaTestModules().relevance;
 const examples=[
  ["Leopards live in forests.","leopards","Leopard wildlife portrait","Forest trees"],
  ["Forests provide homes to leopards.","leopards","Leopard portrait","Forest leaves"],
  ["Horses near mountains.","horses","Wild horse photograph","Mountain landscape"],
  ["Mountain lions roam the forests.","lions","Mountain lion in forest","Mountain landscape"]
 ];
 for(const [beat,subject,good,bad] of examples){
  assert.equal(hudHudPublicBeatFocus(beat)?.id,subject);
  assert.equal(buildHudHudSceneVisuals([{kind:"passage",narration:beat}])[0].topic,subject);
  assert.equal(relevant.hudHudPhotoIsRelevant(good,"Tell me about animals",beat),true);
  assert.equal(relevant.hudHudPhotoIsRelevant(bad,"Tell me about animals",beat),false);
 }
});


test("owner screenshot regression: greyhound, lion and tiger speech never show a house cat or fishbowl",()=>{
 const {publicTopics,relevance,narrated,spokenPhotos,visualTrack,director}=hudHudMediaTestModules();
 const cat={title:"Domestic tabby cat looking into a fish bowl",imageUrl:"https://example.org/cat.jpg",pageUrl:"https://example.org/cat"};
 const dog={title:"Greyhound dog sprinting on a track",imageUrl:"https://example.org/dog.jpg",pageUrl:"https://example.org/dog"};
 const tiger={title:"Bengal tiger running across grass",imageUrl:"https://example.org/tiger.jpg",pageUrl:"https://example.org/tiger"};
 const lion={title:"African lion running in the savannah",imageUrl:"https://example.org/lion.jpg",pageUrl:"https://example.org/lion"};
 const question="Are cats faster than dogs?";
 const dogBeat="Greyhounds are much faster. Greyhounds can reach top speeds.";
 assert.equal(publicTopics.hudHudPublicBeatFocus(dogBeat)?.id,"greyhounds");
 assert.equal(publicTopics.hudHudDomesticBeatFocus(dogBeat),"dogs");
 assert.equal(relevance.hudHudPhotoIsRelevant(cat.title,question,dogBeat),false);
 assert.equal(relevance.hudHudPhotoIsRelevant(dog.title,question,dogBeat),true);
 assert.equal(narrated.selectHudHudNarratedPhoto([cat,dog],dogBeat,question)?.title,dog.title);
 const tigers="Tiger's top speed: Tigers can reach speeds of 40 mph.";
 assert.equal(publicTopics.hudHudPublicBeatFocus(tigers)?.id,"tigers");
 assert.equal(relevance.hudHudPhotoIsRelevant(cat.title,"Are tigers faster than lions?",tigers),false);
 assert.equal(relevance.hudHudPhotoIsRelevant(tiger.title,"Are tigers faster than lions?",tigers),true);
 assert.equal(narrated.selectHudHudNarratedPhoto([cat,tiger,lion],tigers,"Are tigers faster than lions?")?.title,tiger.title);
 const lionBeat="Lions can reach about 50 mph for short bursts.";
 assert.equal(relevance.hudHudPhotoIsRelevant(tiger.title,"Are tigers faster than lions?",lionBeat),false);
 assert.equal(relevance.hudHudPhotoIsRelevant(lion.title,"Are tigers faster than lions?",lionBeat),true);
 const cue=visualTrack.hudHudVisualKeywordCues("Are cats faster than dogs?",dogBeat).find(x=>x.query==="greyhound dog running");
 assert.ok(cue,"Narrated greyhound subject must be independently searched");
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue(dog.title,cue),true);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue(cat.title,cue),false);
 const plan=director.planHudHudMedia("Are tigers faster than lions?",tigers+" "+lionBeat);
 assert.ok(plan.topics.includes("tiger wildlife"));
 assert.ok(plan.topics.includes("lion wildlife safari"));
 const home=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(home,/directedUrl=requestedDirectedUrl&&directedSourceImage&&/);
 assert.match(home,/hudHudPhotoMatchesSpokenCue\(directedSourceImage\.title,activeCue\)/);
});


test("owner screenshot: blue jay narration rejects pelican photos and retains precise species",()=>{
 const beat="Blue Jays are striking, medium-sized birds.";
 const relevance=hudHudMediaTestModules().relevance;
 const spoken=hudHudMediaTestModules().spokenPhotos;
 const cues=hudHudMediaTestModules().visualTrack.hudHudVisualKeywordCues("Tell me about blue jays",beat);
 const topic=hudHudPublicBeatFocus(beat);
 assert.equal(topic?.id,"blue-jays");
 assert.equal(hudHudNamedBirdCaption(beat)?.test("Blue jay on branch"),true);
 assert.equal(hudHudNamedBirdCaption(beat)?.test("Pelican beside a lake"),false);
 assert.equal(relevance.hudHudPhotoIsRelevant("Blue jay on branch","Tell me about blue jays",beat),true);
 assert.equal(relevance.hudHudPhotoIsRelevant("Pelican beside a lake","Tell me about blue jays",beat),false);
 assert.ok(cues.some(cue=>cue.query==="blue jay bird wildlife"));
 for(const cue of cues.filter(cue=>cue.query==="blue jay bird wildlife")){
  assert.equal(spoken.hudHudPhotoMatchesSpokenCue("Blue jay on branch",cue),true);
  assert.equal(spoken.hudHudPhotoMatchesSpokenCue("Pelican beside a lake",cue),false);
 }
});


test("wolf presentation never switches to a domestic dog because of taxonomy or comparison",()=>{
 const q="Explain wolves to me";
 const beat="Wolves are social mammals in the canine family, related to dogs.";
 const relevance=hudHudMediaTestModules().relevance;
 assert.equal(hudHudPublicBeatFocus(beat)?.id,"wolves");
 assert.equal(hudHudDomesticBeatFocus(beat),null);
 assert.equal(buildHudHudSceneVisuals([{kind:"passage",narration:beat}])[0].topic,"wolves");
 assert.equal(relevance.hudHudPhotoIsRelevant("Small terrier dog portrait",q,beat),false);
 assert.equal(relevance.hudHudPhotoIsRelevant("Gray wolf in forest",q,beat),true);
 assert.equal(hudHudDomesticBeatFocus("Dogs and wolves are related."),"dogs");
});


import {hudHudPublicConversationVisual,hudHudConversationStillMetadataMatches,createHudHudConversationStillLease} from "../app/lib/hudhud-conversation-public-visual.mjs";
const optionalVisualEligibility={settled:true,replyKind:"chat",visualsAllowed:true,privateContext:false};
test("ordinary public opinions have a separate single fixed still descriptor",()=>{
 const space=hudHudPublicConversationVisual("What do you think about space exploration?",optionalVisualEligibility);
 assert.deepEqual(space,{kind:"public-conversation-still",topicId:"space-exploration",query:"NASA spacecraft space exploration"});
 const tiger=hudHudPublicConversationVisual("Do you like tigers?",optionalVisualEligibility);
 assert.deepEqual(tiger,{kind:"public-conversation-still",topicId:"tigers",query:"tiger wildlife"});
 assert.deepEqual(hudHudPublicConversationVisual("Hey HudHud, what's your take on wolves?",optionalVisualEligibility),{kind:"public-conversation-still",topicId:"wolves",query:"wolf nature wildlife"});
 assert.equal(JSON.stringify(tiger).includes("Do you like"),false);
});
test("conversation still intent fails closed on the full private or ambiguous turn",()=>{
 for(const q of ["How are you?","What do you think about my medical report on tigers?","Do you like tigers without pictures?","Do you like tigers? No photos.","What do you think about tigers and my son?","Do you like tigers, my account is 123?","What do you think about Tigers and cats?","What do you think about grief?","What do you think about Prophet Muhammad?","Do you like tigers? Show me photos.","Give me a presentation about tigers","Do you like the Detroit Tigers?","Do you like tigers?\nmy private details","Do you like tigers"+ " ".repeat(181)]){
  assert.equal(hudHudPublicConversationVisual(q,optionalVisualEligibility),null,q);
 }
 for(const options of [{settled:false},{replyKind:"search"},{visualsAllowed:false},{privateContext:true},{privateContext:undefined}]){
  assert.equal(hudHudPublicConversationVisual("Do you like tigers?",{...optionalVisualEligibility,...options}),null,JSON.stringify(options));
 }
 assert.equal(hudHudPublicConversationVisual("Do you like tigers?",undefined),null);
});
test("one matching decoded still may claim only its live turn lease; no-match is silent",()=>{
 const tiger=hudHudPublicConversationVisual("Do you like tigers?",optionalVisualEligibility);
 const space=hudHudPublicConversationVisual("What do you think about space exploration?",optionalVisualEligibility);
 const photo=title=>({title,imageUrl:"https://images.unsplash.com/photo-123",pageUrl:"https://unsplash.com/photos/example",source:"Unsplash"});
 const tigerPhoto=photo("Bengal tiger in a forest"),catPhoto=photo("Domestic cat on a sofa");
 const spacecraft=photo("NASA Space Shuttle launch");
 const verified={sourceVerified:true,decoded:true};
 assert.equal(hudHudConversationStillMetadataMatches(tiger,tigerPhoto),true);
 assert.equal(hudHudConversationStillMetadataMatches(tiger,catPhoto),false);
 assert.equal(hudHudConversationStillMetadataMatches(tiger,photo("Tiger cat on sofa")),false);
 assert.equal(hudHudConversationStillMetadataMatches(tiger,photo("Tiger mascot logo")),false);
 assert.equal(hudHudConversationStillMetadataMatches(tiger,{...tigerPhoto,pageUrl:"http://localhost/private"}),false);
 assert.equal(hudHudConversationStillMetadataMatches(space,spacecraft),true);
 assert.equal(hudHudConversationStillMetadataMatches(space,tigerPhoto),false);
 assert.equal(hudHudConversationStillMetadataMatches({...tiger,query:"my private raw text"},tigerPhoto),false);
 assert.equal(hudHudConversationStillMetadataMatches({},tigerPhoto),false);
 const turns=createHudHudConversationStillLease();
 assert.equal(turns.begin({}),null);
 const first=turns.begin(tiger);
 assert.equal(turns.claimDecoded(first,catPhoto,verified),false);
 assert.equal(turns.claimDecoded(first,tigerPhoto,{...verified,decoded:false}),false);
 assert.equal(turns.claimDecoded(first,tigerPhoto,{...verified,sourceVerified:false}),false);
 const second=turns.begin(space);
 assert.equal(first.signal.aborted,true);
 assert.equal(turns.claimDecoded(first,tigerPhoto,verified),false);
 assert.equal(turns.claimDecoded(second,spacecraft,verified),true);
 assert.equal(turns.claimDecoded(second,spacecraft,verified),false);
 const third=turns.begin(tiger);
 assert.equal(turns.begin(null),null);
 assert.equal(third.signal.aborted,true);
 assert.equal(turns.isCurrent(third),false);
 const fourth=turns.begin(space);
 turns.cancel();
 assert.equal(fourth.signal.aborted,true);
 assert.equal(turns.claimDecoded(fourth,spacecraft,verified),false);
});
