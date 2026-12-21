import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("four real media providers, G-rated verified GIPHY, no client API keys",()=>{
 const server=read("lib/server/hudhud-public-motion.ts");
 const client=read("app/search/useHudHudPublicMotion.ts");
 for(const provider of ["api.pexels.com/v1/videos/search","pixabay.com/api/videos/",
  "commons.wikimedia.org/w/api.php","api.giphy.com/v1/gifs/search"])
  assert.ok(server.includes(provider),provider);
 for(const key of ["PEXELS_API_KEY","PIXABAY_API_KEY","GIPHY_API_KEY"])
  assert.ok(server.includes("process.env."+key),key);
 assert.match(server,/rating:"g"/);
 assert.match(server,/v\.user\?\.is_verified/);
 assert.match(server,/hudHudSourceMatchesSubject\(item.title,subject\)/);
 assert.match(server,/hudHudNamedBirdCaption\(subject\)/);
 assert.match(server,/exactBird&&!exactBird.test\(item.title\)/);
 assert.match(server,/moderateHudHudPublicImages\(imageInputs\)/);
 assert.match(server,/cachedHudHudPublicMotion/);
 assert.match(client,/useHudHudPublicMotion/);
 assert.doesNotMatch(client,/process\.env|api\.giphy|api\.pexels|pixabay\.com\/api/);
});

