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
 assert.match(scene,/voiceStatus==="speaking"\?"■ Stop audio":voiceStatus==="needs-tap"\?"Enable audio":"▶ Hear HudHud"/);
 assert.match(scene,/window\.speechSynthesis\?\.cancel\(\)/);
 assert.match(scene,/Nobody is being shut out/);
 assert.doesNotMatch(scene,/getUserMedia|SpeechRecognition|\.requestPermission/);
});

test("three owner-defined price tiers are explicit and not silently converted to lifetime HudHud",()=>{
 assert.ok(scene.includes("ONE_MUSLIM_LIFETIME_DOLLARS=1"));
 assert.ok(scene.includes("UNLOCKED_MONTHLY_DOLLARS=15.99"));
 assert.ok(scene.includes("PRO_ANNUAL_DOLLARS=100"));
 assert.ok(scene.includes('headline:"$1.00. For life."'));
 assert.ok(scene.includes("SECURITY ACCESS"));
 assert.ok(scene.includes("Lifetime basic access"));
 assert.ok(scene.includes("Additional HudHud requests and submissions"));
 assert.ok(scene.includes("Annual premium membership"));
 assert.ok(scene.includes("HudHud · DeepWatch"));
 assert.ok(scene.includes("/MONTH"));
 assert.ok(scene.includes("/YEAR"));
 assert.ok(scene.includes('type OptionalPlan="none"|"unlocked"|"pro"'));
 assert.ok(scene.includes('useState<OptionalPlan>("none")'));
 assert.ok(scene.includes('setOptionalPlan("none")'));
 assert.ok(scene.includes('setOptionalPlan(v=>v==="unlocked"?"none":"unlocked")'));
 assert.ok(scene.includes('setOptionalPlan(v=>v==="pro"?"none":"pro")'));
 assert.ok(scene.includes('aria-pressed={optionalPlan==="unlocked"}'));
 assert.ok(scene.includes('aria-pressed={optionalPlan==="pro"}'));
 assert.ok(scene.includes("ONE_MUSLIM_LIFETIME_DOLLARS*(extra+1)"));
 assert.ok(scene.includes('price(lifetimeTotal)'));
 assert.ok(scene.includes('price(UNLOCKED_MONTHLY_DOLLARS)+"/month for Unlocked"'));
 assert.ok(scene.includes('price(PRO_ANNUAL_DOLLARS)+"/year for Pro"'));
 assert.ok(scene.includes("const EXTRAS=[1,5,10,25,100,1000,10000,1000000]"));
 assert.ok(scene.includes("setExtra(n)"));
 assert.ok(scene.includes("Just me"));
 assert.ok(scene.includes("Illustrative only · no charge"));
 assert.ok(scene.includes("Enter · Preview only"));
 assert.ok(scene.includes("No charge was made"));
 assert.ok(css.includes(".hsPlanOptions"));
 assert.ok(css.includes(".hsHudHudPlan"));
 assert.ok(css.includes(".hsPriceSummary"));
 assert.doesNotMatch(scene,/HUDHUD_LIFETIME_DOLLARS|HUDHUD_MONTHLY_PRESENTATIONS|centsToMoney|One cent for life/);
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
 assert.ok(scene.includes('if(reduced.current){if(phase==="intro"||phase==="warning")setPhase("offer");return}'));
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


test("third slide is image-free 3D CSS/SVG with actual Search Home-style working search",()=>{
 assert.ok(scene.includes('phase==="offer"?<div className="hsPriceTheater"'));
 assert.ok(scene.includes('hsTheaterTokenShield'));
 assert.ok(scene.includes('hsTheaterTokenAI'));
 assert.ok(scene.includes('hsTheaterTokenPro'));
 assert.ok(scene.includes('hsTheaterRingOuter'));
 assert.ok(scene.includes('hsAccessEmblem'));
 assert.ok(scene.includes('hsHudHudPlanGlyphAI'));
 assert.ok(scene.includes('hsHudHudPlanGlyphPro'));
 assert.ok(!scene.includes("man.jpg"));
 assert.ok(!scene.includes("portrait"));
 assert.ok(css.includes(".hsStageThree"));
 assert.ok(css.includes(".hsTheaterToken"));
 assert.ok(css.includes("@keyframes hsTokenArrival"));
 assert.ok(css.includes(".hsOriginalSearch"));
 assert.ok(css.includes(".hs-offer .hsOffer"));
 assert.ok(scene.includes('className="hsOriginalSearch"'));
 assert.ok(scene.includes('role="search" aria-label="Original Search Home search bar"'));
 assert.ok(scene.includes('placeholder="Search 1Muslim with HudHud"'));
 assert.ok(scene.includes('onSubmit={submitSceneSearch}'));
 assert.ok(scene.includes('window.location.assign("/search?q="+encodeURIComponent(value))'));
 assert.ok(scene.includes('const [sceneSearch,setSceneSearch]=useState("")'));
 assert.ok(scene.includes("setSceneSearch(\"\")"));
});
test("every cinematic slide attempts narration; Safari's audio lock shows an explicit one-tap fallback",()=>{
 assert.ok(scene.includes('const [voiceStatus,setVoiceStatus]=useState<"off"|"speaking"|"ready"|"needs-tap"|"unavailable">("off")'));
 assert.ok(scene.includes('const narrate=(automatic:boolean)=>'));
 assert.ok(scene.includes('new SpeechSynthesisUtterance(SCRIPTS[phase].spoken)'));
 assert.ok(scene.includes('try{synth.speak(utterance)}'));
 assert.ok(scene.includes('const timer=window.setTimeout(()=>narrate(true),150)'));
 assert.ok(scene.includes('},[phase,round])'));
 assert.ok(scene.includes('onstart=()=>'));
 assert.ok(scene.includes('onend=()=>'));
 assert.ok(scene.includes('setHoldSpeech(true)'));
 assert.ok(scene.includes('setHoldSpeech(false)'));
 assert.ok(scene.includes('automatic?"needs-tap":"unavailable"'));
 assert.ok(scene.includes('voiceStatus==="needs-tap"?"Enable audio"'));
 assert.ok(scene.includes('const ticket=audioTicket.current'));
 assert.ok(scene.includes('if(audioTicket.current!==ticket)return'));
 assert.ok(scene.includes('const speak=()=>'));
 assert.ok(scene.includes('narrate(false)'));
});
