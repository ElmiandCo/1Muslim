import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudMagneticLanding} from "../app/lib/hudhud-card-magnetic-landing.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const stage={left:0,top:0,width:400,height:360};
const textCard={left:10,top:110,width:270,height:160};
const mediaCard={left:40,top:0,width:320,height:260};
const nav={top:296,bottom:360};
const landing=(kind,desired,card,other,extra={})=>hudHudMagneticLanding({
 kind,desired,current:{x:0,y:0},stage,card,peer:other,row:nav,
 membershipButtons:true,...extra
});
test("Normal drop stays near released position; premium glide takes exactly half a second",()=>{
 const result=landing("text",{x:0,y:.03},textCard,mediaCard);
 assert.equal(result.detour,false);
 assert.equal(result.dock,"above");
 assert.ok(Math.abs(result.point.y-.03)<.0001);
 const css=read("app/search/search-hudhud-cards.css");
 assert.match(css,/transition:transform 500ms cubic-bezier/);
 assert.match(css,/transition:transform 700ms cubic-bezier/);
 assert.match(css,/rotate\(var\(--hld-drag-tilt,0deg\)\)/);
 assert.match(css,/data-card-landing="reroute"/);
});
test("Speech card dropped over security tiers chooses above or below using midpoint",()=>{
 const upper=landing("text",{x:0,y:.22},textCard,mediaCard);
 assert.equal(upper.detour,true);
 assert.equal(upper.dock,"above");
 assert.ok(textCard.top+upper.point.y*stage.height+textCard.height<=stage.height-64-10+1);
 const lower=landing("text",{x:0,y:.8},textCard,mediaCard);
 assert.equal(lower.detour,true);
 assert.equal(lower.dock,"below");
 assert.ok(textCard.top+lower.point.y*stage.height>=stage.height+76+10-1);
 assert.ok(lower.point.y>upper.point.y);
});
test("Image card can move gently closer to the tier row but cannot cover its buttons",()=>{
 const result=landing("media",{x:.20,y:.3},mediaCard,textCard);
 assert.equal(result.detour,true);
 assert.ok(mediaCard.top+result.point.y*stage.height+mediaCard.height<=stage.height-64-10+1);
 assert.ok(result.point.x<=.09);
});
test("Companion drag has no phantom membership row",()=>{
 const result=landing("text",{x:0,y:.21},textCard,null,{membershipButtons:false,row:null});
 assert.equal(result.detour,false);
 assert.equal(result.dock,"above");
});
test("Both Home cards share persisted positions, release tilt and keep layout across search",()=>{
 const hook=read("app/components/useHudHudCardPositions.ts");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const stage=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/components/hudhud-layered-presentation.css");
 assert.match(hook,/hudHudMagneticLanding\(/);
 assert.match(hook,/onPointerDown:start,onPointerMove:move,onPointerUp:finish/);
 assert.match(hook,/localStorage\.setItem\(storage/);
 assert.match(hook,/textDock/);
 assert.match(hook,/setTilt\(old=>\(\{\.\.\.old,\[kind\]:0\}\)\)/);
 assert.match(home,/drag\.style\("media"\)/);
 assert.match(home,/drag\.style\("text"\)/);
 assert.match(home,/drag\.belowSpace>0/);
 assert.match(home,/data-text-dock=\{drag\.textDock\}/);
 assert.match(stage,/data-card-landing=\{drag\.landing\.media\|\|"none"\}/);
 assert.match(stage,/data-card-landing=\{drag\.landing\.text\|\|"none"\}/);
 assert.match(css,/transition:transform 500ms/);
 assert.match(css,/transition:transform 700ms/);
 // No unrequested changes to the existing pricing or image presentation.
 assert.match(home,/className="shcVoiceEntrance"/);
 assert.match(home,/className="shcPhotoEntrance"/);
 assert.match(home,/shcTierChooser/);
});
