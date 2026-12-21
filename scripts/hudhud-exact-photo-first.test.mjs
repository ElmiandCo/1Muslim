import test from "node:test";
import assert from "node:assert/strict";
import {stripTypeScriptTypes} from "node:module";
import {readFileSync} from "node:fs";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const {subject,relevance,rank}=hudHudMediaTestModules();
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
 const cacheIndex=imageRoute.indexOf("const cached=cachedSearchImages(mediaQuery)");
 const quotaIndex=imageRoute.indexOf('await claimSearchQuota(req,"images",capture)');
 assert.ok(cacheIndex>=0&&quotaIndex>cacheIndex,"verified cache precedes the quota reservation");
 assert.match(imageRoute.slice(cacheIndex,quotaIndex),/if\(cached\)\{\s*try\{return NextResponse\.json\(await rankedVisuals\(cached,input\)/);
 assert.match(imageRoute,/const decision=await claimSearchQuota\(req,"images",capture\);\s*if\(decision!=="allowed"\)\{/);
 assert.match(imageRoute,/status:decision==="limited"\?429:503/);
 assert.ok(imageRoute.indexOf("searchImages(mediaQuery).then")>quotaIndex,"provider search follows quota reservation");
 assert.match(provider,/export function cachedSearchImages\(query:string\):ImageSearchResponse\|null/);
 assert.match(provider,/expires:Date\.now\(\)\+180_000/);
 assert.match(hook,/const inflight=new Map/);
 assert.match(hook,/if\(running&&!running\.controller\.signal\.aborted\)return subscribe\(running,signal\)/);
 assert.match(hook,/decision\.topics\.slice\(0,10\)/);
 assert.match(hook,/Math\.min\(3,subjects\.length\)/);
 assert.match(hook,/const fetchVerified=\(query=subject\)=>fetch\("\/api\/web-search\/images\?q="\+encodeURIComponent\(query\)/);
 assert.match(hook,/return fetchVerified\(retry\)/);
 assert.doesNotMatch(hook,/encodeURIComponent\(question\)/);
 assert.match(component,/\.\.\.hudHudImageTopics\(question,line\.content\)\.slice\(1\)/);
 assert.match(component,/const hasLoadedPicture=Boolean\(photo&&/);
 assert.match(component,/photo&&hasLoadedPicture\?"photo":pillarCard\?"topic":"none"/);
 assert.match(component,/pillarCard\?<HudHudPillarStage card=\{pillarCard\}/);
 assert.match(component,/if\(img\.decode\)await img\.decode\(\);\s*if\(!live\)return/);
 assert.match(component,/if\(!img\.naturalWidth\|\|!img\.naturalHeight\)\{imageLoadFailed\(photo\.src\);return\}/);
 assert.match(component,/catch\{if\(live\)imageLoadFailed\(photo\.src\)\}/);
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

test("cached image requests avoid reservations; denied requests never call the image provider",async()=>{
 const source=read("app/api/web-search/images/route.ts");
 const raw=source.slice(source.indexOf("export async function GET"));
 const body=stripTypeScriptTypes(raw,{mode:"strip"}).replace("export async function GET","async function GET");
 const quota={resetAt:"2099-01-01T00:00:00.000Z"};
 const cached={images:[{title:"Cat"}]},fresh={images:[{title:"Dog"}]};
 for(const scenario of ["cached","limited","unavailable","last allowed","ordinary allowed"]){
  const calls=[];
  const get=new Function("normalizeQuery","searchTerm","hudHudCellScienceQuery","cachedSearchImages","rankedVisuals","claimSearchQuota","searchImages","NextResponse","IMAGE_QUOTA_CODE","imageQuotaMessage","SearchProviderError",body+"\nreturn GET;")(
   q=>q,q=>q,()=>null,()=>{calls.push("cache");return scenario==="cached"?cached:null},
   async r=>{calls.push("rank");return r},
   async(req,kind,capture)=>{assert.equal(kind,"images");calls.push("quota");capture.pending=Promise.resolve(["limited","last allowed"].includes(scenario)?quota:undefined);return scenario==="limited"?"limited":scenario==="unavailable"?"unavailable":"allowed"},
   async()=>{calls.push("provider");return fresh},
   {json:(value,options)=>({value,status:options?.status??200,headers:options?.headers})},
   "IMAGE_QUOTA_LIMIT",()=>"Limit reached",class extends Error{});
  const response=await get({nextUrl:{searchParams:{has:()=>false,get:()=>"cat"}}});
  assert.deepEqual(calls,scenario==="cached"?["cache","rank"]:["limited","unavailable"].includes(scenario)?["cache","quota"]:["cache","quota","provider","rank"],scenario);
  assert.equal(response.status,scenario==="limited"?429:scenario==="unavailable"?503:200,scenario);
  assert.deepEqual(response.value.imageQuota,["limited","last allowed"].includes(scenario)?quota:undefined,scenario);
  if(scenario==="cached")assert.deepEqual(response.value,cached);
  if(scenario==="last allowed"||scenario==="ordinary allowed")assert.deepEqual(response.value.images,fresh.images);
 }
});
