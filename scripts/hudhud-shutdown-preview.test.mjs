import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const route=read("app/preview/shutdown/page.tsx");
const scene=read("app/preview/shutdown/HudHudShutdownScene.tsx");
const css=read("app/preview/shutdown/shutdown-scene.css");

test("preview only, with a static home backdrop and no live auth, payment or Shahada gating",()=>{
 assert.match(route,/ShutdownHomePreviewPage/);
 assert.match(route,/inert className="hsHomeBackdrop"/);
 assert.match(route,/<HudHudShutdownScene\/>/);
 assert.doesNotMatch(route,/SearchHub\s+from|createClient|fetch\(|getUser|AuthStateChange/);
 assert.match(scene,/CONCEPT PREVIEW/);
 assert.match(scene,/NO CHARGE/);
 assert.match(scene,/No checkout\. No payment\. No forced access restrictions/);
 assert.match(scene,/href="\/search"/);
 assert.doesNotMatch(scene,/stripe|checkout\.sessions|paymentIntent|\/api\/stripe|supabase|createClient|localStorage|sessionStorage|fetch\(/i);
});

test("No thanks requires three deliberate taps, and feedback is private and optional",()=>{
 assert.match(scene,/const \[noThanks,setNoThanks\]=useState\(0\)/);
 assert.match(scene,/Math\.min\(3,noThanks\+1\)/);
 assert.match(scene,/if\(n===3\)\{setPhase\("reason"\)\}/);
 assert.match(scene,/>No thanks <small>\{noThanks\}\/3<\/small>/);
 assert.match(scene,/Sharing why is entirely optional/);
 assert.match(scene,/Sharing why is entirely optional|Would you like to share why\?/);
 assert.match(scene,/type="button" className="hsDecline" onClick=\{enter\}>Skip question/);
 assert.match(scene,/does not save your response or attach it to your profile or Shahada/);
 assert.doesNotMatch(scene,/minLength=\{10\}|minLength="10"|required=\{true\}|required minLength/);
});

test("locally hosted, decorative image cards rotate separately from voice",()=>{
 assert.match(scene,/\/assets\/decorations\/background-mosque-day\.PNG/);
 assert.match(scene,/\/assets\/decorations\/background-nature-day\.PNG/);
 assert.match(scene,/\/assets\/decorations\/background-valley-day\.PNG/);
 assert.match(scene,/setInterval\(\(\)=>setFrame/);
 assert.match(scene,/SpeechSynthesisUtterance/);
 assert.match(scene,/synth\.speak\(utterance\)/);
 assert.match(scene,/const speak=\(\)=>\{/);
 assert.match(scene,/voiceStatus==="speaking"\?"Stop voice":"▶ Hear sample"/);
 assert.match(scene,/window\.speechSynthesis\?\.cancel\(\)/);
 assert.match(scene,/Nobody is being shut out/);
 assert.doesNotMatch(scene,/getUserMedia|SpeechRecognition|\.requestPermission/);
});

test("one-cent plus sponsorship is bounded, preview-only and never a charge",()=>{
 assert.match(scene,/const EXTRAS=\[1,5,10,25,100,1000,10000,1000000\]/);
 assert.match(scene,/centsToMoney\(extra\+1\)/);
 assert.match(scene,/setExtra\(n\)/);
 assert.match(scene,/Just me/);
 assert.match(scene,/illustrative total only/);
 assert.match(scene,/Enter · Preview only/);
 assert.match(scene,/No charge was made/);
 assert.doesNotMatch(scene,/user_id|billingId|payment_method|charge\.create/);
});

test("accurate Quran source, accessible urgent scene, reduced-motion override and escape to real home",()=>{
 assert.match(scene,/THE QUR’AN • 25:30/);
 assert.match(scene,/Sahih International translation/);
 assert.match(scene,/aria-modal="true"/);
 assert.match(scene,/aria-label="HudHud One Muslim welcome home scene preview"/);
 assert.match(scene,/Replay entrance animation/);
 assert.match(scene,/Exit the preview and return to home/);
 assert.match(scene,/window.location.assign\("\/search"\)/);
 assert.match(scene,/document.addEventListener\("keydown",keydown\)/);
 assert.match(scene,/hsVisualPaused/);
 assert.match(css,/animation-play-state:paused!important/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/@media\(forced-colors:active\)/);
 assert.match(css,/hsHeadlineFromWhite/);
 assert.match(css,/hsQuranMaterialize/);
 assert.match(css,/hsDemo \:where\(button,a\):focus-visible|hsDemo button:focus-visible/);
 assert.match(scene,/No age, faith or payment status was guessed from browsing behavior/);
});

test("guest and member Search Home automatically launch the scene once on preview domains only",()=>{
 const home=read("app/search/page.tsx");
 assert.match(home,/const \[showShutdownScene,setShowShutdownScene\]=useState\(false\)/);
 assert.match(home,/HudHudShutdownScene=dynamic\(/);
 assert.match(home,/if\(account==="checking"\|\|authMode!==null\|\|!homeMode\|\|submitted\.trim\(\)\)return/);
 assert.match(home,/hostname\.endsWith\("\.vercel\.app"\)/);
 assert.match(home,/if\(!isPreview\)return/);
 assert.match(home,/params\.has\("q"\)\|\|params\.has\("auth"\)\|\|params\.get\("shutdown"\)==="off"/);
 assert.match(home,/window\.sessionStorage\.getItem\(key\)==="seen"/);
 assert.match(home,/window\.sessionStorage\.setItem\(key,"seen"\)/);
 assert.match(home,/if\(account==="member"&&!showAuth&&!submitted\.trim\(\)\)/);
 assert.match(home,/return showShutdownScene\?<HudHudShutdownScene onExit=\{\(\)=>setShowShutdownScene\(false\)\}/);
 assert.match(home,/showShutdownScene&&account==="guest"&&!showAuth&&homeMode&&!submitted\.trim\(\)/);
 assert.match(scene,/export default function HudHudShutdownScene\(\{onExit\}:\{onExit\?:\(\)=>void\}\)/);
 assert.match(scene,/if\(onExitRef\.current\)onExitRef\.current\(\)/);
 assert.match(scene,/event\.preventDefault\(\);onExit\(\)/);
 assert.doesNotMatch(home,/createClient\(\)\.from\("profile_payment/);
});
