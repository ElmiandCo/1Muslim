import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const {rankHudHudImageResults}=hudHudMediaTestModules().rank;
import {imageQueryFromHudHud,selectHudHudPresentation} from "../app/lib/hudhud-presentation.ts";
import {hudHudSimpleVisualCommand,hudHudCommunityCaptionMatches,hudHudCommunitySourceAllowed} from "../app/lib/hudhud-public-scene-topics.ts";
import {buildHudHudStoryboard} from "../app/lib/hudhud-storyboard.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const photo=(title,source="unsplash.com",width=1900,height=1300)=>({
 title,pageUrl:"https://"+source+"/photos/"+encodeURIComponent(title.replaceAll(" ","-")),
 imageUrl:"https://images."+source+"/photo/"+encodeURIComponent(title.replaceAll(" ","-"))+".jpg",
 thumbnailUrl:"https://images."+source+"/thumb/"+encodeURIComponent(title.replaceAll(" ","-"))+".jpg",
 source,width,height
});

test("real image search ranks topical accuracy over an unrelated gorgeous photo",()=>{
 const wrong=photo("Yellow Mercedes-Benz sports car driving highway","unsplash.com",2800,1900);
 const right=photo("Jerusalem Old City and Dome of the Rock at sunset","commons.wikimedia.org",1800,1200);
 const found=rankHudHudImageResults([wrong,right],"Jerusalem");
 assert.equal(found[0].title,right.title);
 assert.equal(found.some(x=>x.title===wrong.title),false);
 assert.deepEqual(rankHudHudImageResults([wrong],"Jerusalem"),[]);
});

test("specific make/model/year/color are mandatory; wrong luxury car never substitutes",()=>{
 const wrong=photo("Yellow Mercedes AMG 2017");
 const wrongYear=photo("2015 white Range Rover Sport");
 const wrongColor=photo("2017 black Range Rover Sport");
 const correct=photo("2017 white Range Rover Sport front view","commons.wikimedia.org",1400,900);
 const found=rankHudHudImageResults([wrong,wrongYear,wrongColor,correct],"2017 white Range Rover");
 assert.deepEqual(found.map(x=>x.title),[correct.title]);
});
test("a high-quality photo wins over weak thumbnails when both depict the subject",()=>{
 const tiny=photo("Golden retriever dog outdoors","unsplash.com",250,170);
 const sharp=photo("Golden retriever dog portrait","unsplash.com",2300,1600);
 const found=rankHudHudImageResults([tiny,sharp],"dog");
 assert.equal(found[0].title,sharp.title);
 assert.equal(found.length,2);
});
test("voice request phrasing asks for Jerusalem photos without capturing unrelated mention",()=>{
 assert.equal(imageQueryFromHudHud("I was thinking I wanted to see a picture of Jerusalem"),"Jerusalem");
 assert.equal(imageQueryFromHudHud("Could you show me a picture of a dog"),"dog");
 assert.equal(imageQueryFromHudHud("Please do not show me a picture of Jerusalem"),null);
 assert.equal(imageQueryFromHudHud("I saw a picture of Jerusalem yesterday"),null);
});

