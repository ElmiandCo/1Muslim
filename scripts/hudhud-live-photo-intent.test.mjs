import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudLivePhotoSubject,HUDHUD_FAST_PHOTO_MIN_VIEW_MS,hudHudPhotoHoldRemaining} from "../app/lib/hudhud-live-photo-intent.mjs";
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
  ["Show me images of cats. Show me images of elephants","elephants"]
 ])assert.equal(hudHudLivePhotoSubject(utterance),subject,utterance);
});
test("not an explanatory, private, incomplete, or color request",()=>{
 for(const utterance of [
  "Tell me about cats","show me red","I want to know why cats sleep",
  "show me images of","Show me images of my cat","Show me pictures of our house",
  "Show me photos of private messages","show me images of cats actually",
  "hello","Do you have a photo?","Show me pictures of a cat but"
 ])assert.equal(hudHudLivePhotoSubject(utterance),null,utterance);
 assert.ok(HUDHUD_FAST_PHOTO_MIN_VIEW_MS>=2000);
});
test("speculative sources reuse the photo pipeline, a source-verified minimum frame, and no second search submission",()=>{
 const stage=file("app/search/SearchHudHudCardStack.tsx");
 const fast=file("app/search/useHudHudLiveVoicePhotos.ts");
 const photos=file("app/search/useHudHudTopicImages.ts");
 assert.match(fast,/hudHudLivePhotoSubject\(liveTranscript\)/);
 assert.match(fast,/prefetchHudHudTopicPhotos\(subject\)/);
 assert.match(fast,/hudHudFamilyPhotoMetadataAllowed\(photo\)/);
 assert.match(fast,/hudHudPhotoIsSuitableDisplayFormat\(photo,subject\)/);
 assert.match(fast,/hudHudPublicPersonCaptionMatches\(photo.title,person\)/);
 assert.match(fast,/hudHudPhotoHoldRemaining\(lastVisiblePhoto.current.shownAt\)/);
 assert.match(fast,/setHold\(\{subject,url:held.src\}\)/);
 assert.match(photos,/export function prefetchHudHudTopicPhotos/);
 assert.match(photos,/return sourcePhotos\(publicSubject\)/);
 assert.match(stage,/const fastPhoto=useHudHudLiveVoicePhotos\(/);
 assert.match(stage,/const displayedPreview=\(!directionMode&&fastPhoto.photo\)/);
 assert.match(stage,/fastPhoto.onPhotoLoaded\(imageUrl\)/);
 assert.doesNotMatch(stage,/fastPhoto\.holdUrl:basePhotoUrl/,"a previous subject must not stay visible over a new request");
 assert.match(stage,/awaitingVisual\?null:galleryPhoto\.imageUrl/,"the loader covers a pending voice request without a matching photograph");
 assert.match(fast,/!hudHudFamilyPhotoMetadataAllowed\(photo\)/);
 assert.match(fast,/setTimeout\(\(\)=>\{if\(!canceled\)setActive\(\{subject,photo:approved\}\)\},remain\)/);
 assert.doesNotMatch(fast,/hudHudLivePhotoSubject\(line\?\.content/);
});

test("a fresh image remains up for its full viewing window, an older image can switch instantly",()=>{
 const start=100000;
 assert.equal(hudHudPhotoHoldRemaining(start,start+1000),HUDHUD_FAST_PHOTO_MIN_VIEW_MS-1000);
 assert.equal(hudHudPhotoHoldRemaining(start,start+HUDHUD_FAST_PHOTO_MIN_VIEW_MS),0);
 assert.equal(hudHudPhotoHoldRemaining(start,start+10000),0);
 assert.equal(hudHudPhotoHoldRemaining(0,start),0);
 assert.equal(hudHudPhotoHoldRemaining(start,start-100),HUDHUD_FAST_PHOTO_MIN_VIEW_MS);
});
