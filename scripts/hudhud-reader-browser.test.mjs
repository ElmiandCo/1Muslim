import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {existsSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join,dirname} from "node:path";
import {pathToFileURL} from "node:url";

const chrome=[process.env.HUDHUD_CHROME,"/usr/bin/google-chrome","/usr/bin/google-chrome-stable"].find(p=>p&&existsSync(p));
const require=createRequire(import.meta.url);
const read=p=>readFileSync(new URL("../app/"+p,import.meta.url),"utf8");

// Exercise the actual React reader, hook, layout and transport with a synthetic
// chapter and a controllable speech device. No account, network or real voice.
test("continuous Home reader in Chrome – guest and member, scroll, resume, rotate, close",
 {skip:!chrome?"Chrome unavailable on this host":false},()=>{
 const ts=require("typescript");
 const modules={};
 for(const [id,pkg] of [["react","react"],["react/jsx-runtime","react"],["react-dom","react-dom"],["react-dom/client","react-dom"],["scheduler","scheduler"]]){
  const path=join(dirname(require.resolve(pkg+"/package.json")),"cjs",id.replace("/","-")+".production.js");
  modules[id]=readFileSync(path,"utf8");
 }
 modules["next/link"]='module.exports="a";';
 for(const file of ["lib/quran-verse-navigation.ts","lib/hudhud-quran-chapter.ts","lib/hudhud-home-quran-reader.ts",
  "lib/hudhud-reader-transport.ts","lib/use-hudhud-orb-presentation.ts","search/useHudHudQuranRecitation.ts","search/useHomeQuranSession.ts",
  "lib/hudhud-verse-explanation.ts","search/HudHudQuranPlayerControls.tsx","search/HudHudContinuousQuranReader.tsx","components/HudHudVerseCard.tsx"]){
  modules[file.split("/").at(-1).split(".")[0]]=ts.transpileModule(read(file),{
   fileName:file,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}
  }).outputText;
 }
 const dir=mkdtempSync(join(tmpdir(),"chapter-browser-"));
 try{
  const file=join(dir,"reader.html");
  const moduleMap=JSON.stringify(modules).replaceAll("<","\\u003c");
  writeFileSync(file,`<!doctype html><meta charset="utf-8"><style>
  ${read("search/search-hudhud-quran-reader.css")}
  #root{height:310px;width:350px;position:relative}
  </style><body><div id="root"></div><script>
  const process={env:{NODE_ENV:"production"}},modules=${moduleMap},cache={};
  function require(name){
   if(name.endsWith(".css"))return {};
   const id=name[0]==="."?name.split("/").pop().split(".")[0]:name;
   if(!modules[id])throw Error("unknown import "+id);
   if(cache[id])return cache[id].exports;
   const m=cache[id]={exports:{}};
   new Function("module","exports","require","process",modules[id])(m,m.exports,require,process);
   return m.exports;
  }
  function check(ok,why){if(!ok)throw Error(why)}
  const wait=async f=>{for(let i=0;i<120;++i){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error("timeout "+f)};
  (async()=>{
   const R=require("react"),h=R.createElement,root=document.getElementById("root");
   const reactRoot=require("react-dom/client").createRoot(root);
   const Reader=require("HudHudContinuousQuranReader").default;
   const session=require("useHomeQuranSession").useHomeQuranSession;
   const translation=require("hudhud-quran-chapter").HUDHUD_CHAPTER_ATTRIBUTION;
   let pending=[],api,orb,closed=0,chapterRequests=0,storyCalls=0,mic=false;
   const useOrb=require("use-hudhud-orb-presentation").useHomeOrbTransport;
   const voice={prime(){},play(text,start,events){
    start();events.onBoundary?.(0);
    return new Promise(resolve=>{pending.push({text,events,resolve});events.signal.addEventListener("abort",()=>resolve(false),{once:true})});
   }};
   let asks=0;
   window.fetch=async (url,options)=>{
    if(url==="/api/discover/ask"){
     asks++;
     const body=JSON.parse(options.body);
     check(body.history[0]?.content==="Example row 1.","Explain used the playing row instead of the visible row");
     return {ok:true,json:async()=>({reply:"Example row 1. Here is a practical example.",presentation:{kind:"text"}})};
    }
    if(url.startsWith("/api/quran-audio?"))return {ok:false};
    check(url==="/api/hudhud/quran-chapter?chapter=114&translation=en.itani","edition");
    chapterRequests++;
    return {ok:true,json:async()=>({chapter:114,translation,verses:Array.from({length:6},(_,i)=>({
     key:"114:"+(i+1),arabic:"synthetic ".repeat(4),english:"Example row "+(i+1)+".",source:"AlQuran Cloud",translation:translation.translator
    }))})};
   };
   function Home({id}){
    api=session("114:4",id,()=>voice,true,false,()=>{});
    orb=useOrb("old storyboard",true,false,()=>storyCalls++,()=>{mic=true},()=>{mic=false},id,api);
    return h(Reader,{narration:api.frame.narration,sourceBoundary:api.frame.sourceBoundary,onChapter:api.receive,
     canPlay:api.ready,muted:false,error:api.frame.error,onPlay:api.play,onPause:api.pause,onBrowse:api.browse,
     onOpenLibrary:api.pause,onClose:()=>{api.stop();closed++},onAcceptOverview:()=>{}});
   }
   for(const id of ["guest","member"]){
    pending=[];api=null;
    root.style.width="350px";root.style.height="310px";
    reactRoot.render(h(Home,{id,key:id}));
    await wait(()=>api?.ready&&root.querySelectorAll("article").length===6);
    const view=root.querySelector('[role="region"]');
    check(api.key==="114:4"&&view.scrollTop>0&&!pending.length,"wrong initial position or unsolicited speech");
    const select=label=>root.querySelector('[aria-label="'+label+'"]');
    select("Play English narration").click();
    await wait(()=>api.playing&&root.querySelector("mark"));
    check(pending.length===1,"duplicate play");
    root.style.width="565px";root.style.height="220px";
    await new Promise(r=>setTimeout(r,80));
    check(api.key==="114:4"&&api.playing&&!pending[0].events.signal.aborted,"resize stopped audio");
    view.dispatchEvent(new WheelEvent("wheel",{deltaY:-100,bubbles:true}));
    view.scrollTop=0;view.dispatchEvent(new Event("scroll",{bubbles:true}));
    await wait(()=>api.key==="114:1"&&api.playing);
    check(!pending[0].events.signal.aborted&&!root.querySelector("mark")&&api.frame.narration.bookmarkKey==="114:4","scroll interrupted or moved speech");
    select("Pause English narration").click();
    await wait(()=>pending[0].events.signal.aborted&&!api.playing);
    select("Resume English narration").click();
    await wait(()=>pending.length===2&&api.key==="114:4");
    check(pending[1].text.startsWith("Returning to surah")&&!root.querySelector("mark"),"recap");
    pending[1].resolve(true);
    await wait(()=>pending.length===3&&root.querySelector("mark"));
    check(pending[2].text==="Example row 4.","wrong bookmark");
    orb.tap();await wait(()=>orb.mode==="docked");
    orb.tap();await wait(()=>orb.mode==="listening"&&mic&&!api.playing);
    check(pending[2].events.signal.aborted&&api.key==="114:4"&&!storyCalls,"orb stopped wrong transport");
    orb.tap();await wait(()=>orb.mode==="docked"&&pending.length===4);
    check(!mic&&pending[3].text.startsWith("Returning to surah")&&!storyCalls,"restore replayed storyboard");
    pending[3].resolve(true);await wait(()=>pending.length===5);
    check(pending[4].text==="Example row 4.","orb lost reader bookmark");
    let clip;
    window.Audio=class {constructor(){clip=this;this.paused=true}async play(){this.paused=false}pause(){this.paused=true}};
    api.toggleArabic();
    await wait(()=>pending[4].events.signal.aborted&&api.arabic.playing);
    view.scrollTop=0;view.dispatchEvent(new Event("scroll",{bubbles:true}));
    await wait(()=>api.key==="114:1");
    check(!clip.paused&&api.arabic.playingKey==="114:4","scroll stopped or replaced Arabic");
    // A canceled play() may reject after a fresh attempt has started on
    // the very same native clip. It must never stop the fresh attempt.
    api.arabic.stop();
    const attempts=[];
    window.Audio=class {constructor(){clip=this;this.paused=true}
     play(){return new Promise((resolve,reject)=>attempts.push({resolve:()=>{this.paused=false;resolve()},reject}))}
     pause(){this.paused=true}
    };
    api.toggleArabic();
    api.toggleArabic();
    check(attempts.length===1&&clip.paused,"second tap did not cancel pending Arabic");
    api.toggleArabic();
    check(attempts.length===2,"fresh Arabic attempt not started");
    attempts[0].reject(new Error("canceled by pause"));
    await new Promise(r=>setTimeout(r,20));
    check(!api.arabic.error,"canceled attempt surfaced an audio error");
    attempts[1].resolve();
    await wait(()=>api.arabic.playing);
    check(!clip.paused&&api.arabic.playingKey==="114:1","old rejection canceled fresh Arabic");
    // A platform pause is not initiated by our toggle. Update the visible
    // transport state without treating a delayed pause event as a new stop.
    clip.paused=true;clip.onpause?.();
    await wait(()=>!api.arabic.playing);
    api.toggleArabic();
    check(attempts.length===3,"platform pause did not permit resume");
    attempts[2].resolve();
    await wait(()=>api.arabic.playing);
    clip.onpause?.();
    await new Promise(r=>setTimeout(r,20));
    check(api.arabic.playing&&!clip.paused,"queued pause changed active playback");
    clip.paused=true;clip.onpause?.();
    await wait(()=>!api.arabic.playing);
    clip.paused=false;clip.onplaying?.();
    await wait(()=>api.arabic.playing);
    void api.explain();void api.explain();
    await wait(()=>clip.paused&&pending.length===6);
    check(pending[5].text==="Certainly, I can explain this to you. Here is a practical example.","repeated the source or lost the opening");
    view.scrollTop=view.scrollHeight;view.dispatchEvent(new Event("scroll",{bubbles:true}));
    await wait(()=>api.key==="114:6");
    check(!pending[5].events.signal.aborted&&api.explanation.key==="114:1","scroll changed the explanation");
    orb.tap();await wait(()=>orb.mode==="listening"&&mic&&pending[5].events.signal.aborted&&!api.explanation);
    orb.tap();await wait(()=>orb.mode==="docked"&&!mic);
    check(pending.length===6&&!api.playing,"interruption resumed an unrelated English bookmark");
    view.scrollTop=0;view.dispatchEvent(new Event("scroll",{bubbles:true}));
    await wait(()=>api.key==="114:1");
    void api.explain();await wait(()=>pending.length===7);
    select("Close entire presentation").click();
    await wait(()=>pending[6].events.signal.aborted);
    check(storyCalls===0,"reader cancellation replayed the old story");
   }
   check(asks===4&&chapterRequests===2&&closed===2,"session leaks");
   const Featured=require("HudHudVerseCard").default;
   const supplied={key:"114:4",arabic:"Synthetic source",english:"Original scene wording.",translation:"Scene translator",source:"Fixture"};
   reactRoot.render(h(Featured,{verseKey:supplied.key,verseData:supplied,href:"#",featured:true}));
   await wait(()=>root.querySelectorAll(".hhStoryReader article").length===6);
   const rows=root.querySelectorAll("article");
   check(rows[3].querySelector('[lang="en"]').textContent===supplied.english&&
    rows[3].querySelector('[lang="ar"]').textContent===supplied.arabic&&
    rows[3].textContent.includes(supplied.translation)&&!rows[3].textContent.includes(translation.translator),"edition changed under narration");
   check(rows[4].textContent.includes("Example row 5.")&&rows[4].textContent.includes(translation.translator),"adjacent attribution lost");
   window.fetch=async()=>({ok:false});
   reactRoot.render(h(Featured,{verseKey:"114:2",verseData:{...supplied,key:"114:2",english:"Second source."},href:"#",featured:true}));
   await wait(()=>root.querySelector('[role="alert"]'));
   check(root.querySelector('[lang="en"]').textContent==="Second source."&&!root.textContent.includes(supplied.english),"offline scene or stale verse");
   reactRoot.unmount();
   document.body.textContent="READER_OK";
  })().catch(e=>document.body.textContent=String(e)+" "+e.stack);
  </script>`);
  const output=execFileSync(chrome,["--headless","--disable-gpu","--disable-background-networking","--no-first-run",
   "--user-data-dir="+dir+"/profile","--window-size=800,780","--virtual-time-budget=10000","--dump-dom",pathToFileURL(file).href],
   {encoding:"utf8",stdio:["ignore","pipe","pipe"],maxBuffer:4000000,timeout:45000});
  assert.equal(output.match(/<body>(.*?)<\/body>/s)?.[1]?.trim().slice(0,320),"READER_OK");
 }finally{rmSync(dir,{recursive:true,force:true})}
});