test("image-only assistant answer is hero photo -> same photo expands -> swipeable other photos",()=>{
 const first=photo("Jerusalem Old City and Dome of the Rock");
 const more=photo("Jerusalem Western Wall");
 const third=photo("Jerusalem City skyline");
 const single=buildHudHudStoryboard({role:"assistant",content:"Let's explore Jerusalem.",
  presentation:{kind:"image",query:"Jerusalem"},images:[first]});
 assert.deepEqual(single.map(s=>s.kind),["image","image-expanded"]);
 assert.equal(single[0].image.imageUrl,single[1].image.imageUrl);
 assert.doesNotMatch(single.map(s=>s.narration).join(" "),/here is (?:an )?image/i);
 const story=buildHudHudStoryboard({role:"assistant",content:"Let's explore Jerusalem.",
  presentation:{kind:"image",query:"Jerusalem"},images:[first,more,third]});
 assert.deepEqual(story.map(s=>s.kind),["image","image-expanded","gallery"]);
 assert.equal(story[1].image.imageUrl,more.imageUrl,"the second source image expands");
 assert.deepEqual(story[2].images.map(x=>x.title),[third.title]);
 assert.equal(story[0].narration,"Here are photos of Jerusalem.");
});
test("full HudHud reuses one image DOM while caption slides away and next gallery enters horizontally",()=>{
 const stage=read("app/hudhud/HudHudFocusStage.tsx");
 const css=read("app/hudhud/hudhud-storyboard.css");
 assert.match(stage,/scene.kind==="image"\|\|scene.kind==="image-expanded"/);
 assert.match(stage,/hudStoryHeroExpanded/);
 assert.match(stage,/hudStoryHeroDescription/);
 assert.match(stage,/\?"hero":sceneIndex/);
 assert.match(stage,/\{latest&&visible&&!busy&&<div/);
 assert.match(css,/\.hudStoryHeroExpanded>img/);
 assert.match(css,/height \.78s cubic-bezier/);
 assert.match(css,/\.hudStoryHeroExpanded \.hudStoryHeroDescription/);
 assert.match(css,/transform:translateY\(50px\)/);
 assert.match(css,/@keyframes hudStoryGalleryEnter/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
test("signed-in Search Home gets the exact same sourced slideshow, per-scene audio and swipe gallery",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const provider=read("app/profile/ProfileImmersiveStage.tsx");
 assert.match(home,/playHomeImageStory=\(line:HudHudLine,index:number,startAt=0\)/);
 assert.match(home,/const scenes=buildHudHudStoryboard\(line\)/);
 assert.match(home,/const played=await player\.play\(scene\.narration/);
 assert.doesNotMatch(home,/await player\.playTransitionWhoosh\(\)/);
 assert.match(home,/await wait\(storySceneHoldMs\(scene\)\)/);
 assert.match(home,/onBoundary:char/);
 assert.match(home,/homeSceneWait\.current\?\.\(\)/);
 assert.match(home,/storyboard=\{homeStoryboard\}/);
 assert.match(home,/onStoryboardInterrupt=\{stopAudio\}/);
 assert.match(provider,/onReplyRef\.current\?\.\(assistant\.content,assistant,next\.length-1\)/);
 assert.match(provider,/onStoryboardReplay=\{onStoryboardReplay\}/);
 assert.match(provider,/ai\.images/);
 const route=read("app/api/discover/ask/route.ts");
 assert.match(route,/rankHudHudImageResults\(found\.results,mediaQuery\)/);
 assert.match(route,/const mediaQuery=scienceQuery\|\|presentation\.query/);
 assert.match(route,/const images=ranked\.filter/);
 assert.doesNotMatch(route,/Swipe to see more, or tap one for details/);
});

test("a later narration beat reuses only a matching sourced image, never an unrelated earlier topic",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(stack,/const beatSubject=scene\?\.narration\?hudHudPublicBeatFocus/);
 assert.match(stack,/const recentBeatPhoto=sceneIndex>=0\?/);
 assert.match(stack,/beatSubject\.caption\.test\(photo\.title\)/);
 assert.match(stack,/beatSubject\|\|sceneIndex>0\?null:sourceImages\[0\]/);
 assert.match(stack,/const basePhotoUrl=displayedPreview\?/);
 assert.match(stack,/hasReply\?\(manualPhoto\?photoUrl:directedUrl\|\|photoUrl\):\s*preparing\|\|question\.trim\(\)\|\|privateConversation\|\|rapidPhotoSubject\?null:galleryPhoto\.imageUrl/);
 assert.match(stack,/const imageUrl=localIdentity\?null:!prophetVisual&&!directionMode&&!fastPhoto\.photo&&rapidPhotoSubject&&fastPhoto\.holdUrl/);
 assert.match(stack,/const localIdentity=Boolean\(hasReply&&!preparing&&line\?\.homeVisual==="identity"\)/);
 assert.match(stack,/const rapidPhotoSubject=localIdentity\?"":fastPhoto\.subject/);
 assert.match(stack,/const noWebPhotos=[^\n]+ \|\|localIdentity|const noWebPhotos=[^\n]+\|\|localIdentity/);
 assert.match(stack,/data-prophet-active=\{prophetVisual\?"true":"false"\}/);
 assert.match(stack,/data-has-reply=\{hasReply\?"true":"false"\}/);
 assert.match(stack,/shcPhotoFallback shcBirdFallback/);
});
test("unavailable scene photographs retain the top image slot, three pricing options and bounded talk box",()=>{
 const fixed=read("app/search/search-fixed-home-media.css");
 const magnetic=read("app/search/search-magnetic-home.css");
 assert.match(fixed,/Photo-first invariant for ALL Search Home replies/);
 assert.match(fixed,/height:clamp\(465px,70svh,665px\)!important/);
 assert.match(fixed,/grid-template-rows:minmax\(190px,1fr\) 64px 148px!important/);
 assert.match(fixed,/\.shcPhotoEntrance,\.shcTierChooser,\.shcVoiceEntrance/);
 assert.match(fixed,/\.shcCommandCopy\{\s*min-height:0!important;flex:1 1 auto!important/);
 assert.match(magnetic,/grid-template-rows:minmax\(190px,1fr\) minmax\(59px,auto\) 148px!important/);
 assert.match(magnetic,/\.shcPhotoEntrance,\.shcTierChooser,\.shcVoiceEntrance/);
 assert.doesNotMatch(fixed,/grid-template-rows:0 0 minmax\(/);
 assert.doesNotMatch(magnetic,/grid-template-rows:0 0 minmax\(/);
 assert.match(fixed,/\.shcEditorialOffers\{\s*display:none!important/);
});
test("the Home talk box uses a focused spoken window rather than all explanation paragraphs",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const helper=read("app/lib/hudhud-command-passage.ts");
 const member=read("app/search/SearchMemberHome.tsx");
 assert.match(stack,/hudHudCommandFocusedPassage\(scene,activeChar\)/);
 assert.match(helper,/export function hudHudCommandFocusedPassage\(/);
 assert.match(helper,/const limit=Math\.max\(140,Math\.min\(340,Math\.floor\(maxChars\)\|\|260\)\)/);
 assert.doesNotMatch(stack,/extraReading&&<p className="shcFurtherReading"/);
 assert.match(member,/Read full answer &amp; verified sources/);
 assert.match(stack,/className="shcVoiceCopy shcCommandCopy"/);
});

test("short concrete visual commands enter image-first routing instead of an AI or profile answer",()=>{
 for(const [q,subject] of [["show me muslim girls","Muslim girls"],["Could you show me some Muslim women","Muslim women"],["show me cats","cats"],["show me the Great Wall of China","Great Wall of China"],["show me a red panda","red panda"],["show me a blue car","blue car"],["let me see microscopes","microscopes"]]){
  assert.equal(imageQueryFromHudHud(q),subject,q);
  assert.deepEqual(selectHudHudPresentation(q),{kind:"image",query:subject});
 }
 for(const q of ["show me how to pray","show me my profile","show me prayer times","show me Muslim girls near me","show me girls named Sarah","show me yellow","why do Muslims pray","tell me about cats","do not show me dogs","show me cats never mind","show me members","show me settings"]){
  assert.equal(hudHudSimpleVisualCommand(q),null,q);
  assert.notEqual(selectHudHudPresentation(q).kind,"image",q);
 }
});
test("community images use the published caption and known photo source, never profiles or clothing inference",()=>{
 const good={...photo("Two Muslim girls talking in narrow alleyway","pexels.com"),pageUrl:"https://www.pexels.com/photo/two-muslim-girls-talking-in-narrow-alleyway-34797717/",imageUrl:"https://images.pexels.com/photos/34797717/photo.jpeg"};
 const wrong=[
  {...good,title:"Muslim women praying outdoors",imageUrl:good.imageUrl+"?women"},
  {...good,title:"Girls wearing colorful headscarves",imageUrl:good.imageUrl+"?clothing"},
  {...good,title:"Muslim girls school building",imageUrl:good.imageUrl+"?building"},
  {...good,title:"Muslim girls profile",imageUrl:good.imageUrl+"?profile"},
  {...good,pageUrl:"https://example.org/profile",imageUrl:"https://images.example.org/private.jpg"}
 ];
 assert.equal(hudHudCommunityCaptionMatches(good.title,"show me Muslim girls"),true);
 assert.equal(hudHudCommunitySourceAllowed(good.pageUrl,good.imageUrl),true);
 assert.deepEqual(rankHudHudImageResults([...wrong,good],"Muslim girls"),[good]);
 const {relevance,openVisual}=hudHudMediaTestModules();
 assert.equal(relevance.hudHudPhotoIsRelevant(good.title,"show me Muslim girls",""),true);
 assert.equal(relevance.hudHudPhotoIsRelevant(wrong[1].title,"show me Muslim girls",""),false);
 assert.equal(openVisual.visualEvidence(wrong[0].title,"muslim girls"),false);
 const provider=read("lib/server/one-muslim-image-search.ts"),verification=read("lib/server/hudhud-photo-verification.ts");
 assert.ok(provider.includes("communityReserves.filter(p=>hudHudCommunityCaptionMatches(p.title,normalized))"));
 assert.ok(provider.includes("verifyTopPhotos(ranked,normalized,moderateHudHudPublicImages(ranked))"));
 assert.ok(verification.includes("hudHudCommunityPhotoSubject(target)?Promise.resolve([] as boolean[])"));
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.ok(stack.includes("const showTextSlide=Boolean(!localIdentity&&!explicitPhotoTurn"));
 assert.ok(stack.includes('data-topic-placeholder="true"'));assert.ok(stack.includes("Retry topic image search"));assert.ok(!stack.includes("Verified image unavailable"));
});


// The mounted guest/member explicit-photo path shares this bounded render gate.
// Candidate metadata or a stale publication cannot trigger spoken success.
test("Home photo acknowledgment requires current live proof and expires even with stuck pending work",async()=>{
 const {setHudHudVisibleScene,trackHomePhotoWork,waitForHomePhoto}=await import("../app/lib/hudhud-live-screen-context.ts");
 const previous=globalThis.document,turn={},obsolete={};
 const scene={imageUrl:"https://example.org/photo.jpg",pageUrl:"https://example.org/source",title:"A sourced scene",source:"Fixture"};
 const stop=trackHomePhotoWork(turn,()=>true);
 try{
  globalThis.document={hidden:false};
  setHudHudVisibleScene("test-render",scene,obsolete,()=>true);
  assert.equal(await waitForHomePhoto(turn,()=>true,0,20),"failed");
  setHudHudVisibleScene("test-render",scene,turn);
  assert.equal(await waitForHomePhoto(turn,()=>true,0,20),"failed");
  let painted=false;
  setHudHudVisibleScene("test-render",scene,turn,()=>painted);
  assert.equal(await waitForHomePhoto(turn,()=>true,0,20),"failed");
  painted=true;
  assert.equal(await waitForHomePhoto(turn,()=>true,0,100),"visible");
  painted=false;
  assert.equal(await waitForHomePhoto(turn,()=>true,0,20),"failed");
  assert.equal(await waitForHomePhoto(turn,()=>false,0,100),"cancelled");
  globalThis.document.hidden=true;
  assert.equal(await waitForHomePhoto(turn,()=>true,0,100),"cancelled");
 }finally{stop();setHudHudVisibleScene("test-render",null);if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
