import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const home=read("app/search/page.tsx");
const scene=read("app/preview/shutdown/HudHudShutdownScene.tsx");
const css=read("app/preview/shutdown/shutdown-scene.css");

test("everyone enters Search Home with sign-in ready; the cinematic scene is opt-in only",()=>{
 assert.match(home,/import HudHudShutdownScene from/);
 assert.match(home,/useState<"open"\|"done">\("done"\)/);
 assert.match(home,/params\.get\("intro"\)==="1"/);
 assert.match(home,/return <HudHudShutdownScene onExit=\{dismissEntryIntro\} celebration=\{entryCelebration\}\/>/);
 assert.match(home,/const dismissEntryIntro=\(\)=>setEntryIntro\("done"\)/);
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
