import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {parseHudHudDeepWatchIntent,rankDeepWatchCandidates,episodeFromTitle}
 from "../app/lib/hudhud-deepwatch-intent.ts";
import {approvedHudHudVideoClip} from "../app/lib/hudhud-video-scene.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const approved=[
 {videoId:"ABCDEFGHIJK",title:"O Messenger | Ep. 10",episode:10,durationSeconds:null,origin:"registry"},
 {videoId:"LMNOPQRSTUV",title:"O Messenger | Final Episode",episode:null,durationSeconds:null,origin:"registry"},
 {videoId:"WXYZabcdefg",title:"Stories of the Prophets | EP11 — The Final Call",episode:11,durationSeconds:400,origin:"approved-catalog"},
];
test("HudHud understands spoken episode and narrative search, never invents a timestamp",()=>{
 const req=parseHudHudDeepWatchIntent("Hudhud Play that scene from Messengers Episode 11 where the prophet did this specific thing");
 assert.ok(req);
 assert.equal(req.episode,11);assert.equal(req.requestedSecond,null);
 assert.match(req.series,/messenger/i);assert.match(req.moment,/prophet did/i);
 const results=rankDeepWatchCandidates(req,approved);
 assert.equal(results.length,2,"similar show with Episode 11 must not replace requested show's episode");
 assert.equal(results.find(x=>x.episode===11),undefined);
});
test("a timestamp supplied by the viewer can be bounded and played without falsely claiming scene review",()=>{
 const req=parseHudHudDeepWatchIntent("Hudhud play O Messenger episode 10 at 12:40 for 15 seconds");
 assert.ok(req);assert.equal(req.episode,10);assert.equal(req.requestedSecond,760);
 assert.equal(req.durationSeconds,15);
 const match=rankDeepWatchCandidates(req,approved).find(x=>x.episode===10);
 assert.equal(match?.videoId,"ABCDEFGHIJK");
 const clip=approvedHudHudVideoClip({videoId:match.videoId,title:match.title,
  sourceUrl:"https://www.youtube.com/watch?v="+match.videoId,
  startSeconds:req.requestedSecond,endSeconds:req.requestedSecond+req.durationSeconds,
  viewerTimestamp:true,editorialReviewed:false});
 assert.equal(clip?.editorialReviewed,false);
 assert.equal(clip?.endSeconds,775);
});
test("no inferred scene allowed from vague timestamp or unsafe unapproved metadata",()=>{
 assert.equal(parseHudHudDeepWatchIntent("What is the story of the messengers?"),null);
 assert.equal(parseHudHudDeepWatchIntent("Hudhud play episode 11 at 12:40"),null);
 assert.equal(parseHudHudDeepWatchIntent("Hudhud play O Messenger episode 11 at 72:70"),null);
 assert.equal(approvedHudHudVideoClip({videoId:"ABCDEFGHIJK",title:"test",sourceUrl:"https://www.youtube.com/watch?v=ABCDEFGHIJK",startSeconds:2,endSeconds:12,editorialReviewed:false}),null);
 assert.equal(episodeFromTitle("O Messenger | Ep. 10"),10);
 assert.equal(episodeFromTitle("Stories of the Prophets | EP11"),11);
});
test("DeepWatch route verifies approved catalog and exclusions; HudHud confirms without voice overlap",()=>{
 const route=read("app/api/hudhud/deepwatch-scene/route.ts");
 const page=read("app/hudhud/page.tsx");
 const player=read("app/hudhud/HudHudVideoScene.tsx");
 assert.match(route,/\.eq\("status","approved"\)/);
 assert.match(route,/admin_video_roster_exclusions/);
 assert.match(route,/if\(intent.episode!==null&&!exact.length\)/);
 assert.match(route,/viewerTimestamp:true/);
 assert.match(route,/videoRegistry/);
 assert.match(page,/parseHudHudDeepWatchIntent\(message\)/);
 assert.match(route,/Was that the scene you meant/);
 assert.match(page,/if\(videoIntent\|\|confirmation\)/);
 assert.match(player,/time selected by you/);
 assert.match(player,/complete\(false\)/);
 assert.match(player,/complete\(true\)/);
 assert.match(page,/if\(!completed\)/);
 assert.match(page,/couldn't finish playing/);
});
