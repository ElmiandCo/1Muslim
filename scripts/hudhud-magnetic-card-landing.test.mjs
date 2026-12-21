import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudMagneticLanding,hudHudRequiredBelowSpace} from "../app/lib/hudhud-card-magnetic-landing.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const stage={left:0,top:0,width:400,height:360};
const textCard={left:10,top:110,width:270,height:160};
const mediaCard={left:40,top:0,width:320,height:260};
const nav={top:296,bottom:360};
const landing=(kind,desired,card,other,extra={})=>hudHudMagneticLanding({
 kind,desired,current:{x:0,y:0},stage,card,peer:other,row:nav,
 membershipButtons:true,...extra
});
test("Normal red-area drop remains where released, then settles straight in 500ms",()=>{
 const result=landing("text",{x:0,y:.03},textCard,mediaCard,{releaseY:125});
 assert.equal(result.detour,false);
 assert.equal(result.dock,"above");
 assert.ok(Math.abs(result.point.y-.03)<.0001);
 const css=read("app/search/search-hudhud-cards.css");
 assert.match(css,/transition:transform 500ms cubic-bezier/);
 assert.match(css,/transition:transform 700ms cubic-bezier/);
 assert.match(css,/rotate\(var\(--hld-drag-tilt,0deg\)\)/);
 assert.match(css,/data-card-landing="reroute"/);
});
test("Upper security-button overlap is still RED: do not snap the speech card away or move Explore",()=>{
 const result=landing("text",{x:0,y:.35},textCard,mediaCard,{releaseY:315});
 assert.equal(result.detour,false);
 assert.equal(result.dock,"above");
 assert.equal(result.point.y,.35);
 // The top 35% of the membership row counts as red, as highlighted.
 assert.ok(315>nav.top&&315<nav.top+(nav.bottom-nav.top)*.35);
});
test("BLUE release triggers lower snap only when it needs to clear the membership buttons",()=>{
 const nearBlue=landing("text",{x:0,y:.35},textCard,mediaCard,{releaseY:335});
 assert.equal(nearBlue.detour,true);
 assert.equal(nearBlue.dock,"below");
 assert.ok(textCard.top+nearBlue.point.y*stage.height>=nav.bottom+10-1);
 const deepBlue=landing("text",{x:0,y:.8},textCard,mediaCard,{releaseY:430});
 assert.equal(deepBlue.detour,false);
 assert.equal(deepBlue.dock,"below");
 assert.equal(deepBlue.point.y,.8);
});
test("Exactly the space needed: no giant fixed 76%-of-stage gap",()=>{
 assert.equal(hudHudRequiredBelowSpace(520,540),0);
 assert.equal(hudHudRequiredBelowSpace(545,540),17);
 assert.equal(hudHudRequiredBelowSpace(598,540),70);
 const hook=read("app/components/useHudHudCardPositions.ts");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(hook,/hudHudRequiredBelowSpace\(landedBottom,spacerTop\)/);
 assert.doesNotMatch(hook,/Math\.max\(190,Math\.round\(size\.height\*\.76\)\)/);
 assert.match(home,/className="shcBelowCardReserve" style=\{\{height:allowCardDrag\?drag\.belowSpace:0/);
 assert.match(home,/transitionDuration:allowCardDrag\?\(drag\.landing\.text==="reroute"\?"700ms":"500ms"\):"0ms"/);
});
test("Image snaps softly a few pixels above the RED guide below the three security buttons",()=>{
 const result=landing("media",{x:.20,y:.3},mediaCard,textCard);
 assert.equal(result.detour,true);
 const bottom=mediaCard.top+result.point.y*stage.height+mediaCard.height;
 assert.ok(bottom<=nav.bottom-9+1,"photo cannot cross lower red line");
 assert.ok(bottom>nav.top,"photo can gently flex further down without being yanked up");
 assert.ok(result.point.x<=.09);
});
test("Independent HudHud Companion has no phantom membership row",()=>{
 const result=landing("text",{x:0,y:.21},textCard,null,{membershipButtons:false,row:null});
 assert.equal(result.detour,false);
 assert.equal(result.dock,"above");
});
test("Shared companion hook retains drag logic while fixed Search Home ignores saved offsets",()=>{
 const hook=read("app/components/useHudHudCardPositions.ts");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/components/hudhud-layered-presentation.css");
 assert.match(hook,/hudHudMagneticLanding\(/);
 assert.match(hook,/releaseY\?:number/);
 assert.match(hook,/landingFor\(kind,raw,event\.clientY\)/);
 assert.match(hook,/onPointerDown:start,onPointerMove:move,onPointerUp:finish/);
 assert.match(hook,/localStorage\.setItem\(storage/);
 assert.match(hook,/textDock/);
 assert.match(hook,/setTilt\(old=>\(\{\.\.\.old,\[kind\]:0\}\)\)/);
 assert.match(home,/drag\.style\("media"\)/);
 assert.match(home,/drag\.style\("text"\)/);
 assert.match(home,/data-text-dock=\{allowCardDrag\?drag\.textDock:"above"\}/);
 assert.match(stage,/data-card-landing=\{drag\.landing\.media\|\|"none"\}/);
 assert.match(stage,/data-card-landing=\{drag\.landing\.text\|\|"none"\}/);
 assert.match(css,/transition:transform 500ms/);
 assert.match(css,/transition:transform 700ms/);
 assert.match(home,/className="shcVoiceEntrance"/);
 assert.match(home,/className="shcPhotoEntrance"/);
 assert.match(home,/shcTierChooser/);
});

test("Legacy magnetic layout is preserved only for opt-in surfaces, not fixed Search Home",()=>{
 const component=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-magnetic-home.css");
 assert.match(component,/data-magnetic-home=\{editorial&&allowCardDrag\?"true":"false"\}/);
 assert.match(component,/data-media-expanded=\{allowCardDrag&&!drag\.mediaCompact\?"true":"false"\}/);
 assert.match(css,/grid-template-rows:minmax\(190px,1fr\) minmax\(59px,auto\) 148px/);
 assert.match(css,/\.shcPhotoEntrance\{\s*grid-column:1;grid-row:1/);
 assert.match(css,/\.shcTierChooser\{\s*grid-column:1;grid-row:2/);
 assert.match(css,/\.shcVoiceEntrance\{\s*grid-column:1;grid-row:3/);
 assert.match(css,/z-index:35!important/);
 assert.match(css,/overflow-y:auto/);
});
test("magnetic Home starts with clean v2 offsets instead of loading legacy overlapping card placements",()=>{
 const component=read("app/search/SearchHudHudCardStack.tsx");
 const hook=read("app/components/useHudHudCardPositions.ts");
 assert.match(component,/useHudHudCardPositions\(dragStorageKey,allowCardDrag\)/);
 assert.match(hook,/magneticHome\?"magnetic-v2:":"v1:"/);
 assert.match(hook,/const renderedY=parseFloat\(photo\.style\.getPropertyValue\("--hld-drag-y"\)\)\|\|0/);
});
test("compact-only dragging, full-screen-width snap and tap-to-reset share one source of truth",()=>{
 const hook=read("app/components/useHudHudCardPositions.ts");
 const css=read("app/search/search-magnetic-home.css");
 assert.match(hook,/if\(!mediaCompact\|\|moved\)reset\(\)/);
 assert.match(hook,/if\(root\.dataset\.magneticHome==="true"&&!mediaCompact\)\{/);
 assert.match(hook,/photoTouch\.current=null/);
 assert.match(hook,/else toggleMedia\(\)/);
 assert.match(hook,/media:\{x:0,y:positionsRef\.current\.media\.y\}/);
 assert.match(css,/width:calc\(100vw - 16px\)!important/);
 assert.match(css,/left:calc\(50% - 50vw \+ 8px\)!important/);
 assert.match(css,/data-media-expanded="true"/);
});
test("whole talk box can drag without stealing narration scroll, links, or playback",()=>{
 const hook=read("app/components/useHudHudCardPositions.ts");
 const css=read("app/search/search-magnetic-home.css");
 assert.match(hook,/const textTouch=useRef/);
 assert.match(hook,/target\.closest\("button,a,input,textarea,select,iframe,video,\[contenteditable\]"\)/);
 assert.match(hook,/fromReader&&elapsed<260/);
 assert.match(hook,/if\(Math\.hypot\(dx,dy\)<12\)return/);
 assert.match(hook,/landingFor\("text",positionsRef\.current\.text,event\.clientY\)/);
 assert.match(hook,/root\.addEventListener\("pointerdown",begin,true\)/);
 assert.match(css,/touch-action:pan-y/);
 assert.match(css,/\.shcVoiceEntrance \.hldDragGrip\{\s*z-index:50!important/);
});
test("first-visit narration and gentle four-corner lesson run once with reduced-motion protection",()=>{
 const component=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-magnetic-home.css");
 assert.match(component,/1muslim:hudhud:magnet-tour:v1:/);
 assert.match(component,/MashaAllah!/);
 assert.match(component,/setMagnetTour\(true\)/);
 assert.match(component,/magnetReset\.current\(\)/);
 for(const part of ["shcMagneticPhotoTour","shcMagneticTalkTour","shcMagneticStageTour","shcMagneticGripFade"]){
  assert.ok(css.includes("@keyframes "+part),part);
 }
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/--shc-tier-shift/);
});

test("guest does not inherit the member magnetic tour, persistence or drag listeners",()=>{
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const hook=read("app/components/useHudHudCardPositions.ts");
 assert.match(guest,/forceCommandCenter allowCardDrag=\{false\}/);
 assert.match(stack,/if\(!editorial\|\|!allowCardDrag\|\|dragStorageKey/);
 assert.match(stack,/data-magnetic-home=\{editorial&&allowCardDrag\?"true":"false"\}/);
 assert.match(hook,/useHudHudCardPositions\(storageKey:string,enabled=true\)/);
 assert.match(hook,/if\(!enabled\)return; \/\/ Guests keep natural scrolling/);
 assert.match(hook,/if\(!enabled\)return \{\}; \/\/ No persisted position/);
});
