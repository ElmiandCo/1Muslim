import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const scene=read("app/preview/shutdown/HudHudShutdownScene.tsx");
const css=read("app/preview/shutdown/shutdown-scene.css");

function spoken(variant,beat){
 const start=variant==="original"?"const SCRIPTS:":variant==="apology"?" apology:{":" security:{";
 const end=variant==="original"?"const INTRO_VIBES=":variant==="apology"?"\n security:{":"const INTRO_STAGE_MS=";
 const index=scene.indexOf(start);
 assert.ok(index>=0,"variant "+variant+" exists");
 const section=scene.slice(index,scene.indexOf(end,index));
 const match=section.match(new RegExp(beat+':\\{[\\s\\S]*?spoken:"([^"]+)"'));
 assert.ok(match,"spoken "+variant+" / "+beat+" exists");
 return match[1];
}
const words=text=>text.trim().split(/\s+/u).length;

test("all three intros use one four-beat timeline and the same spoken word budget",()=>{
 assert.match(scene,/const INTRO_VIBES=\["original","apology","security"\] as const/);
 assert.match(scene,/const INTRO_STAGE_MS=\{intro:2400,interrupted:2300,warning:3600\} as const/);
 assert.match(scene,/setPhase\("interrupted"\),INTRO_STAGE_MS\.intro/);
 assert.match(scene,/setPhase\("warning"\),INTRO_STAGE_MS\.interrupted/);
 assert.match(scene,/setPhase\("offer"\),INTRO_STAGE_MS\.warning/);
 for(const variant of ["original","apology","security"]){
  for(const [beat,target] of [["interrupted",16],["warning",36],["offer",96]]){
   assert.equal(words(spoken(variant,beat)),target,variant+" "+beat+" differs in voice word count");
  }
 }
 assert.match(scene,/const \[phase,setPhase\]=useState<Phase>\("intro"\)/);
 assert.match(scene,/headline:"Stop right there\."/);
 assert.match(scene,/const scene=getSceneCopy\(phase\)/);
 assert.match(scene,/getSceneCopy\(scenePhase\)\.spoken/);
 assert.match(scene,/data-intro-vibe=\{introVibe\}/);
 assert.match(scene,/window\.sessionStorage\.setItem\(key,String\(index\+1\)\)/);
 assert.match(scene,/isIntroVibe\(requested\)/);
});
test("apologetic message has a candid free option, $1 invitation, sponsor option and exact prices",()=>{
 const body=scene.slice(scene.indexOf(" apology:{"),scene.indexOf("\n security:{"));
 assert.match(body,/I'm sorry for stopping you/);
 assert.match(body,/continue exploring without paying today/);
 assert.match(body,/every member who can to contribute one dollar/);
 assert.match(body,/support can help others through sponsorship/);
 assert.match(body,/fifteen dollars and ninety-nine cents per month/);
 assert.match(body,/one hundred dollars per year/);
 assert.match(body,/do not need to pay twice/);
});
test("security message focuses on harassment and impersonation without policing religion",()=>{
 const body=scene.slice(scene.indexOf("\n security:{"),scene.indexOf("const INTRO_STAGE_MS="));
 assert.match(body,/harassment, impersonation and threats/);
 assert.match(body,/We judge harmful behavior, not someone's beliefs, background, or faith/);
 assert.match(body,/payment alone cannot guarantee safety/);
 assert.match(body,/continue exploring without paying today/);
 assert.match(body,/fifteen dollars and ninety-nine cents per month/);
 assert.match(body,/one hundred dollars per year/);
 assert.match(body,/Already paid\? Sign in and stay signed in/);
});
test("vibe affects only safe scene copy and visual tone, not pricing or audio privacy",()=>{
 assert.match(scene,/ONE_MUSLIM_LIFETIME_DOLLARS=1/);
 assert.match(scene,/UNLOCKED_MONTHLY_DOLLARS=15\.99/);
 assert.match(scene,/PRO_ANNUAL_DOLLARS=100/);
 assert.match(scene,/createHudHudAiVoicePlayer/);
 assert.match(css,/\.hsDemo\[data-intro-vibe="apology"\]/);
 assert.match(css,/\.hsDemo\[data-intro-vibe="security"\]/);
 assert.doesNotMatch(scene,/getUserMedia|MediaRecorder|\/api\/stripe\/checkout/);
 assert.match(scene,/Selecting a card does not make a purchase/);
});
