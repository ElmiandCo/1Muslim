import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {exchangeReturnDuration,exchangeReturnDelay,exchangeDuration,exchangeFrames,mountPaneIntro,mountPaneExchange} from "../app/search/hudhud-pane-exchange.ts";

const rect=(left,top,width=360,height=300)=>({left,top,width,height});
const first=rect(0,0),last=rect(0,306);

test("lift, slide underneath, and land take at least a second on either axis",()=>{
 assert.ok(exchangeDuration>=1000);
 assert.equal(exchangeReturnDuration,exchangeDuration+1000);assert.equal(exchangeReturnDelay,5000);
 for(const other of [last,rect(366,0)]){
  const front=exchangeFrames(first,other,true,false);
  const back=exchangeFrames(other,first,false,false);
  assert.ok(back[1].offset<front[1].offset&&back[2].offset<front[2].offset);
  assert.ok(parseFloat(back[1].scale)<parseFloat(front[1].scale));
  assert.ok(parseFloat(front[1].scale)<1);
  assert.equal(front[0].translate,other===last?"0px -306px":"-366px 0px");
  for(const frames of [front,back]){
   assert.equal(frames.at(-1).scale,"1 1");
   assert.equal(frames.at(-1).translate,"0px 0px");
   assert.equal(frames.at(-1).offset,1);
  }
 }
});

function environment(t){
 const host=Object.assign(new EventTarget(),{dataset:{mediaPane:"top"},querySelector:()=>null,querySelectorAll:()=>[]});
 const motion=Object.assign(new EventTarget(),{matches:false});
 const orientation=new EventTarget();
 const globals={window:new EventTarget(),document:new EventTarget(),matchMedia:q=>q.includes("reduced")?motion:orientation};
 for(const [key,value] of Object.entries(globals)){
  const original=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{value,configurable:true});
  t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key]});
 }
 const pane=side=>({
  dataset:{},matches:()=>false,
  getBoundingClientRect:()=>host.dataset.mediaPane===side?first:last,
  animate(frames,options){
   return this.animation={frames,options,cancel(){this.cancelled=true}};
  }
 });
 return {host,primary:pane("top"),secondary:pane("bottom"),motion,orientation};
}

test("only the opening reveal can trigger a demo, and user input preempts it",t=>{
 const {host}=environment(t);
 let calls=0;
 host.addEventListener("hudhud:intro-exchange",()=>calls++);
 const intro=mountPaneIntro(host);
 for(let i=0;i<30;i++)intro.reveal(false);
 assert.equal(calls,1);
 for(const action of ["pointerdown","keydown","1muslim:hudhud:user-sound-start","reduced","skip"]){
  const demo=mountPaneIntro(host);
  if(action==="skip")demo.dismiss();
  else (action==="pointerdown"?host:window).dispatchEvent(new Event(action));
  demo.reveal(action==="reduced");
  demo.reveal(false);
 }
 assert.equal(calls,1);
});

test("secondary drops begin at the actual finger position, lock reentry and cleanly interrupt",t=>{
 const {host,primary,secondary,motion,orientation}=environment(t);
 const swap=mountPaneExchange(host,primary,secondary);
 assert.equal(swap.move("top"),false);
 host.dataset.focusPane="bottom";
 const held={surface:secondary,rect:rect(22,55,324,270)};
 assert.equal(swap.move("bottom",held),true);
 assert.equal(primary.dataset.paneDepth,"back");
 assert.equal(secondary.dataset.paneDepth,"front");
 assert.equal(secondary.animation.frames[0].translate,"4px 40px");
 assert.equal(secondary.animation.frames[0].scale,"0.9 0.9");
 assert.equal(primary.animation.options.duration,exchangeDuration);
 assert.equal(secondary.animation.options.duration,exchangeDuration);
 assert.equal(host.dataset.focusPane,undefined);
 assert.equal(swap.move("top"),false);
 orientation.dispatchEvent(new Event("change"));
 assert.ok(primary.animation.cancelled&&secondary.animation.cancelled);
 assert.equal(host.dataset.exchanging,undefined);
 assert.equal(host.dataset.mediaPane,"bottom");
 assert.equal(swap.move("top",undefined,exchangeReturnDuration),true);
 assert.equal(primary.animation.options.duration,exchangeReturnDuration);
 primary.animation.onfinish();
 assert.equal(secondary.dataset.paneDepth,undefined);
 motion.matches=true;
 const previous=primary.animation;
 assert.ok(swap.move("bottom"));
 assert.equal(primary.animation,previous);
 assert.equal(host.dataset.exchanging,undefined);
 swap.dispose();
 assert.equal(host.dataset.mediaPane,"bottom");
});

