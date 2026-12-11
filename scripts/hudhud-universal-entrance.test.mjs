import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const home=read("app/search/page.tsx");
const scene=read("app/preview/shutdown/HudHudShutdownScene.tsx");
const css=read("app/preview/shutdown/shutdown-scene.css");

test("Home mounts under its entry overlay; authentication and deep links remain available",()=>{
 const entry=read("app/search/HomeIntroBoundary.tsx"),policy=read("app/search/hudhud-entry.ts");
 assert.match(home,/import HomeIntroBoundary/);
 assert.equal((home.match(/<HomeIntroBoundary/g)||[]).length,2);
 assert.match(home,/onSignUp=\{\(\)=>openAuth\("signup"\)\}/);
 assert.match(entry,/\{children\}/);
 assert.match(entry,/inert=\{open\|\|undefined\}/);
 assert.match(entry,/HOME_ENTRY_EXIT_MS/);
 assert.match(policy,/\["q","auth","next","code","error","member","history"\]/);
 assert.match(policy,/params\.get\("intro"\)/);
 assert.doesNotMatch(home,/return <HudHudShutdownScene/);
 assert.doesNotMatch(home,/entryIntro==="checking"|Preparing 1Muslim introduction/);
 assert.doesNotMatch(home,/params\.get\("intro"\)!=="0"/);
 assert.match(scene,/href="\/auth\?next=%2Fsearch&login=1"/);
});

test("original first prompt and interruption precede kid-friendly message and membership pricing",()=>{
 assert.match(scene,/useState<Phase>\("intro"\)/);
 assert.match(scene,/headline:"Stop right there\."/);
 assert.match(scene,/headline:"Access interrupted\."/);
 assert.match(scene,/headline:"This part isn’t for kids\."/);
 assert.match(scene,/spoken:"Whoa\. Assalamu alaikum wa rahmatullahi wa barakatuhu\."/);
 assert.match(scene,/setPhase\(celebration\?"unlocked":"interrupted"\)/);
 assert.match(scene,/setPhase\("warning"\)/);
 assert.match(scene,/setPhase\("offer"\)/);
 assert.match(scene,/HUDHUD AI|HUDHUD <span className="hsFlagSeparate">\/ WELCOME/);
 assert.match(scene,/ONE_MUSLIM_LIFETIME_DOLLARS=1/);
 assert.match(scene,/UNLOCKED_MONTHLY_DOLLARS=9\.99/);
 assert.match(scene,/UNLOCKED_INTRO_DOLLARS=5\.99/);
 assert.match(scene,/PRO_ANNUAL_DOLLARS=100/);
 assert.match(scene,/five dollars and ninety-nine cents for the first month/);
 assert.match(scene,/1MUSLIM PRO/);
 assert.doesNotMatch(scene,/CONCEPT PREVIEW|fifteen dollars and ninety-nine|\$15\.99|\$3\.99/i);
});

test("real visitor cannot be silently charged, recorded, or trapped by the entrance",()=>{
 assert.match(scene,/aria-modal="true"/);
 assert.match(scene,/Exit introduction and return to home/);
 assert.match(scene,/Escape/);
 assert.match(scene,/hudHudVoiceEnabled\(\)/);
 assert.match(scene,/voiceStatus==="needs-tap"\?"Enable audio"/);
 assert.match(scene,/No payment is collected on this screen/);
 assert.match(scene,/Membership plans are optional\. Selecting a card does not make a purchase/);
 assert.match(scene,/if\(n===3\)\{setPhase\("reason"\)\}/);
 assert.match(scene,/Sorry for the interruption/);
 assert.match(scene,/Sharing why is optional/);
 assert.doesNotMatch(scene,/\/(?:api\/stripe|checkout\.sessions)|getUserMedia|MediaRecorder|createClient\(/);
 assert.match(css,/min-height:100dvh/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});

test("compact entry has only two primary actions, with the original free and join handlers",()=>{
 const entry=read("app/search/HomeIntroBoundary.tsx"),styles=read("app/search/hudhud-entry.css");
 assert.doesNotMatch(entry,/HUDHUD IS HERE|hhEntrySound|hhEntryOrb|setHudHudVoiceEnabled/);
 assert.match(entry,/onClick=\{enter\}[\s\S]*?<strong>Enter free<\/strong>/);
 assert.match(entry,/onClick=\{\(\)=>account\(onSignUp\)\}/);
 assert.match(styles,/\.hhEntryActions\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
});
test("spoken branding has a single timed collapse, Live type-on, and erase; interruption removes it",()=>{
 const arrival=read("app/search/HudHudArrival.tsx"),css=read("app/search/hudhud-arrival.css");
 assert.match(arrival,/data-brand-sequence="One Muslim → 1Muslim.Live"/);
 assert.match(arrival,/brandPlayed\.current=true/);
 assert.match(arrival,/if\(held==="One Muslim"\)\{setHeld\("");return\}/);
 for(const animation of ["hhBrandCollapse","hhBrandO","hhBrandE","hhBrandOne","hhBrandLive","hhBrandErase"])
  assert.ok(css.includes("@keyframes "+animation));
 assert.match(css,/prefers-reduced-motion:reduce/);
});
test("local Wi-Fi and related illustrations do not depend on any image provider",async()=>{
 const {hudHudTopicIllustration}=await import("../app/lib/hudhud-topic-illustration.mjs");
 for(const q of ["Wi-Fi","What is WiFi?","How does Wi‑Fi work?","wireless network"])
  assert.deepEqual(hudHudTopicIllustration(q),{kind:"wifi",label:"Wi-Fi"});
 assert.equal(hudHudTopicIllustration("What is a computer?").kind,"chip");
 assert.equal(hudHudTopicIllustration("Explain a mountain lion","mountain lion").label,"mountain lion");
 for(const q of ["no images of Wi-Fi","my Wi-Fi password","private account","read Quran","text only Wi-Fi"])
  assert.equal(hudHudTopicIllustration(q),null);
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(stack,/const topicArt=dual&&techOrbVisible/);
 assert.match(stack,/!previousPresentedUrl&&/);
 assert.match(stack,/&&!topicArt&&!displayedPreview/);
 assert.match(stack,/topicArt&&<HudHudTopicIllustration art=\{topicArt\}/);
});
