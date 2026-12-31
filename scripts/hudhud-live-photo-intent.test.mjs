import test from "node:test";
import "./hudhud-presentation-orbit.test.mjs";
import "./hudhud-conversation-visual.test.mjs";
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
 assert.match(photos,/prefetchHudHudTopicPhotos\(publicSubject:string,signal\?:AbortSignal,retryMissing=true\)/);
 assert.match(photos,/return sourcePhotos\(publicSubject,signal,retryMissing\)/);
 assert.match(file("app/search/HudHudConversationStill.tsx"),/prefetchHudHudTopicPhotos\(subject,controller\.signal,false\)/);
 assert.match(stage,/const fastPhoto=useHudHudLiveVoicePhotos\(/);
 assert.match(stage,/const previewCandidate=\(!directionMode&&fastPhoto.photo\)/);
 // Speculative images remain available before the answer, but a late old
 // preview must never replace a manually selected or differently narrated image.
 assert.match(stage,/const displayedPreview=hasReply&&\(manualPhoto\|\|!previewCandidate\|\|/);
 assert.match(stage,/Boolean\(exactBeat&&!matchesContext\(previewCandidate.title\|\|"",exactBeat\)\)/);
 assert.match(stage,/fastPhoto.onPhotoLoaded\(imageUrl\)/);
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

test("preview promotion cannot replace the current spoken subject or explicit selection",()=>{
 const stage=file("app/search/SearchHudHudCardStack.tsx");
 const match=stage.match(/const displayedPreview=([^;]+);/);
 assert.ok(match,"mounted preview selection expression");
 const select=new Function("hasReply","manualPhoto","activeCue","previewCandidate","hudHudPhotoMatchesSpokenCue","exactBeat","matchesContext","return "+match[1]);
 const first={title:"Transformers 2007"},second={title:"Dark of the Moon 2011"};
 const matches=(title,cue)=>title===cue.query;
 const contextMatches=(title,beat)=>title===beat;
 const pick=(hasReply,manualPhoto,activeCue,previewCandidate,beat="")=>select(hasReply,manualPhoto,activeCue,previewCandidate,matches,beat,contextMatches);
 assert.equal(pick(false,null,{query:second.title},first),first);
 assert.equal(pick(true,null,{query:second.title},first),null);
 assert.equal(pick(true,null,{query:second.title},second),second);
 assert.equal(pick(true,null,null,first),first);
 assert.equal(pick(true,second,{query:second.title},first),null);
 assert.equal(pick(true,null,{query:second.title},null),null);
 assert.equal(pick(true,null,null,first,second.title),null);
 assert.equal(pick(true,null,null,second,second.title),second);
 assert.equal(pick(true,null,null,null,second.title),null);
});