const chrome=[process.env.HUDHUD_CHROME,"/usr/bin/google-chrome","/usr/bin/google-chrome-stable"].find(p=>p&&existsSync(p));
const read=file=>readFileSync(new URL("../app/search/"+file,import.meta.url),"utf8");
test("Chrome renders both moving grid cells and restores the controls in portrait and landscape",
 {skip:chrome?false:"Chrome unavailable on this host"},()=>{
 const dir=mkdtempSync(join(tmpdir(),"hudhud-exchange-"));
 try{
  const js=["hudhud-pane-exchange.ts","hudhud-media-gestures.ts"].map(path=>
   stripTypeScriptTypes(read(path)).replace(/^import .*$/gm,"").replaceAll("export ","")).join("\n");
  const css=["hudhud-dual-home","hudhud-dual-media","hudhud-continuity","hudhud-media-controls","hudhud-topic-impact"].map(name=>read(name+".css")).join("\n");
  const file=join(dir,"swap.html");
  writeFileSync(file,`<!doctype html><meta charset="utf-8"><style>${css}</style>
   <div class="hhPanes" data-media-pane="top" data-prices="hidden">
    <div class="shcStableRoot"><video muted></video><div class="hhTopicImpactStage" data-phase="shown"><img alt=""><span class="hhTopicImpactBird"><img alt=""></span><div class="hhTopicImpactCredit">Source</div></div></div><section class="shcRestoredCommandDock"></section>
    <div class="hhCaptionSky"></div><div class="hhMediaControls"></div><div class="hhFlight"></div>
   </div><script>${js}
   try{
    const root=document.querySelector(".hhPanes"),a=root.children[0],b=root.children[1],caption=root.children[2];
    const wide=matchMedia("(orientation:landscape)").matches,axis=wide?"left":"top";
    const video=a.firstElementChild;
    function check(value,message){if(!value)throw Error(message)}
    const swap=mountPaneExchange(root,a,b);
    const intro=mountPaneIntro(root);
    const pos=el=>el.getBoundingClientRect()[axis];
    const start=pos(a),end=pos(b);
    let count=0;
    root.addEventListener("hudhud:intro-exchange",()=>{count++;swap.move("bottom")});
    intro.reveal(false);intro.reveal(false);
    check(count===1&&end>start,"first reveal");
    const animations=[a,b,caption].map(el=>el.getAnimations().find(anim=>anim.effect.getTiming().duration===exchangeDuration));
    check(animations.every(Boolean)&&!root.lastElementChild.dataset.paneDepth,"coupled layers");
    function seek(p){for(const animation of animations){animation.pause();animation.currentTime=exchangeDuration*p}}
    seek(0);check(Math.abs(pos(a)-start)<1&&Math.abs(pos(b)-end)<1,"no first-frame jump");
    seek(.48);check(pos(a)>start&&pos(a)<end&&pos(b)>start&&pos(b)<end,"midpoint");
    check(+getComputedStyle(a).zIndex>+getComputedStyle(caption).zIndex,"lift ordering");
    check(getComputedStyle(root.children[3]).visibility==="hidden","hidden controls");
    seek(1);animations[0].onfinish();
    check(Math.abs(pos(a)-end)<1&&Math.abs(pos(b)-start)<1&&a.firstElementChild===video,"settle");
    check(!root.dataset.exchanging&&getComputedStyle(root.children[3]).visibility!=="hidden","restored controls");
    const gesture=mountMediaGestures({host:root,surface:b,onTap(){},onActivity(){},
     onTransfer:(next,held)=>swap.move(next==="bottom"?"top":"bottom",held)});
    const timer=window.setTimeout;
    window.setTimeout=(cb,ms)=>{if(ms===380){cb();return 0}return timer.call(window,cb,ms)};
    const touch=(type,el)=>{
     const box=el.getBoundingClientRect();
     const sample={target:b,clientX:box.left+box.width/2,clientY:box.top+box.height/2};
     const e=new Event(type,{bubbles:true,cancelable:true});
     Object.assign(e,{touches:type==="touchend"?[]:[sample],changedTouches:[sample]});
     b.dispatchEvent(e);
    };
    touch("touchstart",b);touch("touchmove",a);touch("touchend",a);
    window.setTimeout=timer;
    check(b.dataset.paneDepth==="front"&&a.dataset.paneDepth==="back"&&root.dataset.mediaPane==="top","lift secondary by touch");
    swap.dispose();gesture.dispose();intro.reveal(false);
    check(!root.querySelector("[data-pane-depth],[data-media-dragging]")&&count===1,"clean remount");
    const hero=a.querySelector(".hhTopicImpactStage>img"),credit=a.querySelector(".hhTopicImpactCredit"),bird=a.querySelector(".hhTopicImpactBird img");
    const mediaGesture=mountMediaGestures({host:root,surface:a,onTap(){},onActivity(){},onTransfer(){}});
    mediaGesture.rotate(90);
    a.dataset.mediaFraming="true";
    const rotated=new DOMMatrixReadOnly(getComputedStyle(hero).transform);
    check(Math.abs(rotated.a)<.01&&Math.abs(rotated.b)>.9,"topic photo rotates with media controls");
    a.style.setProperty("--hh-media-x","15px");a.style.setProperty("--hh-media-y","9px");
    a.style.setProperty("--hh-media-scale","1.5");
    const framed=new DOMMatrixReadOnly(getComputedStyle(hero).transform);
    check(Math.abs(framed.e-15)<.01&&Math.abs(framed.f-9)<.01&&Math.abs(framed.b-1.5)<.01,"topic photo pans and zooms");
    a.style.setProperty("--hh-zoom","2");a.style.setProperty("--hh-origin","25% 75%");
    check(parseFloat(getComputedStyle(hero).scale)===2,"topic photo inherits camera zoom");
    check(getComputedStyle(credit).transform==="none"&&getComputedStyle(bird).transform==="none"&&getComputedStyle(bird).scale==="none","decorations stay independently positioned");
    mediaGesture.dispose();a.style.removeProperty("--hh-zoom");a.style.removeProperty("--hh-origin");
    document.body.textContent=wide?"LANDSCAPE":"PORTRAIT";
   }catch(error){document.body.textContent=String(error)}
   </script>`);
  for(const [w,h,expected] of [[390,844,"PORTRAIT"],[1090,700,"LANDSCAPE"]]){
   const output=execFileSync(chrome,["--headless","--disable-gpu","--disable-background-networking","--no-first-run",
    "--user-data-dir="+dir+"/profile","--window-size="+w+","+h,"--dump-dom",pathToFileURL(file).href],
    {encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:25000});
   assert.equal(output.match(/<body>(.*?)<\/body>/s)?.[1]?.trim().slice(0,220),expected);
  }
 }finally{rmSync(dir,{recursive:true,force:true})}
});
