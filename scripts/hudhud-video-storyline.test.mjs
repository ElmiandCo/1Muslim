import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {buildHudHudStoryboard,storySceneHoldMs} from "../app/lib/hudhud-storyboard.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const clip={videoId:"dQw4w9WgXcQ",title:"Review sample (test only)",sourceUrl:"https://www.youtube.com/watch?v=dQw4w9WgXcQ",startSeconds:12,endSeconds:19,editorialReviewed:true};

test("reviewed timed clips join the existing HudHud storyline without overwriting the answer",()=>{
 const line={role:"assistant",content:"A short source-backed explanation.",videoClips:[clip]};
 const scenes=buildHudHudStoryboard(line);
 assert.equal(scenes[0].kind,"video");
 assert.equal(scenes[0].clip.startSeconds,12);
 assert.equal(scenes[0].clip.endSeconds,19);
 assert.equal(scenes.at(-1).kind,"answer");
 assert.ok(storySceneHoldMs(scenes[0])>=2400);
});
test("generative text cannot populate video scenes without editorially reviewed metadata",()=>{
 const line={role:"assistant",content:"Here is a video about faith.",videoClips:[{...clip,editorialReviewed:false}]};
 assert.equal(buildHudHudStoryboard(line).some(x=>x.kind==="video"),false);
});
test("video has a bounded start/end gate and does not take over TTS or ordinary card taps",()=>{
 const stage=read("app/hudhud/HudHudFocusStage.tsx");
 const page=read("app/hudhud/page.tsx");
 const player=read("app/hudhud/HudHudVideoScene.tsx");
 assert.match(stage,/onVideoSceneComplete/);
 assert.match(stage,/hudStoryVideoPlayer/);
 assert.match(page,/if\(scene.kind==="video"\)/);
 assert.match(page,/finishStoryWait\.current\?\.\(\)/);
 assert.match(player,/getCurrentTime\(\)/);
 assert.match(player,/current>=clip.endSeconds/);
 assert.match(player,/player\.current\?\.pauseVideo\(\)/);
 assert.match(player,/mute:"1"/);
 assert.match(player,/Tap to hear/);
 assert.match(player,/Story continues automatically/);
});

test("DeepWatch media stays silent when resumed and cannot finish a scene in a hidden tab",()=>{
 const player=read("app/hudhud/HudHudVideoScene.tsx");
 assert.match(player,/else\{player\.current\?\.mute\(\);setMuted\(true\);player\.current\?\.playVideo\(\)/);
 assert.match(player,/if\(!live\|\|finished\|\|document\.hidden\)return/);
 assert.match(player,/if\(activeRef\.current&&!document\.hidden\)target\.playVideo\(\)/);
 assert.match(player,/remainingMs\s*-=/);
 assert.match(player,/if\(!document\.hidden&&activeRef\.current\)/);
 assert.match(player,/clearInterval\(timeout\)/);
 assert.match(player,/setNeedsTap\(true\)/);
});
