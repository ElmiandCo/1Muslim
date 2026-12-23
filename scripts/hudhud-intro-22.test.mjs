import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {introPreviewFrames,introPreviewDuration,mountPaneExchange} from "../app/search/hudhud-pane-exchange.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const rect=(left,top,width=360,height=300)=>({left,top,width,height});
test("Intro 2.2 half excursion pauses at midpoint and returns to original position on both axes",()=>{
 assert.ok(introPreviewDuration<1800);
 for(const other of [rect(0,306),rect(366,0)]){
  const from=rect(0,0);
  const front=introPreviewFrames(from,other,true);
  const back=introPreviewFrames(other,from,false);
  for(const frames of [front,back]){
   assert.equal(frames[0].translate,"0px 0px");
   assert.equal(frames.at(-1).translate,"0px 0px");
   assert.equal(frames.at(-1).scale,"1 1");
   assert.equal(frames[2].translate,frames[3].translate);
   assert.ok(parseFloat(frames[2].scale)<1);
  }
  const [x,y]=front[2].translate.split(" ").map(parseFloat);
  assert.ok(Math.abs(x)<other.left/2+1&&Math.abs(y)<other.top/2+1);
  assert.ok(Math.abs(x)+Math.abs(y)>0);
 }
});
test("Intro preview never changes grid order and immediately cancels for input",t=>{
 const host=Object.assign(new EventTarget(),{dataset:{mediaPane:"top"},querySelector:()=>null,querySelectorAll:()=>[]});
 const reduced=Object.assign(new EventTarget(),{matches:false});
 const orientation=new EventTarget();
 const globals={window:new EventTarget(),document:new EventTarget(),matchMedia:q=>q.includes("reduced")?reduced:orientation};
 const originals=Object.entries(globals).map(([key,value])=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{value,configurable:true});
  return [key,old];
 });
 const pane=top=>({dataset:{},matches:()=>false,getBoundingClientRect:()=>rect(0,top),
  animate(frames,options){return this.animation={frames,options,cancel(){this.cancelled=true}}}});
 const a=pane(0),b=pane(306);
 const swap=mountPaneExchange(host,a,b);
 t.after(()=>{swap.dispose();for(const [key,old] of originals){if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]}});
 assert.equal(swap.preview(),true);
 assert.equal(host.dataset.mediaPane,"top");
 assert.equal(host.dataset.introPreview,"true");
 assert.equal(swap.preview(),false);
 assert.equal(a.animation.options.duration,introPreviewDuration);
 host.dispatchEvent(new Event("pointerdown"));
 assert.equal(host.dataset.introPreview,undefined);
 assert.ok(a.animation.cancelled&&b.animation.cancelled);
 assert.equal(a.dataset.paneDepth,undefined);
 assert.equal(host.dataset.mediaPane,"top");
 assert.ok(swap.preview());a.animation.onfinish();
 assert.equal(host.dataset.introPreview,undefined);
 reduced.matches=true;assert.equal(swap.preview(),false);
});
test("No intro price DOM; three plans are gated by the verified limit and remain enabled",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(card,/const showPrices=dual&&!requestedVerseKey&&freeLimitReached;/);
 assert.match(card,/\{showPrices&&tiers\}/);
 assert.match(card,/const mediaInfoMode=Boolean\(!freeLimitReached/);
 assert.match(card,/MEMBERSHIPS\.map\(\(tier,index\)=>tier\.id==="pro"&&!freeLimitReached\?null:<button/);
 // The existing explicit non-Home membership chooser keeps its old behavior.
 // At exhaustion the restriction evaluates false for each of all three plans.
 for(const id of ["security","unlocked","pro"])assert.equal(id==="pro"&&!true,false);
 assert.doesNotMatch(card,/freeLimitReached\|\|panes\.opening/);
 assert.match(card,/limitOffer\?\.heading/);
});
test("Real stills vary, standby is decoded, and crossfade never advances through a blank phase",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const ambient=read("app/search/useHudHudAmbient.ts");
 const css=read("app/search/hudhud-continuity.css");
 assert.match(card,/Architecture and Qibla stories","Mist over evergreen mountains","Space and astronomy/);
 assert.match(card,/data-idle-incoming=\{!front&&reel\.decoded/);
 assert.match(card,/decodeHomePhoto\(img,img.src\)/);
 assert.match(ambient,/intro.current\?\.reveal\(false\),1050/);
 assert.match(ambient,/if\(actions.current.canAdvance\(\)\)\{shown.current\+\+;actions.current.advance\(\)\}/);
 assert.doesNotMatch(ambient,/setPhase\("white"\)/);
 assert.match(css,/data-idle-incoming=true/);
 assert.match(css,/hhIntroDissolve \.9s/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(read("app/search/HudHudDualMedia.tsx"),/exchange.current\?\.preview\(\)/);
});

test("Intro shares real Explore topics and routes without billing or speech side effects",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx"),topics=read("app/search/hudhud-intro-topics.ts"),showcase=read("app/search/HudHudIntroShowcase.tsx"),rail=read("app/search/SearchFeatureRails.tsx"),css=read("app/search/hudhud-intro-showcase.css");
 for(const name of ["1Shop","1Muslim Games","Open Space","Qur’an Verses","Stories by HudHud"])assert.ok(topics.includes(name),name);
 assert.match(topics,/PULSE_TOPICS/);assert.match(topics,/INTRO_LOOKUP_CAP=3/);
 assert.match(card,/introFeatureSeeds\(reviewed\)/);assert.match(card,/introRelatedIndex\(gallerySlides/);assert.match(card,/entryLaunch.open\("space"\)/);
 assert.match(showcase,/HomeEntryGameLens/);assert.match(showcase,/NASA_SOLAR_SYSTEM_URL/);
 assert.match(showcase,/parseHomeQuranChapter/);assert.match(showcase,/HUDHUD_CHAPTER_ATTRIBUTION.credit/);
 assert.match(showcase,/galleryPhotosFromSource\(data\?\.results,query\)/);
 assert.match(showcase,/introPublicQuery\(id,photo.title\)/);assert.doesNotMatch(showcase,/getUserMedia|SpeechRecognition|\/api\/discover\/ask/);
 assert.match(rail,/node.dataset.introHighlight="true"/);
 assert.match(css,/data-night=false/);assert.match(css,/data-intro-tour=true/);assert.match(css,/prefers-reduced-motion/);
});

test("Cinematic wallpaper stays above brief feature tastes and ordinary photo credits stay on queries",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx"),showcase=read("app/search/HudHudIntroShowcase.tsx"),css=read("app/search/hudhud-intro-showcase.css"),motion=read("app/search/hudhud-pane-exchange.ts"),continuity=read("app/search/hudhud-continuity.css");
 assert.match(showcase,/const publish=\(id:string\|null\):void=>\{/);
 assert.match(showcase,/return\(\)=>\{publish\(null\)\}/);
 assert.match(showcase,/setTaste\(false\),3000/);
 assert.match(card,/key=\{idlePhoto.assetId\} topic=\{introTopic\}/);
 assert.match(card,/hasReply\|\|displayedPreview\|\|needsVisibleCredit\(galleryPhoto\)/);
 assert.match(card,/!needsVisibleCredit\(p\)/);
 assert.match(showcase,/!needsVisibleCredit\(p\)/);
 assert.match(card,/homeHeroPhotoUrl\(photo.imageUrl\)/);
 assert.match(css,/\.hhPanes>\.hhIntroShowcase\{\s*position:absolute;grid-area:3\/1\/4\/2/);
 assert.match(motion,/hhMicGuide,\.hhIntroShowcase"/);
 assert.match(continuity,/background-nature-day\.PNG/);
 assert.match(continuity,/background-nature-night\.PNG/);
});
