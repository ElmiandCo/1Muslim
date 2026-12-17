import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 HUDHUD_PHOTO_SAFE_ZONES,HUDHUD_PHOTO_BRAND_DELAY_MS,
 HUDHUD_PHOTO_BRAND_MORPH_MS,HUDHUD_PHOTO_BRAND_FADE_MS,
 hudHudChoosePhotoBrandZone,hudHudBrandDrawRect
} from "../app/lib/hudhud-photo-brand-space.ts";

const load=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const w=192,h=144;
const sample=(paint)=>{
 const data=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const value=paint(x,y),i=(y*w+x)*4;
  data[i]=value[0];data[i+1]=value[1];
  data[i+2]=value[2];data[i+3]=value[3]??255;
 }
 return data;
};
test("automatically chooses quiet photo space on the right; never stamps the central subject",()=>{
 const pink=sample((x,y)=>x<w*.52?[75+(x%29),45+(y%41),45]:[247,171,186]);
 const area=hudHudChoosePhotoBrandZone(pink,w,h);
 assert.ok(area);
 assert.ok(["top-right","bottom-right"].includes(area.zone));
 assert.equal(area.tone,"dark");
 assert.ok(area.confidence>.47);
 assert.ok(HUDHUD_PHOTO_SAFE_ZONES.every(zone=>zone.left>=.55&&zone.right<=.96));
});
test("reject busy text/face-like image edges rather than guessing an image is empty",()=>{
 const noisy=sample((x,y)=>{
  const n=((Math.floor(x/3)+Math.floor(y/2))%2)*245;
  return [n,n,n];
 });
 assert.equal(hudHudChoosePhotoBrandZone(noisy,w,h),null);
});
test("avoid photo-embedded black typography on a pale zone",()=>{
 const withText=sample((x,y)=>{
  if(x>w*.59&&x<w*.94){
   const t=((Math.floor(x/4)%3===0)||(Math.floor(y/4)%3===0))?15:250;
   return [t,t,t];
  }
  return [80,100,110];
 });
 assert.equal(hudHudChoosePhotoBrandZone(withText,w,h),null);
});
test("transparent image gutters are not blank picture space",()=>{
 const letterbox=sample((x,y)=>x>w*.55?[255,255,255,0]:[90,110,130,255]);
 assert.equal(hudHudChoosePhotoBrandZone(letterbox,w,h),null);
 assert.equal(hudHudBrandDrawRect(100,200,200,100,"contain")?.width,50);
 assert.equal(hudHudBrandDrawRect(100,200,200,100,"cover")?.height,400);
});
test("owner timings, privacy-safe first-party vision fallback and no external AI or user data",()=>{
 assert.equal(HUDHUD_PHOTO_BRAND_DELAY_MS,1000);
 assert.equal(HUDHUD_PHOTO_BRAND_MORPH_MS,1000);
 assert.equal(HUDHUD_PHOTO_BRAND_FADE_MS,1500);
 const component=load("app/components/HudHudPhotoBrandOverlay.tsx");
 assert.match(component,/img\.crossOrigin="anonymous"/);
 assert.match(component,/hudHudChoosePhotoBrandZone\(ctx\.getImageData/);
 assert.match(component,/catch\{void askSourceVision\(\);return\}/);
 assert.match(component,/if\(!enabled\|\|!src\|\|!\/\^https/);
 assert.match(component,/src&&enabled&&placement&&visible/);
 assert.match(component,/data-zone=\{placement.zone\}/);
 assert.match(component,/data-tone=\{placement.tone\}/);
 assert.match(component,/fetch\("\/api\/hudhud\/photo-brand-zone\?"/);
 assert.match(component,/img\.onerror=\(\)=>\{if\(live\)void askSourceVision\(\)\}/);
 assert.match(component,/abort\.abort\(\)/);
 assert.doesNotMatch(component,/\bfetch\(["\x27]https?:|\blocalStorage\.|\bsessionStorage\.|\bsendBeacon\(|\bnew XMLHttpRequest\(|\bspeechSynthesis\.|\bcreateObjectURL\(/);
 assert.match(component,/One\{"\\u00a0"\}/);
 assert.match(component,/>.com<\/span>/);
 assert.match(component,/>.Live<\/span>/);
});
test("both idle Home images and foreground narration are overlaid within the existing photo canvas",()=>{
 const stage=load("app/components/HudHudLayeredPresentation.tsx");
 const home=load("app/search/SearchHudHudCardStack.tsx");
 const css=load("app/components/hudhud-photo-brand-overlay.css");
 // Branding must follow the actually rendered, decoded frame, including a
 // retained same-scene frame when the incoming selector temporarily returns null.
 assert.match(stage,/\{shownPhotoSrc===renderPhoto\.src&&<HudHudPhotoBrandOverlay\s+key=\{"in-"\+renderPhoto\.src\}\s+src=\{renderPhoto\.src\}\s+fit="contain"\/>\}/);
 assert.match(stage,/\{lastPictureKey\.current===pictureKey&&previousPicture\?\.src&&previousPicture\.src!==renderPhoto\.src&&\s*<HudHudPhotoBrandOverlay\s+key=\{"out-"\+previousPicture\.src\}\s+src=\{previousPicture\.src\}\s+fit="contain"\s+outgoing\/>\}/);
 assert.match(stage,/<img className="hldPhotoCurrent" key=\{renderPhoto\.src\} data-ready=\{shownPhotoSrc===renderPhoto\.src\?"true":"false"\}\s+src=\{renderPhoto\.src\}/);
 assert.match(stage,/mediaKind==="photo"&&shownPhoto&&hasLoadedPicture\?\[creditedPhoto\|\|shownPhoto\]:\[\]/);
 assert.match(home,/galleryPage===0&&!resetFading&&<HudHudPhotoBrandOverlay/);
 assert.match(css,/pointer-events:none!important/);
 assert.match(css,/hpbBrandArrive 1100ms/);
 assert.match(css,/hpbBrandDepart 1500ms/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/data-zone="top-right"/);
 assert.match(css,/data-zone="bottom-right"/);
 assert.match(css,/shcImageCredit\{z-index:4\}/);
 assert.doesNotMatch(css,/position:fixed|height:100vh|min-height:100vh/);
});
