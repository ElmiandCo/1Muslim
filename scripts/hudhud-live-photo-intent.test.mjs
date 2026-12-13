import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudLivePhotoSubject} from "../app/lib/hudhud-live-photo-intent.mjs";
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
 assert.match(stage,/const displayedPreview=\(!directionMode&&fastPhoto.photo\)/);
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
 assert.match(photos,/if\(controller\.signal\.aborted\)return \[\];\s*return fetchVerified\(\)/);
});
