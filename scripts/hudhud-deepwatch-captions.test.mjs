import assert from "node:assert/strict";
import test from "node:test";
import {suggestedDeepWatchCaptionMoment} from "../app/lib/hudhud-deepwatch-captions.ts";
import {approvedHudHudVideoClip} from "../app/lib/hudhud-video-scene.ts";

const words=[
 {word:"He",start_seconds:89,end_seconds:89.3},
 {word:"broke",start_seconds:90,end_seconds:90.5},
 {word:"those",start_seconds:90.6,end_seconds:90.9},
 {word:"idols",start_seconds:91,end_seconds:91.5},
 {word:"inside",start_seconds:91.8,end_seconds:92.3},
 {word:"the",start_seconds:92.5,end_seconds:92.6},
 {word:"temple",start_seconds:93,end_seconds:94},
];
test("transcript scene hints must match three meaningful words inside 22 seconds",()=>{
 const result=suggestedDeepWatchCaptionMoment("when he broke those idols inside the temple",words);
 assert.ok(result);
 assert.equal(result.startSeconds,88);
 assert.ok(result.endSeconds>93);
 assert.ok(result.matchedWords.length>=3);
});
test("generic prophet questions and caption-less episodes never generate fictional timestamps",()=>{
 assert.equal(suggestedDeepWatchCaptionMoment("where the prophet did that specific thing",words),null);
 assert.equal(suggestedDeepWatchCaptionMoment("where he broke the idols inside the temple",[]),null);
 assert.equal(suggestedDeepWatchCaptionMoment("where he broke the idols inside the temple",[
  {word:"broke",start_seconds:8,end_seconds:8.2},
  {word:"idols",start_seconds:80,end_seconds:80.5},
  {word:"temple",start_seconds:150,end_seconds:151},
 ]),null);
});
test("caption proposals are transparent about provenance, unlike independently reviewed scenes",()=>{
 const shared={videoId:"ABCDEFGHIJK",title:"Approved DeepWatch source",
  sourceUrl:"https://www.youtube.com/watch?v=ABCDEFGHIJK",startSeconds:88,endSeconds:102};
 const clip=approvedHudHudVideoClip({...shared,editorialReviewed:false,captionMatched:true,
  caption:"Possible source-caption match; not reviewed."});
 assert.equal(clip?.captionMatched,true);
 assert.equal(clip?.editorialReviewed,false);
 assert.equal(approvedHudHudVideoClip({...shared,editorialReviewed:false,captionMatched:false}),null);
 assert.equal(approvedHudHudVideoClip({...shared,editorialReviewed:false}),null);
});
