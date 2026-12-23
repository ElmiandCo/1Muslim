import test from "node:test";
import assert from "node:assert/strict";
import {paneCommand,cameraDraft} from "../app/lib/hudhud-pane-command.ts";
import {fusionIntent} from "../app/lib/hudhud-fusion.ts";
import {doorCenter,mountPaneCamera} from "../app/search/hudhud-pane-camera.ts";
test("both voice listeners recognize camera commands without yielding narration",()=>{
 for(const [words,action] of Object.entries({"Zoom in.":"in","Show me that closer.":"in","Zoom into the Kaaba door.":"door","Expand the Qur’an.":"verse","Go back to normal.":"reset","Show both screens.":"reset","HudHud, zoom out please":"out"})){
  assert.equal(paneCommand(words),action);assert.ok(fusionIntent(words));
  const parts=words.split(" ");
  for(let i=1;i<=parts.length;i++)assert.ok(cameraDraft(parts.slice(0,i).join(" ")),words+" "+i);
 }
 for(const query of ["What is Zoom?","Explain how to zoom in","Show me pictures of Makkah","Open the Quran"])assert.equal(paneCommand(query),null);
});
test("gold door localization ignores horizontal calligraphy and blank images",()=>{
 const pixels=new Uint8ClampedArray(100*100*4);
 assert.equal(doorCenter(pixels,100,100),null);
 for(let y=0;y<100;y++)for(let x=0;x<100;x++)if(y<8||(x>=68&&x<82&&y>=38&&y<62))pixels.set([211,164,47,255],(y*100+x)*4);
 assert.deepEqual(doorCenter(pixels,100,100),[.75,.5]);
});
test("independent camera, scene guards and reset leave external playback untouched",()=>{
 const el=()=>({style:{setProperty(k,v){this[k]=v}},dataset:{},addEventListener(){},removeEventListener(){}});
 const a=el(),b=el(),root=el();
 root.querySelector=s=>s===".shcStableRoot"?a:s===".shcRestoredCommandDock"?b:null;
 globalThis.window=el();globalThis.matchMedia=()=>({matches:false});
 globalThis.ResizeObserver=class {observe(){} disconnect(){}};
 try{
  const c=mountPaneCamera(root,()=>{});
  assert.equal(c.command("Expand the Quran",""),false);
  assert.equal(c.command("Zoom into the Kaaba door","forest"),false);
  c.command("Zoom in","");c.command("Expand the bottom screen","");c.command("Show me that closer","");
  assert.equal(a.style["--hh-zoom"],"1.55");assert.equal(b.style["--hh-zoom"],"1.55");
  c.command("Show both screens","");assert.equal(root.dataset.focusPane,undefined);
  assert.equal(a.style["--hh-zoom"],"1");assert.equal(b.style["--hh-zoom"],"1");c.dispose();
 }finally{delete globalThis.window;delete globalThis.matchMedia;delete globalThis.ResizeObserver}
});


import {HUDHUD_PAGE_RETURN_MS,hudHudPageTarget,hudHudPageProgress} from "../app/search/hudhud-page-motion.ts";
test("explicit page camera directions are local, bounded and distinct from research questions",()=>{
 for(const [input,action] of [["Go to the top","scroll-top"],["Scroll down","scroll-down"],["Zoom upwards","scroll-up"],["Scroll to the bottom of the page","scroll-bottom"]]){
  assert.equal(paneCommand(input),action);assert.equal(fusionIntent(input),"camera");
 }
 for(const input of ["What is scrolling?","How do I scroll down?","Go to the top restaurants in Paris"])assert.equal(paneCommand(input),null);
 assert.equal(HUDHUD_PAGE_RETURN_MS,2000);
 assert.equal(hudHudPageTarget("scroll-top",700,500,1600),0);
 assert.equal(hudHudPageTarget("scroll-bottom",700,500,1600),1600);
 assert.equal(hudHudPageTarget("scroll-down",1400,500,1600),1600);
 assert.equal(hudHudPageTarget("scroll-up",100,500,1600),0);
 assert.equal(hudHudPageTarget("scroll-down",400,400,1600),700);
 assert.equal(hudHudPageProgress(0),0);assert.equal(hudHudPageProgress(.5),.5);assert.equal(hudHudPageProgress(1),1);
});
