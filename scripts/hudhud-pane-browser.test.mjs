import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {execFileSync} from "node:child_process";
import {stripTypeScriptTypes} from "node:module";

const chrome=[process.env.HUDHUD_CHROME,"/usr/bin/google-chrome","/usr/bin/google-chrome-stable"].find(path=>path&&existsSync(path));
const read=p=>readFileSync(new URL("../app/"+p,import.meta.url),"utf8");
test("Home camera in Chrome • portrait and landscape, taps, pinch, voice and reduced motion",
 {skip:!chrome?"Chrome unavailable on this host":false},()=>{
 const dir=mkdtempSync(join(tmpdir(),"hudhud-panes-"));
 try{
  const js=["lib/hudhud-pane-command.ts","search/hudhud-page-motion.ts","search/hudhud-pane-camera.ts"].map(path=>
   stripTypeScriptTypes(read(path)).replace(/^import .*$/gm,"").replaceAll("export ","")).join("\n");
  const css=read("components/hudhud-voice-ribbon.css")+read("search/hudhud-messenger-home.css")+read("components/hudhud-nanotech-orb.css")+"\n"+["search-hudhud-cards","search-fixed-home-media","hudhud-transparent-command-captions","search-hudhud-stable-presentation","search-hudhud-quran-layout","search-hudhud-speech-shelf","hudhud-dual-home"].map(file=>read("search/"+file+".css")).join("\n");
  const file=join(dir,"test.html");
  writeFileSync(file,`<!doctype html><meta charset="utf-8"><style>${css}</style>
   <main class="smhPage smhEditorialFit"><div class="hhPanes" data-prices="opening">
   <div class="shcStableRoot" data-docked-command="true" data-card-drag-enabled="false"><section class="shcStack"><div class="shcPhotoEntrance"><div class="shcPhotoFloat"></div></div></section></div>
   <nav class="shcTierChooser"><button class="shcTierButton">A</button><button class="shcTierButton">B</button><button class="shcTierButton">C</button></nav>
   <section class="shcRestoredCommandDock"><div class="shcVoiceEntrance"><div class="shcVoiceFloat">Words</div></div></section>
   </div></main><script>${js}
   try{
    const root=document.querySelector(".hhPanes"),first=root.firstElementChild,second=root.lastElementChild;
    let tapped;
    const camera=mountPaneCamera(root,p=>tapped=p);
    function check(ok,msg){if(!ok)throw Error(msg)}
    const wide=innerWidth>innerHeight;
    const size=wide?"offsetWidth":"offsetHeight",pos=wide?"offsetLeft":"offsetTop";
    const outer=root.offsetHeight;
    const reduced=matchMedia("(prefers-reduced-motion:reduce)").matches;
    if(!reduced)check([...root.querySelectorAll("button")].map(b=>getComputedStyle(b).animationDelay).join()==="1s,2.5s,2s","price order");
    check(getComputedStyle(root).transitionDuration.startsWith(reduced?"0s":"0.7s"),"motion");
    root.style.transition="none";root.dataset.prices="hidden";root.querySelector("nav").remove();
    check(root.offsetHeight===outer&&Math.abs(second[pos]-first[pos]-first[size]-6)<=1,"geometry");
    const tap=el=>el.dispatchEvent(new MouseEvent("click",{detail:1,bubbles:true,cancelable:true}));
    const initialFirst=first[size],initialSecond=second[size];
    const half=(actual,initial)=>Math.abs(actual-initial/2)<=3;
    tap(first);check(tapped==="top","single tap");tap(first);
    check(root.dataset.expandedPane==="top"&&half(second[size],initialSecond),"expand halves other pane");
    tap(second);tap(second);check(!root.dataset.userSplit,"double tap restores normal");
    tap(second);tap(second);check(root.dataset.expandedPane==="bottom"&&half(first[size],initialFirst),"reverse halves other pane");
    let shelfMode;
    root.addEventListener("hudhud:shelf",e=>shelfMode=e.detail);
    camera.chatToggle();check(root.dataset.chatFull==="true"&&shelfMode==="full","explicit full chat control");
    check(second[size]>initialSecond,"expanded chat geometry");
    camera.chatToggle();check(!root.dataset.chatFull&&root.dataset.focusPane==="bottom"&&shelfMode==="half","exit full chat");
    tap(first);tap(first);check(!root.dataset.focusPane,"restore both panes");
    // Exercise the new mounted chat geometry, not just the legacy fixture.
    second.insertAdjacentHTML("beforeend",'<section class="shcSpeechShelf" data-mode="full"><div class="shcChatViewControls"><button>↓</button><button>×</button></div></section>');
    camera.expandMedia("bottom");camera.chatToggle();
    check(root.dataset.chatFull==="true"&&shelfMode==="full","expanded conversation opens");
    check(first[size]>0&&second[size]>0&&getComputedStyle(first).visibility==="visible","upper visual remains visible");
    check(Math.abs(second[pos]-first[pos]-first[size]-6)<=1,"expanded chat preserves visual gutter");
    root.dispatchEvent(new CustomEvent("hudhud:restore-chat-split",{detail:"full"}));
    check(!root.dataset.chatFull&&!root.dataset.focusPane&&!root.dataset.userSplit&&shelfMode==="full","arrow restores equal split without hiding conversation");
    camera.expandMedia("bottom");camera.chatToggle();
    root.dispatchEvent(new CustomEvent("hudhud:restore-chat-split",{detail:"half"}));
    check(!root.dataset.chatFull&&!root.dataset.focusPane&&!root.dataset.userSplit&&shelfMode==="half","close leaves readable conversation in normal split");
    const shelf=second.querySelector(".shcSpeechShelf");
    shelfMode=undefined;
    root.dispatchEvent(new Event("hudhud:toggle-conversation-pane"));
    check(root.dataset.expandedPane==="bottom"&&!root.dataset.chatFull&&shelfMode===undefined&&half(first[size],initialFirst),"speech arrow expands without opening history");
    root.dispatchEvent(new Event("hudhud:toggle-conversation-pane"));
    check(!root.dataset.userSplit&&shelfMode===undefined&&Math.abs(first[size]-initialFirst)<=2,"second arrow restores split without affecting history");
    root.dispatchEvent(new CustomEvent("hudhud:restore-chat-split",{detail:"hidden"}));
    check(!root.dataset.userSplit&&shelfMode==="hidden","close returns to presentation");
    shelf.innerHTML='<div class="shcSpeechShelfGrip"><span class="shcSpeechShelfGripLine"></span></div><div class="shcSpeechHistory" hidden inert>Earlier message</div><div class="shcMessengerComposer" hidden inert>Unsent message</div>';
    second.dataset.messengerDock="true";shelf.dataset.mode="hidden";
    for(const child of shelf.querySelectorAll(".shcSpeechHistory,.shcMessengerComposer"))check(child.hidden&&child.inert&&getComputedStyle(child).display==="none","closed history/draft cannot show or receive focus");
    check(getComputedStyle(shelf.querySelector(".shcSpeechShelfGrip")).display!=="none","closed grip remains reachable");
    const grip=shelf.querySelector(".shcSpeechShelfGrip");
    check(grip.getBoundingClientRect().height>=44&&shelf.getBoundingClientRect().height>=44,"closed grip has full reachable touch height");
    shelf.dataset.explanationGrip="true";
    camera.setExplanationExpanded(true);
    check(root.dataset.expandedPane==="bottom"&&half(first[size],initialFirst)&&shelf.dataset.mode==="hidden","explanation expands without opening chat");
    camera.setExplanationExpanded(false);
    check(!root.dataset.userSplit&&Math.abs(first[size]-initialFirst)<=2&&shelf.dataset.mode==="hidden","explanation restores without losing draft");

    delete second.dataset.messengerDock;shelf.remove();
    function pinch(type,d,el=first){
     const e=new Event(type,{bubbles:true,cancelable:true});Object.defineProperty(e,"touches",{value:d?[{target:el,clientX:20,clientY:50},{target:el,clientX:20+d,clientY:50}]:[]});el.dispatchEvent(e);
    }
    pinch("touchstart",50);pinch("touchmove",100);pinch("touchend",0);
    check(root.dataset.userSplit==="custom"&&root.style.getPropertyValue("--hh-user-split")==="80%"&&first[size]>initialFirst,"pinch grows media");
    check(Math.abs(second[pos]-first[pos]-first[size]-6)<=1,"constant gutter");
    camera.command("Show both screens.","");
    pinch("touchstart",50,second);pinch("touchmove",100,second);pinch("touchend",0,second);
    check(root.style.getPropertyValue("--hh-user-split")==="20%"&&second[size]>initialSecond,"pinch grows explanation");
    camera.command("Go back to normal.","");check(first.dataset.magnified==="false","reset");
    first.querySelector(".shcPhotoFloat").innerHTML='<div class="shcQuranLanding"></div>';
    check(camera.command("Expand the Qur’an.","")&&half(second[size],initialSecond)&&first.dataset.magnified==="true","reader");
    camera.command("Show both screens.","");check(root.firstElementChild===first&&root.lastElementChild===second,"identity");
    const flight=document.createElement("div");
    flight.className="hhFlight";
    flight.innerHTML='<div class="shcNanoIdleLayer" data-has-reply="true" data-orb-only="false"><div class="hnOrbStage"><div class="hnOrbField"><canvas class="hnOrbCanvas"></canvas><canvas class="hnOrbWebGL"></canvas></div></div></div>';
    root.append(flight);
    for(const [w,h] of [[420,670],[320,800],[844,300],[420,670]]){
     flight.style.cssText="width:"+w+"px;height:"+h+"px";
     const field=flight.querySelector(".hnOrbField");
     check(field.clientWidth===w&&field.clientHeight===h,"full acoustic field");
     for(const canvas of flight.querySelectorAll("canvas")){
      if(getComputedStyle(canvas).display==="none")continue;
      const side=Math.min(w,h);
      check(canvas.clientWidth===side&&canvas.clientHeight===side,"square "+canvas.className);
      check(Math.abs(canvas.offsetLeft*2+side-w)<=1&&Math.abs(canvas.offsetTop*2+side-h)<=1,"centered "+canvas.className);
     }
    }
    flight.removeAttribute("style");
    second.dataset.messengerDock="true";
    second.innerHTML='<div class="shcIntentCanvas"></div><section class="shcSpeechShelf" data-mode="hidden"></section><button class="shcCommandResizeHandle">↓</button>';
    root.insertAdjacentHTML("beforeend",'<div class="hvrRoot" data-active="true"></div><div class="hhCaptionSky"></div><div class="hhTransport"></div>');
    const ribbon=root.querySelector(".hvrRoot");
    const arrow=second.querySelector("button");
    const layer=el=>Number(getComputedStyle(el).zIndex);
    check(layer(first)<layer(flight)&&layer(second)<layer(ribbon)&&layer(ribbon)<layer(flight),"dictation layers");
    check(layer(flight)<layer(root.querySelector(".hhTransport")),"controls");
    check([ribbon,flight].every(el=>getComputedStyle(el).pointerEvents==="none"),"pass through");
    const bounds=ribbon.getBoundingClientRect();
    check(bounds.height>0&&bounds.bottom<arrow.getBoundingClientRect().top,"arrow clearance");
    const captions=root.querySelector(".hhCaptionSky");
    check(captions.getBoundingClientRect().bottom-parseFloat(getComputedStyle(captions).paddingBottom)<=bounds.top+1,"caption clearance");
    camera.dispose();document.body.textContent=wide?"PASS_LANDSCAPE":"PASS_PORTRAIT";
   }catch(e){document.body.textContent=String(e)}
   </script>`);
  for(const [width,height,expected] of [[390,844,"PASS_PORTRAIT"],[844,390,"PASS_LANDSCAPE"]]){
   // Each orientation gets an independent Chrome process/profile: reusing a
   // profile can hand the second invocation to a still-shutting-down browser.
   // CI can also exhaust /dev/shm when concurrent suites launch Chromium.
   // Keep a bounded timeout and every existing layout/interaction assertion.
   const profile=join(dir,"profile-"+width+"x"+height);
   let output;
   try{
    output=execFileSync(chrome,["--headless","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--no-first-run","--no-default-browser-check",
     "--user-data-dir="+profile,"--window-size="+width+","+height,...(width>height?["--force-prefers-reduced-motion"]:[]),
     "--dump-dom",pathToFileURL(file).href],{encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:60000,killSignal:"SIGKILL"});
   }catch(error){
    const stderr=String(error.stderr||"").slice(-4000);
    throw new Error("Chrome "+width+"x"+height+" failed ("+(error.code||error.status||"unknown")+"): "+stderr,{cause:error});
   }
   assert.equal(output.match(/<body>(.*?)<\/body>/s)?.[1]?.trim().slice(0,200),expected);
  }
 }finally{rmSync(dir,{recursive:true,force:true})}
});
