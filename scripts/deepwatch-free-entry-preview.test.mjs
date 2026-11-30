import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {
 BASIC_WATCH_SECONDS,HUDHUD_FREE_PRESENTATIONS,canRunDeepWatchAccessPreview,
 deepWatchPreviewTier,basicWatchTab,isBasicWatchCategory,watchSecondsAfterTick,
 shouldPauseForWatchBreak,hudHudAllowanceNotice
} from "../app/deepwatch/deepwatch-access-policy.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const player=read("app/deepwatch/page.tsx");
const gate=read("app/deepwatch/DeepWatchAccessPreview.tsx");
const allowance=read("app/preview/hudhud-allowance/page.tsx");

test("production host cannot be gated or shown preview even with query parameter",()=>{
 for(const hostname of ["1muslim.live","www.1muslim.live","attacker-vercel.app.example.org","example.com"]){
  assert.equal(canRunDeepWatchAccessPreview(hostname,"?accessPreview=1&watchTest=1"),false,hostname);
 }
 for(const host of ["localhost","127.0.0.1","example.vercel.app"]){
  assert.equal(canRunDeepWatchAccessPreview(host,"?accessPreview=1"),true,host);
  assert.equal(canRunDeepWatchAccessPreview(host,"?watchTest=1"),false,host);
 }
 assert.equal(deepWatchPreviewTier("?tier=unlocked"),"unlocked");
 assert.equal(deepWatchPreviewTier("?tier=free"),"basic");
});
test("basic preview includes Movies, Shows and Kids; unlocked has unrestricted category tabs",()=>{
 assert.equal(BASIC_WATCH_SECONDS,1800);
 assert.deepEqual(["Home","Movies","Series","TV Shows","Kids"].map(basicWatchTab),[true,true,true,true,true]);
 assert.equal(basicWatchTab("Live"),false);
 assert.equal(basicWatchTab("The Prophets"),false);
 assert.equal(isBasicWatchCategory({Movies:true,Live:false}),true);
 assert.equal(isBasicWatchCategory({"TV Shows":true}),true);
 assert.equal(isBasicWatchCategory({Kids:true}),true);
 assert.equal(isBasicWatchCategory({Documentaries:true}),false);
 assert.match(player,/allowedPreviewTabs\|\|/);
 assert.match(player,/accessBasic&&!isBasicWatchCategory\(classify\(v\)\)/);
 assert.match(player,/basicPlatformFeed=accessBasic\?platformFeed\.filter/);
});
test("only visible confirmed playback counts and a 30-minute basic break repeats after free continuation",()=>{
 assert.equal(watchSecondsAfterTick(100,1200,true),102);
 assert.equal(watchSecondsAfterTick(100,0,true),100);
 assert.equal(watchSecondsAfterTick(100,6500,true),102);
 assert.equal(watchSecondsAfterTick(100,1000,false),100);
 assert.equal(shouldPauseForWatchBreak(1799,"basic"),false);
 assert.equal(shouldPauseForWatchBreak(1800,"basic"),true);
 assert.equal(shouldPauseForWatchBreak(1900,"unlocked"),false);
 assert.match(player,/if\(!accessBasic\|\|!selected\|\|!playing\|\|!playbackConfirmed\|\|accessBreakOpen\)return/);
 assert.match(player,/if\(document\.hidden\)return/);
 assert.match(player,/setAccessBreakOpen\(true\)/);
 assert.match(player,/sessionStorage\.removeItem\("1muslim:dw-access-demo-watched"\)/);
 assert.match(player,/event\.source!==player\.current\?\.contentWindow/);
});
test("three not-now options lead to voluntary, clearly visible free entry",()=>{
 assert.match(gate,/step===0\?"Not right now"/);
 assert.match(gate,/step===1\?"Still not right now"/);
 assert.match(gate,/step===2\?"Continue without paying"/);
 assert.match(gate,/Enter for free instead/);
 assert.match(gate,/setFreeEntry\(true\)/);
 assert.match(gate,/reason,setReason/);
 assert.match(gate,/maxLength=\{360\}/);
 assert.match(gate,/Optional/);
 assert.match(gate,/browser's speech service/);
 assert.match(gate,/does not store the explanation or audio/);
 assert.doesNotMatch(gate,/fetch\(|localStorage|sessionStorage|voiceprint|sha[h]?ada/i);
 assert.doesNotMatch(gate,/api\/stripe\/checkout|3\.99/);
 assert.match(gate,/Current live Stripe billing has not yet been updated/);
});
test("100 presentation bonus and milestone nudges are visible only on mention in separate demo",()=>{
 assert.equal(HUDHUD_FREE_PRESENTATIONS,100);
 assert.equal(hudHudAllowanceNotice(0,0),"welcome");
 assert.equal(hudHudAllowanceNotice(85,84),"fifteen");
 assert.equal(hudHudAllowanceNotice(95,94),"five");
 assert.equal(hudHudAllowanceNotice(99,98),"last");
 assert.equal(hudHudAllowanceNotice(100,99),"exhausted");
 assert.equal(hudHudAllowanceNotice(76,75),null);
 assert.equal(hudHudAllowanceNotice(85,85),null);
 assert.match(allowance,/50 free presentations \+ 50 bonus presentations/);
 assert.match(allowance,/show&&notice\?</);
 assert.match(allowance,/setTimeout\(\(\)=>setShow\(false\),6500\)/);
 assert.match(allowance,/Draft preview/);
 assert.doesNotMatch(allowance,/api\/stripe\/checkout|createClient\(|localStorage\./);
});
