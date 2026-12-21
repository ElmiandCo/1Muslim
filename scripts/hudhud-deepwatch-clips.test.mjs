import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const compile=path=>{
 const src=ts.transpileModule(read(path),{compilerOptions:{
  module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022
 }}).outputText;
 const module={exports:{}};
 new Function("module","exports","require",src)(module,module.exports,()=>{throw Error("Unexpected external import")});
 return module.exports;
};
const {suggestedDeepWatchCaptionMoment}=compile("app/lib/hudhud-deepwatch-captions.ts");
const words=[
 {word:"He",start_seconds:89,end_seconds:89.3},
 {word:"broke",start_seconds:90,end_seconds:90.5},
 {word:"those",start_seconds:90.6,end_seconds:90.9},
 {word:"idols",start_seconds:91,end_seconds:91.5},
 {word:"inside",start_seconds:91.8,end_seconds:92.3},
 {word:"the",start_seconds:92.5,end_seconds:92.6},
 {word:"temple",start_seconds:93,end_seconds:94}
];
test("DeepWatch scene excerpt uses REAL word-caption timecodes with >=3 matched keys",()=>{
 const match=suggestedDeepWatchCaptionMoment("where he broke those idols inside the temple",words);
 assert.equal(match?.startSeconds,88);
 assert.ok(match?.endSeconds>93&&match.endSeconds-match.startSeconds<=20);
 assert.ok(match.matchedWords.length>=3);
});
test("never invent historical clip timestamps from generic Prophet questions or unrelated captions",()=>{
 assert.equal(suggestedDeepWatchCaptionMoment("when the Prophet did that thing",words),null);
 assert.equal(suggestedDeepWatchCaptionMoment("where he broke idols in the temple",[]),null);
 assert.equal(suggestedDeepWatchCaptionMoment("where he broke idols in the temple",[
  {word:"broke",start_seconds:0,end_seconds:.5},
  {word:"idols",start_seconds:60,end_seconds:61},
  {word:"temple",start_seconds:120,end_seconds:121}
 ]),null);
});
test("video relevance preserves Allah's capital A and complete named show titles",()=>{
 const relevance=read("app/lib/hudhud-media-relevance.ts");
 assert.match(relevance,/videoSubject\.toLowerCase\(\)/);
 assert.match(relevance,/hudHudPublicMediaSubject\(videoSubject\)/);
 assert.match(relevance,/hudHudMediaTitleMatchesCaption\(title,named\)/);
 const match=hudHudMediaTestModules().relevance.hudHudVideoIsRelevant;
 assert.equal(match("Allah's mercy explained","Show me videos about Allah","Allah"),true);
 assert.equal(match("The history of Rome","Show me videos about Allah","Allah"),false);
 assert.equal(match("Tom & Jerry animation compilation","Show video about Tom and Jerry","Tom and Jerry"),true);
 assert.equal(match("Tom Cruise interview","Show video about Tom and Jerry","Tom and Jerry"),false);
});
test("source clip endpoint checks approved DeepWatch IDs, excludes hidden videos and does not call YouTube for moments",()=>{
 const route=read("app/api/hudhud/video-moment/route.ts");
 assert.match(route,/admin_video_roster_exclusions/);
 assert.match(route,/\.eq\("status","approved"\)/);
 assert.match(route,/video_word_captions/);
 assert.match(route,/suggestedDeepWatchCaptionMoment/);
 assert.match(route,/source:"viewer"/);
 assert.match(route,/source:"caption"/);
 assert.match(route,/\.limit\(5000\)/);
 assert.doesNotMatch(route,/youtube\.com\/api|googleapis\.com\/youtube/);
 assert.match(route,/no-store/);
});
test("verified DeepWatch Shorts, approved episodes and public external videos have separate labels",()=>{
 const route=read("app/api/hudhud/approved-videos/route.ts");
 const hook=read("app/search/useHudHudApprovedVideos.ts");
 const scene=read("app/components/HudHudLayeredPresentation.tsx");
 assert.match(route,/item\.format==="phone"/);
 assert.match(route,/adminDb\(\)\.from\("islamic_video_registry"\)/);
 assert.match(route,/source:"Approved DeepWatch"/);
 assert.match(route,/clipEndSeconds/);
 assert.match(hook,/format\?:"short"\|"episode"/);
 assert.match(scene,/Verified DeepWatch Short/);
 assert.match(scene,/not DeepWatch-approved/);
 assert.match(scene,/hldDeepWatchClipMenu/);
 assert.match(scene,/hldClipTimeControls/);
});
test("one second video/audio handoff pauses HudHud, recovers automatically and keeps layout",()=>{
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const player=read("app/components/HudHudClipPlayer.tsx");
 const css=read("app/components/hudhud-deepwatch-clips.css");
 assert.match(stage,/wasSpeakingBeforeVideo\.current=Boolean\(storyboard\?\.playing&&!playbackPaused\)/);
 assert.match(stage,/if\(wasSpeakingBeforeVideo\.current\)onPause\?\.\(\)/);
 assert.match(stage,/new Event\("1muslim:audio-focus"\)/);
 assert.match(stage,/setVideoCinema\(true\)/);
 assert.match(stage,/setVideoCinema\(false\)/);
 assert.match(stage,/videoStartTimer\.current=window\.setTimeout/);
 assert.match(stage,/onPauseNow\.current\?\.\(\)/);
 assert.match(stage,/data-video-cinema=\{videoCinema/);
 assert.match(css,/transition:opacity 1000ms/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(player,/youtube-nocookie\.com\/embed/);
 assert.match(player,/clip\.endSeconds!==null/);
 assert.match(player,/getCurrentTime/);
 assert.match(player,/onStateChange/);
 assert.match(player,/Tap to hear/);
 assert.match(player,/visibilitychange/);
 assert.match(stage,/15-second source preview, not a verified match/);
 assert.match(stage,/Play 15s preview/);
 assert.match(player,/clip\.provenance==="preview"/);
 assert.match(stage,/videoCandidate\?\.format==="short"\?/);
});
