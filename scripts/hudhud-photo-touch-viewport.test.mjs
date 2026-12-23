import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hudHudClampCardToViewport,hudHudShouldDragPhoto} from "../app/lib/hudhud-card-viewport.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("saved photo off left/right edge is pulled fully inside phone without changing canvas size",()=>{
 const stage={left:0,top:200,width:360,height:380};
 const viewport={left:0,top:0,right:360,bottom:800};
 const leftPhoto={left:-110,top:285,width:280,height:260};
 const old={x:-.5,y:0};
 const next=hudHudClampCardToViewport(old,old,stage,leftPhoto,viewport,9);
 const correctedLeft=leftPhoto.left+(next.x-old.x)*stage.width;
 assert.ok(correctedLeft>=8.99,JSON.stringify({next,correctedLeft}));
 assert.ok(correctedLeft+leftPhoto.width<=viewport.right-9.0);
 const rightPhoto={left:250,top:285,width:280,height:260};
 const prev={x:.6,y:0};
 const bounded=hudHudClampCardToViewport(prev,prev,stage,rightPhoto,viewport,9);
 assert.ok(rightPhoto.left+(bounded.x-prev.x)*360+280<=351.001);
});
test("touch drag clamps both axes to viewable Safari visual viewport",()=>{
 const stage={left:0,top:100,width:400,height:370},card={left:54,top:175,width:280,height:270};
 const viewport={left:0,top:50,right:400,bottom:720};
 const base={x:0,y:0};
 const far=hudHudClampCardToViewport({x:2,y:2},base,stage,card,viewport,10);
 assert.equal(Math.round(card.left+far.x*stage.width+card.width),390);
 assert.equal(Math.round(card.top+far.y*stage.height+card.height),710);
 const up=hudHudClampCardToViewport({x:-2,y:-3},base,stage,card,viewport,10);
 assert.equal(Math.round(card.left+up.x*stage.width),10);
 assert.equal(Math.round(card.top+up.y*stage.height),60);
});
test("zoomed viewport cannot fully contain oversized photo: center, never NaN",()=>{
 const stage={left:0,top:0,width:360,height:500},card={left:10,top:40,width:600,height:390};
 const viewport={left:0,top:0,right:320,bottom:600};
 const out=hudHudClampCardToViewport({x:0,y:0},{x:0,y:0},stage,card,viewport);
 assert.ok(Number.isFinite(out.x));
 assert.ok(Number.isFinite(out.y));
 assert.equal(Math.round(card.left+out.x*360+(card.width/2)),160);
});
test("fast horizontal flick keeps gallery swipe, deliberate long press and vertical drags work",()=>{
 assert.equal(hudHudShouldDragPhoto(4,1,300),false);
 assert.equal(hudHudShouldDragPhoto(70,3,80),false);
 assert.equal(hudHudShouldDragPhoto(70,3,160),true);
 assert.equal(hudHudShouldDragPhoto(2,16,50),true);
 assert.equal(hudHudShouldDragPhoto(23,22,110),true);
});
test("interactive video, Qur'an and controls are not hijacked, existing drag grip remains",()=>{
 const hook=read("app/components/useHudHudCardPositions.ts");
 assert.match(hook,/root\.addEventListener\("pointerdown",begin,true\)/);
 assert.match(hook,/target\.closest\("a,button,input,textarea,select,iframe,video,\[contenteditable\],\.qcnRoot"\)/);
 assert.match(hook,/\["photo","topic","gallery","generated"\]/);
 assert.match(hook,/current\.node\.setPointerCapture/);
 assert.match(hook,/touchAction="none"/);
 assert.match(hook,/element!\.style\.pointerEvents="auto"/);
 assert.match(hook,/lastPhoto\.style\.pointerEvents=lastPointerEvents/);
 assert.match(hook,/hudHudClampCardToViewport/);
 assert.match(hook,/const width=current\.stage\.width/);
 assert.match(hook,/onPointerDown:start,onPointerMove:move,onPointerUp:finish/);
 assert.match(hook,/window\.visualViewport\?\.addEventListener\("resize",refresh\)/);
 assert.match(hook,/MutationObserver\(refresh\)/);
 assert.match(hook,/root\.removeEventListener\("pointerdown",begin,true\)/);
 assert.doesNotMatch(hook,/localStorage\.setItem\([^,]*audio|transcript/i);
});
