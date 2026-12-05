import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudLivePhotoSubject,HUDHUD_FAST_PHOTO_MIN_VIEW_MS} from "../app/lib/hudhud-live-photo-intent.mjs";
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
 const photos=file("app/search/useHudHudTopicImages.ts");
 assert.match(stage,/hudHudLivePhotoSubject\(liveTranscript\)/);
 assert.match(stage,/prefetchHudHudTopicPhotos\(subject\)/);
 assert.match(stage,/hudHudFamilyPhotoMetadataAllowed\(photo\)/);
 assert.match(stage,/hudHudPhotoIsSuitableDisplayFormat\(photo,subject\)/);
 assert.match(stage,/hudHudPublicPersonCaptionMatches\(photo.title,person\)/);
 assert.match(stage,/HUDHUD_FAST_PHOTO_MIN_VIEW_MS/);
 assert.match(stage,/setRapidHold\(\{subject,url:held.src\}\)/);
 assert.match(photos,/export function prefetchHudHudTopicPhotos/);
 assert.match(photos,/return sourcePhotos\(publicSubject\)/);
 assert.doesNotMatch(stage,/hudHudLivePhotoSubject\(line\?\.content/);
});