test("no private speech, unsafe content or unlicensed Commons sources enter motion",()=>{
 const server=read("lib/server/hudhud-public-motion.ts");
 const route=read("app/api/hudhud/public-motion/route.ts");
 const policy=read("app/lib/hudhud-motion-policy.ts");
 assert.match(policy,/my\|mine\|our\|ours\|private/);
 assert.match(policy,/no\\s\+\(\?:images\?/);
 assert.match(server,/hudHudPublicMotionQuery\(raw:string\)/);
 assert.match(server,/private\|confidential\|password\|passcode/);
 assert.match(server,/horror\|scary\|monster\|demon/);
 assert.match(server,/CC0\|CC BY/);
 assert.match(server,/LicenseShortName/);
 assert.match(server,/!Number\.isFinite\(meta\.size\)/);
 assert.match(server,/25_000_000/);
 assert.match(server,/video\/mp4/);
 assert.match(server,/GIPHY.+/);
 assert.match(route,/claimSearchQuota\(req,"images"\)/);
 assert.doesNotMatch(route,/process\.env|rawTranscription|user\.email|cookies\(/);
});

test("motion-first replacement never moves Home UI or starts a second slideshow",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const layered=read("app/components/HudHudLayeredPresentation.tsx");
 const stage=read("app/components/HudHudMotionOverlay.tsx");
 const css=read("app/components/hudhud-motion-overlay.css");
 assert.match(home,/className="shcPhotoFloat"/);
 assert.match(home,/<HudHudMotionOverlay subject=\{motionSubject\}/);
 assert.match(home,/hudHudMayPresentPublicMotion\(question\)/);
 assert.match(layered,/hudHudMayPresentPublicMotion\(question\)/);
 assert.match(home,/!presentationVisible&&galleryPage===0/);
 assert.match(home,/motionEnabled=\{motionAllowed&&presentationVisible\}/);
 assert.match(layered,/hudHudPublicBeatFocus\(scene\?\.narration\|\|""\)\?\.query/);
 assert.match(layered,/activeMotionSubject=syncedCue\?\.query/);
 assert.match(layered,/<HudHudMotionOverlay subject=\{activeMotionSubject\} enabled=\{motionActive\}/);
 assert.match(layered,/!pinnedPhoto&&!browsing&&!mediaExpanded/);
 assert.match(layered,/!showVideo&&!videoPlaying&&!videoMode/);
 assert.match(home,/className="shcTierChooser"/);
 assert.match(home,/className="shcRestoredCommandDock"/);
 assert.match(stage,/muted playsInline autoPlay preload/);
 assert.doesNotMatch(stage,/autoPlay loop/);
 assert.match(stage,/motion\.kind==="gif"\?duration/);
 assert.match(stage,/remaining-1/);
 assert.match(stage,/onPlaying=\{\(\)=>/);
 assert.match(stage,/onEnded=\{finish\}/);
 assert.match(stage,/onError=\{finish\}/);
 assert.match(stage,/prefers-reduced-motion: reduce/);
 assert.match(stage,/visibilitychange/);
 assert.match(css,/position:absolute;inset:0/);
 assert.match(css,/transition:opacity 1000ms/);
 assert.match(css,/data-provider="GIPHY"/);
 assert.doesNotMatch(css,/position:fixed|100vw|100dvh|z-index:9999/);
 assert.doesNotMatch(stage,/new Audio\(|SpeechRecognition|setInterval\(/);
});


test("settled public motion respects serious and sacred topics and explicit still preferences",()=>{
 const moduleUrl=new URL("../app/lib/hudhud-motion-policy.ts",import.meta.url).href;
 const fixtures=[["",true],["Tell me about lions",true],["Show a funny cat GIF",true],["How do rockets launch?",true],["Explain why the clouds are heavy",true],["Show me a GIF about the war",false],["What happened to the victims?",false],["A funny meme about grief",false],["Explain Quran 2:255",false],["Show a meme about the Prophet",false],["Explain Ramadan",false],["حديث",false],["Show my family",false],["my private account",false],["Don't show GIFs",false],["Don’t animate",false],["No memes",false],["still images only",false],["without GIFs",false],["text only",false]];
 const program="import assert from 'node:assert/strict'; import {hudHudMayPresentPublicMotion as allowed} from "+JSON.stringify(moduleUrl)+"; const fixtures="+JSON.stringify(fixtures)+"; for (const [input,expected] of fixtures) assert.equal(allowed(input),expected,input);";
 const run=spawnSync(process.execPath,["--experimental-strip-types","--input-type=module","-e",program],{encoding:"utf8"});
 assert.equal(run.status,0,run.stderr||run.error?.message);
});

test("public motion waits for actual preferences and bounds a missing first playable frame",()=>{
 const stage=read("app/components/HudHudMotionOverlay.tsx");
 assert.ok(stage.includes("const [quiet,setQuiet]=useState(true)"));
 assert.ok(stage.includes("useHudHudPublicMotion(subject,enabled&&!quiet,idleMode)"));
 assert.ok(stage.includes('connection?.addEventListener?.("change",update)'));
 assert.ok(stage.includes("startupTimer.current=window.setTimeout(finish,startupRemaining.current)"));
 assert.ok(stage.includes("if(started.current||ended.current||pausedNow.current||document.hidden"));
 assert.ok(stage.includes("if(!started.current){clearStartup();if(startupRemaining.current<=0){finish();return;}started.current=true;onStartRef.current?.();}"));
 assert.ok(stage.includes("if(pausedNow.current||document.hidden){video.current?.pause();cancelTimers();return;}"));
 assert.ok(stage.includes("if(!node||!started.current||node.paused"));
 assert.ok(stage.includes("ended.current=true;cancelTimers()"));
});


test("motion first-frame timeout spends one cumulative visible unpaused six-second budget",()=>{
 const stage=read("app/components/HudHudMotionOverlay.tsx");

 const source=stage.match(/const clearStartup=\(\)=>\{[\s\S]*?\n \};/)?.[0];
 const arm=stage.match(/const armStartup=\(\)=>\{[\s\S]*?\n \};/)?.[0];
 assert.ok(source&&arm,"actual startup functions");
 const make=new Function("const ref=current=>({current}); let now=0,seq=0,done=0; const tasks=new Map(); const startupTimer=ref(null),startupDeadline=ref(null),startupRemaining=ref(6000),started=ref(false),ended=ref(false),pausedNow=ref(false),document={hidden:false},performance={now:()=>now}; const window={setTimeout:(fn,ms)=>{const id=++seq; tasks.set(id,{fn,at:now+ms}); return id;},clearTimeout:id=>tasks.delete(id)}; const finish=()=>{if(ended.current)return;ended.current=true;done++;clearStartup();}; "+source+" "+arm+"; return {armStartup,clearStartup,started,ended,pausedNow,document,startupRemaining,done:()=>done,timers:()=>tasks.size,tick:ms=>{now+=ms;for(const [id,job] of [...tasks]){if(job.at<=now&&tasks.has(id)){tasks.delete(id);job.fn();}}}};");
 const a=make();
 a.armStartup();a.armStartup();assert.equal(a.timers(),1);
 a.tick(2000);a.pausedNow.current=true;a.clearStartup();
 assert.equal(a.startupRemaining.current,4000);a.tick(15000);a.armStartup();assert.equal(a.timers(),0);
 a.pausedNow.current=false;a.armStartup();a.tick(1500);a.document.hidden=true;a.clearStartup();
 assert.equal(a.startupRemaining.current,2500);a.tick(10000);a.armStartup();assert.equal(a.timers(),0);
 a.document.hidden=false;a.armStartup();a.tick(2499);assert.equal(a.done(),0);a.tick(1);
 assert.equal(a.done(),1);assert.equal(a.timers(),0);a.armStartup();assert.equal(a.timers(),0);
 const b=make();b.document.hidden=true;b.armStartup();b.tick(8000);assert.equal(b.startupRemaining.current,6000);assert.equal(b.done(),0);
 b.document.hidden=false;b.armStartup();b.tick(1000);b.clearStartup();b.started.current=true;b.armStartup();b.tick(10000);assert.equal(b.done(),0);
 const c=make();c.armStartup();c.tick(6000);assert.equal(c.done(),1);c.clearStartup();c.armStartup();assert.equal(c.done(),1);
});
