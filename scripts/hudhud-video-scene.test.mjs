import assert from "node:assert/strict";
import test from "node:test";
import {approvedHudHudVideoClip} from "../app/lib/hudhud-video-scene.ts";

const clip={videoId:"dQw4w9WgXcQ",title:"Review sample (test only)",sourceUrl:"https://www.youtube.com/watch?v=dQw4w9WgXcQ",startSeconds:12,endSeconds:19,editorialReviewed:true};

test("only explicitly reviewed, exact-source, bounded clips enter HudHud",()=>{
 assert.deepEqual(approvedHudHudVideoClip(clip),clip);
 assert.equal(approvedHudHudVideoClip({...clip,editorialReviewed:false}),null);
 assert.equal(approvedHudHudVideoClip({...clip,videoId:"ABCDEFGHIJK"}),null);
 assert.equal(approvedHudHudVideoClip({...clip,sourceUrl:"https://evil.test/watch?v=dQw4w9WgXcQ"}),null);
 assert.equal(approvedHudHudVideoClip({...clip,sourceUrl:"http://www.youtube.com/watch?v=dQw4w9WgXcQ"}),null);
 assert.equal(approvedHudHudVideoClip({...clip,sourceUrl:"https://www.youtube.com.evil.test/watch?v=dQw4w9WgXcQ"}),null);
 assert.equal(approvedHudHudVideoClip({...clip,sourceUrl:"https://www.youtube.com/watch?v=dQw4w9WgXcQ@evil.test"}),null);
});
test("video cannot run indefinitely or claim a reversed interval",()=>{
 for(const [startSeconds,endSeconds] of [[0,0],[20,19],[1,1],[0,100],[0,NaN],[1,Infinity],[-1,10],[1,43300],[1.2,10]]){
  assert.equal(approvedHudHudVideoClip({...clip,startSeconds,endSeconds}),null);
 }
 assert.equal(approvedHudHudVideoClip({...clip,title:""}),null);
 assert.equal(approvedHudHudVideoClip({...clip,caption:"a".repeat(221)}),null);
});
