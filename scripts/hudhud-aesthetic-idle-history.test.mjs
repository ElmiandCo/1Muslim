import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 readHudHudIdleHistory,beginHudHudIdleSession,recordHudHudIdleArtwork,
 chooseHudHudIdleArtwork
} from "../app/lib/hudhud-idle-history.mjs";
import {HUDHUD_AESTHETIC_STILLS} from "../app/lib/hudhud-aesthetic-stills.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const artworks=[
 {assetId:"gif:mountain",idleType:"motion"},
 {assetId:"photo:forest",idleType:"still"},
 {assetId:"gif:elephant",idleType:"motion"},
 {assetId:"photo:ocean",idleType:"still"},
 {assetId:"gif:mosque",idleType:"motion"},
 {assetId:"photo:flower",idleType:"still"}
];

test("two past sessions PLUS current session never repeat a viewed GIF or photograph",()=>{
 let log=beginHudHudIdleSession([],"first");
 assert.equal(chooseHudHudIdleArtwork(artworks,log,"first",{current:-1,preferMotion:true}),0);
 log=recordHudHudIdleArtwork(log,"first","gif:mountain");
 log=recordHudHudIdleArtwork(log,"first","photo:forest");
 log=beginHudHudIdleSession(log,"second");
 assert.equal(chooseHudHudIdleArtwork(artworks,log,"second",{current:-1,preferMotion:true}),2);
 log=recordHudHudIdleArtwork(log,"second","gif:elephant");
 log=beginHudHudIdleSession(log,"third");
 assert.equal(chooseHudHudIdleArtwork(artworks,log,"third",{current:-1,preferMotion:true}),4);
 log=recordHudHudIdleArtwork(log,"third","gif:mosque");
 assert.equal(chooseHudHudIdleArtwork(artworks,log,"third",{current:4}),5);
 log=recordHudHudIdleArtwork(log,"third","photo:flower");
 log=recordHudHudIdleArtwork(log,"third","photo:ocean");
 assert.equal(chooseHudHudIdleArtwork(artworks,log,"third",{current:5}),-1);
 assert.equal(log.length,3);
 log=beginHudHudIdleSession(log,"fourth");
 assert.equal(log.length,3);
 assert.equal(log[0].id,"second");
 assert.equal(chooseHudHudIdleArtwork(artworks,log,"fourth",{current:-1,preferMotion:true}),0);
});

test("reload shares its existing visit history; repeated views are not double counted",()=>{
 const records=recordHudHudIdleArtwork([],"tab","still:river");
 const reloaded=beginHudHudIdleSession(JSON.stringify(records),"tab");
 assert.equal(reloaded.length,1);
 assert.deepEqual(reloaded[0].seen,["still:river"]);
 assert.deepEqual(recordHudHudIdleArtwork(reloaded,"tab","still:river"),reloaded);
});
test("invalid and hostile storage records fail closed without breaking the Home page",()=>{
 assert.deepEqual(readHudHudIdleHistory("invalid"),[]);
 assert.deepEqual(readHudHudIdleHistory({hello:1}),[]);
 assert.deepEqual(readHudHudIdleHistory('[{"id":9,"seen":"no"}]'),[]);
 assert.equal(chooseHudHudIdleArtwork([],[],"tab"),-1);
 const single=[{assetId:"one",idleType:"still"}];
 const seen=recordHudHudIdleArtwork([],"tab","one");
 assert.equal(chooseHudHudIdleArtwork(single,seen,"tab"),-1);
});
test("cinematic reel mixes motion and many independently verified scenic photos",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-idle-motion.css");
 assert.ok(HUDHUD_AESTHETIC_STILLS.length>=20);
 assert.equal(new Set(HUDHUD_AESTHETIC_STILLS.map(photo=>photo.imageUrl)).size,HUDHUD_AESTHETIC_STILLS.length);
 assert.ok(HUDHUD_AESTHETIC_STILLS.every(photo=>photo.imageUrl.startsWith("https://images.unsplash.com/")));
 assert.match(home,/HUDHUD_AESTHETIC_STILLS/);
 assert.match(home,/idleType:"still" as const/);
 assert.match(home,/idleType:"motion" as const/);
 assert.match(home,/chooseHudHudIdleArtwork\(gallerySlides,idleHistoryRef\.current,session/);
 assert.match(home,/recordHudHudIdleArtwork\(idleHistoryRef\.current,session/);
 assert.match(home,/HUDHUD_IDLE_TAB_KEY/);
 assert.match(home,/HUDHUD_IDLE_HISTORY_KEY/);
 assert.match(home,/idleDeckExhausted\.current=true/);
 assert.match(home,/Date\.now\(\)-shownAt<18000/);
 assert.match(css,/@keyframes hudHudIdleMotionDrift/);
});
test("visual author attribution stays on stage but bulky black badge does not",()=>{
 const gifCss=read("app/components/hudhud-instant-idle-gif.css");
 const motionCss=read("app/components/hudhud-motion-overlay.css");
 const gif=read("app/components/HudHudInstantIdleGif.tsx");
 assert.doesNotMatch(gifCss,/background:rgba\(0,0,0,\.69\)/);
 assert.doesNotMatch(motionCss,/background:rgba\(0,0,0,\.62\)/);
 assert.match(gif,/Powered by GIPHY/);
 assert.match(gif,/clip\.creator/);
});
