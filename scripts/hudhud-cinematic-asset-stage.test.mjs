import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 hudHudCinematicAssetIsSafe,hudHudCinematicCueMatches,hudHudCinematicLoopCount,
 HUDHUD_MEDIA_EXIT_MS,HUDHUD_MEDIA_ENTER_MS
} from "../app/lib/hudhud-cinematic-asset.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const asset={id:"s1",cueId:"mention-cross",kind:"icon",src:"https://cdn.example.org/cross.png",
 alt:"Christian cross symbol",sourcePage:"https://commons.wikimedia.org/wiki/File:Cross.png",
 credit:"Artist name",license:"CC BY 4.0"};
test("HTTPS and credited license metadata required before rendering",()=>{
 assert.equal(hudHudCinematicAssetIsSafe(asset),true);
 assert.equal(hudHudCinematicAssetIsSafe({...asset,src:"javascript:alert(1)"}),false);
 assert.equal(hudHudCinematicAssetIsSafe({...asset,src:"http://example.org/x.png"}),false);
 assert.equal(hudHudCinematicAssetIsSafe({...asset,credit:""}),false);
 assert.equal(hudHudCinematicAssetIsSafe({...asset,license:""}),false);
 assert.equal(hudHudCinematicAssetIsSafe({...asset,src:"https://cdn.example.org/cross.svg"}),false);
});
test("narration cue explicitly selects visual, no independent slideshow",()=>{
 assert.equal(hudHudCinematicCueMatches(asset,"mention-cross"),true);
 assert.equal(hudHudCinematicCueMatches(asset,"mention-makkah"),false);
 assert.equal(hudHudCinematicCueMatches(null,"mention-cross"),false);
});
test("two/three exact loops use licensed GIF-to-video; GIF img cannot guarantee counts",()=>{
 const video={...asset,kind:"gif-video",src:"https://cdn.example.org/animation.webm",poster:"https://cdn.example.org/still.png",loops:3};
 assert.equal(hudHudCinematicAssetIsSafe(video),true);
 assert.equal(hudHudCinematicLoopCount(video),3);
 assert.equal(hudHudCinematicLoopCount({...video,loops:2}),2);
 const gif={...video,kind:"gif",src:"https://cdn.example.org/animation.gif"};
 assert.equal(hudHudCinematicAssetIsSafe(gif),true);
 assert.equal(hudHudCinematicLoopCount(gif),0);
 assert.equal(hudHudCinematicAssetIsSafe({...video,src:"https://cdn.example.org/no-loop.gif"}),false);
});
test("white stage, one layer, down exit, rising PNG, mute/reduced motion safety",()=>{
 const component=read("app/components/HudHudCinematicAssetStage.tsx");
 const style=read("app/components/hudhud-cinematic-asset-stage.css");
 assert.match(component,/current\.current=next/);
 assert.match(component,/setVisible\(next\)/);
 assert.match(component,/hudHudCinematicCueMatches\(scene,spokenCueId\)/);
 assert.match(component,/onEnded=\{onEnded\}/);
 assert.match(component,/completed\.current>=hudHudCinematicLoopCount\(item\)/);
 assert.match(component,/muted playsInline/);
 // Same-ID assets may change URLs after new reviewed provider results.
 assert.match(component,/next\?\.src===current\.current\?\.src/);
 assert.match(component,/document\.addEventListener\("visibilitychange",update\)/);
 assert.match(component,/paused\|\|reduceMotion\|\|!pageVisible/);
 assert.match(component,/completed\.current>=hudHudCinematicLoopCount\(item\)/);
 assert.doesNotMatch(component,/<img[^>]+className=".*Previous/);
 assert.match(style,/background:#fff/);
 assert.match(style,/data-phase="exit"/);
 assert.match(style,/data-kind="icon"/);
 assert.match(style,/prefers-reduced-motion:reduce/);
 assert.equal(HUDHUD_MEDIA_EXIT_MS,450);
 assert.equal(HUDHUD_MEDIA_ENTER_MS,550);
});
