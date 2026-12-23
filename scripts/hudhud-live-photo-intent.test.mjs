import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudLivePhotoSubject,hudHudUnresolvedPhotoReference} from "../app/lib/hudhud-live-photo-intent.mjs";
const file=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("explicit photo speech exposes the subject before Search submits",()=>{
 for(const [utterance,subject] of [
  ["Show me images of a cat","cat"],
  ["Show me photos of a dog","dog"],
  ["Show me pictures of a flower","flower"],
  ["Show me images of Robert Downey Jr.","Robert Downey Jr"],
  ["can you show me images of a blue jay","blue jay"],
  ["Um, show me more pictures of tigers","tigers"],
  ["Show me photos of cats, actually dogs","dogs"],
  ["Show me images of cats. Show me images of elephants","elephants"],
  ["Hey, show me a blue jay","blue jay"],
  ["Show me the pyramids","pyramids"]
 ])assert.equal(hudHudLivePhotoSubject(utterance),subject,utterance);
});
test("not an explanatory, private, incomplete, or color request",()=>{
 for(const utterance of [
  "Tell me about cats","show me red","show me this","show me how","I want to know why cats sleep",
  "show me images of","Show me images of my cat","Show me pictures of our house",
  "Show me photos of private messages","show me images of cats actually",
  "hello","Do you have a photo?","Show me pictures of a cat but"
 ])assert.equal(hudHudLivePhotoSubject(utterance),null,utterance);
});
test("speculative sources reuse the verified photo pipeline without a fixed display delay",()=>{
 const stage=file("app/search/SearchHudHudCardStack.tsx");
 const fast=file("app/search/useHudHudLiveVoicePhotos.ts");
 const photos=file("app/search/useHudHudTopicImages.ts");
 assert.match(fast,/hudHudLivePhotoSubject\(liveTranscript\)/);
 assert.match(fast,/prefetchHudHudTopicPhotos\(subject,controller\.signal\)/);
 assert.match(fast,/hudHudFamilyPhotoMetadataAllowed\(photo\)/);
 assert.match(fast,/hudHudPhotoIsSuitableDisplayFormat\(photo,subject\)/);
 assert.match(fast,/hudHudPublicPersonCaptionMatches\(photo.title,person\)/);
 assert.match(fast,/!hudHudProphetVisual\(candidate\)/);
 assert.match(fast,/!hudHudRequestedVerseKey\(candidate\)/);
 assert.doesNotMatch(fast,/hudHudPhotoHoldRemaining\(lastVisiblePhoto.current.shownAt\)/);
 assert.match(fast,/setHold\(\{subject,url:held.src\}\)/);
 assert.match(photos,/export function prefetchHudHudTopicPhotos/);
 assert.match(photos,/return sourcePhotos\(publicSubject,signal\)/);
 assert.match(stage,/const fastPhoto=useHudHudLiveVoicePhotos\(/);
 assert.match(stage,/const displayedPreview=localIdentity\?null:\(!directionMode&&fastPhoto\.photo\)\|\|quickPersonPhoto\|\|pendingPhoto/);
 // The shared cached/load decode handler may name the URL differently.
 // Require the actual current attempt and node, real decode, successful
 // readiness, and the original non-presentation fast-photo handoff.
 assert.match(stage,/if\(!attempt\|\|homePhotoElement\.current!==img\|\|!isCurrentHomePhoto\(attempt,url\)\)return;/);
 assert.match(stage,/const ready=await decodeHomePhoto\(img,url\);\s*if\(!img\.isConnected\|\|homePhotoElement\.current!==img\|\|currentFrame\.current!==frameKey\|\|!isCurrentHomePhoto\(attempt,url\)\)return;\s*if\(!ready\)\{failHomePhoto\(url,attempt\);return\}\s*if\(!presentationVisible\)fastPhoto\.onPhotoLoaded\(url\);/);
 assert.match(stage,/onLoad=\{event=>\{void settleMountedHomePhoto\(event\.currentTarget,imageUrl,homePhotoAttempt\.current\)\}\}/);
 assert.match(stage,/if\(imageUrl&&img\?\.complete&&img\.naturalWidth>0&&img\.naturalHeight>0\)\s*void settleMountedHomePhoto\(img,imageUrl,homePhotoAttempt\.current\);/);
 assert.match(stage,/fastPhoto.holdUrl/);
 assert.match(fast,/!hudHudFamilyPhotoMetadataAllowed\(photo\)/);
 assert.match(fast,/for\(const approved of candidates\.slice\(0,4\)\)/);
 assert.match(fast,/if\(img\.decode\)await img\.decode\(\)/);
 assert.match(fast,/canceled=true;controller\.abort\(\)/);
 assert.match(fast,/setActive\(\{subject,photo:approved\}\)/);
 assert.doesNotMatch(fast,/setTimeout\(\(\)=>\{[\s\S]*?prefetchHudHudTopicPhotos\(subject,controller\.signal\)/);
 assert.doesNotMatch(fast,/hudHudLivePhotoSubject\(line\?\.content/);
});


test("only foreground/first-topic empty lookups retry, and provider errors do not retry",()=>{
 const photos=file("app/search/useHudHudTopicImages.ts");
 assert.match(photos,/function sourcePhotos\(subject:string,signal\?:AbortSignal,retryMissing=true\)/);
 assert.match(photos,/index===0\?sourcePhotos\(subject,controller\.signal\):sourcePhotos\(subject,controller\.signal,false\)/);
 assert.match(photos,/if\(!response\.ok\)throw new Error/);
 assert.match(photos,/fetchVerified\(\)\.then\(async images=>\{/);
 assert.match(photos,/if\(images\.length\|\|!retryMissing\|\|controller\.signal\.aborted\)return images/);
 assert.match(photos,/if\(controller\.signal\.aborted\)return \[\];/);
 assert.match(photos,/return fetchVerified\(retry\)/);
 assert.match(photos,/const retry=floral\.length\?floral\[0\]\.replace\(/);
});

test("assistant identity, usage, local controls and canceled speech never become public image topics",()=>{
 for(const q of [
  "show me yourself","show me photos of yourself","show me your face",
  "show me HudHud","show me your progress","show me your usage",
  "show me HudHud's logo","show me your settings","show me how you work",
  "show me what you can do","show me images","show me pictures",
  "show me cats never mind","show me images of cats, forget that",
  "show me a dog, actually never mind"
 ])assert.equal(hudHudLivePhotoSubject(q),null,q);
 for(const [q,expected] of [
  ["show me cats. show me dogs","dogs"],
  ["show me cats never mind. show me dogs","dogs"],
  ["show me the Iron Man movie","Iron Man movie"],
  ["show me How to Train Your Dragon","How to Train Your Dragon"],
  ["show me HudHud the bird","HudHud the bird"],
  ["show me Robert Downey Jr.","Robert Downey Jr"]
 ])assert.equal(hudHudLivePhotoSubject(q),expected,q);
});

test("singular media requests and corrected self references never leak into public photo search",()=>{
 for(const [q,expected] of [
 [
  "show me a photo of yourself",
  null
 ],
 [
  "show me a picture of you",
  null
 ],
 [
  "show me an image of your logo",
  null
 ],
 [
  "show me a photograph of HudHud",
  null
 ],
 [
  "show me a photo of HoodHood",
  null
 ],
 [
  "show me yourself please",
  null
 ],
 [
  "show me a picture of yourself and a cat",
  null
 ],
 [
  "show me photos of cats, actually show me a photo of yourself",
  null
 ],
 [
  "show me dogs, actually a photograph of your own logo",
  null
 ],
 [
  "show me your identity",
  null
 ],
 [
  "show me an image",
  null
 ],
 [
  "show me a photo of a cat",
  "cat"
 ],
 [
  "show me a picture of dogs",
  "dogs"
 ],
 [
  "show me an image of Iron Man",
  "Iron Man"
 ],
 [
  "show me cats, actually show me a photo of dogs",
  "dogs"
 ],
 [
  "show me a photograph of HudHud the bird",
  "HudHud the bird"
 ],
 [
  "show me the movie You Only Live Twice",
  "movie You Only Live Twice"
 ],
 [
  "show me a picture of Robert Downey Jr.",
  "Robert Downey Jr"
 ],
 [
  "show me cats never mind. show me a photo of dogs",
  "dogs"
 ],
 [
  "show me a picture of my house",
  null
 ],
 [
  "show me images of cats, forget that",
  null
 ],
 [
  "show me How to Train Your Dragon",
  "How to Train Your Dragon"
 ],
 [
  "show me photos of cats, actually dogs",
  "dogs"
 ],
 [
  "show me photos of yourself",
  null
 ],
 [
  "show me your progress",
  null
 ],
 [
  "show me images of The Picture of Dorian Gray",
  "Picture of Dorian Gray"
 ],
 [
  "show me more tigers",
  "tigers"
 ],
 [
  "show me a few photos of cats",
  "cats"
 ]
])assert.equal(hudHudLivePhotoSubject(q),expected,q);
});

test("unresolved visual referents never enter the speculative photo lane",()=>{
 for(const raw of ["Show me an image of him","Show me a picture of her","Show me photos of them both","Show me pictures of that actor","Show me a photo of his face","Show me images of the same character","Show me a picture of her in costume","Show me photos of cats, actually him","Show me it again","Show me that person"]){
  assert.equal(hudHudLivePhotoSubject(raw),null,raw);
 }
 for(const raw of ["Show me an image of him","Could you show me a photo of her in costume?","Give me pictures of that actor","Pictures of them both","Show me a photo of his face","Show me an image of the same character"]){
  assert.equal(hudHudUnresolvedPhotoReference(raw),true,raw);
 }
 for(const [raw,subject] of [["Show me the movie Her","movie Her"],["Show me the movie It Follows","movie It Follows"],["Show me Robert Downey Jr.","Robert Downey Jr"],["Show me a cat","cat"],["Show me photos of Doctor Doom","Doctor Doom"]]){
  assert.equal(hudHudUnresolvedPhotoReference(raw),false,raw);
  assert.equal(hudHudLivePhotoSubject(raw),subject,raw);
 }
 assert.equal(hudHudUnresolvedPhotoReference("What happened to him?"),false);
});
