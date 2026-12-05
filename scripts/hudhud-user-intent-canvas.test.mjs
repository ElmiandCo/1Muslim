import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 HUDHUD_WORD_HOLDS_MS,hudHudVoiceIntentPlan,hudHudVoiceApplySelectiveEdit,
 hudHudWordImportance,hudHudWordEmotion,hudHudKeywordFlightMs
} from "../app/lib/hudhud-user-intent-typography.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("living words use 8 predictable 0.5–4 second holds and a fifth second only for uncertain keywords",()=>{
 assert.deepEqual(HUDHUD_WORD_HOLDS_MS,[500,1000,1500,2000,2500,3000,3500,4000]);
 const plan=hudHudVoiceIntentPlan("Please show photos of cats and compare their lifespan");
 assert.equal(plan.tokens.some(t=>t.promote&&t.holdMs>=5000),true);
 assert.equal(plan.tokens.every(t=>t.holdMs>=500&&t.holdMs<=5000),true);
 assert.equal(plan.tokens.some(t=>t.text==="cats"&&t.promote),true);
 assert.equal(hudHudWordImportance("and"),0);
 assert.equal(hudHudWordImportance("photos"),3);
});
test("emotion signatures affect only specific spoken words; the final dock is monochrome",()=>{
 assert.equal(hudHudWordEmotion("love"),"love");
 assert.equal(hudHudWordEmotion("ANGRY!"),"angry");
 assert.equal(hudHudWordEmotion("cat"),"none");
 const css=read("app/search/hudhud-user-intent-canvas.css");
 assert.match(css,/data-emotion="love"/);
 assert.match(css,/color:#b43d49!important/);
 assert.match(css,/data-emotion="angry"/);
 assert.match(css,/\.shcIntentDockWord\{/);
 assert.match(css,/color:#151b1e!important/);
});
test("explicit second-item correction preserves the first and third requests",()=>{
 const phrase="First find cats. Second show dogs. Third compare lions and tigers. Never mind that second thing.";
 const plan=hudHudVoiceIntentPlan(phrase);
 assert.deepEqual(plan.canceled,["second"]);
 assert.equal(plan.groups.length,3);
 assert.deepEqual(plan.groups.map(g=>g.deleted),[false,true,false]);
 assert.equal(plan.tokens.some(t=>t.text.toLowerCase()==="dogs."),false);
 assert.equal(plan.tokens.some(t=>t.text.toLowerCase()==="lions"),true);
 const edited=hudHudVoiceApplySelectiveEdit(phrase);
 assert.match(edited,/cats/);assert.match(edited,/tigers/);
 assert.doesNotMatch(edited,/dogs/);assert.doesNotMatch(edited,/never mind/);
});
test("ordinary speech is never silently rewritten, even when discussing 'never mind'",()=>{
 for(const words of ["Tell me about birds","Never mind the weather.","I loved watching the lions", "I am angry about this"]){
  assert.equal(hudHudVoiceApplySelectiveEdit(words),words);
 }
});
test("long multi-item requests support more than three ordered groups",()=>{
 const phrase=["First tell me about AI","Second explain history of computers",
  "Third describe space","Fourth compare lions and tigers",
  "Fifth explain ocean ecosystems","Sixth discuss architecture"].join(". ");
 const plan=hudHudVoiceIntentPlan(phrase);
 assert.equal(plan.groups.length,6);
 assert.ok(plan.tokens.length>20);
 const originalOrder=plan.tokens.map(t=>t.index);
 assert.deepEqual(originalOrder,[...originalOrder].sort((a,b)=>a-b));
});
test("far words glide longer, never exceed three seconds or finish under one second",()=>{
 assert.equal(hudHudKeywordFlightMs(0),1000);
 assert.ok(hudHudKeywordFlightMs(100)>hudHudKeywordFlightMs(0));
 assert.ok(hudHudKeywordFlightMs(400)<=3000);
 assert.equal(hudHudKeywordFlightMs(9999),3000);
});
test("a targeted deletion fades for 200ms before a 200ms keyword reflow",()=>{
 const canvas=read("app/search/HudHudUserIntentCanvas.tsx");
 assert.match(canvas,/const sequentialRemoval=plan\.canceled\.length>0/);
 assert.match(canvas,/className="shcIntentDeletionGhost"/);
 assert.match(canvas,/duration:200,easing:"ease-out"/);
 assert.match(canvas,/offset:\.5,transform/);
 assert.match(canvas,/duration:sequentialRemoval\?400:200/);
});
test("Home reuses existing mic and narration, has a single heading label, and keeps full accessible speech history",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const canvas=read("app/search/HudHudUserIntentCanvas.tsx");
 const css=read("app/search/hudhud-user-intent-canvas.css");
 const search=read("app/lib/hudhud-smart-speech.mjs");
 assert.match(home,/const firstCanvasTap=useRef\(true\)/);
 assert.match(home,/const togglePanelMicrophone=\(canvasTap=false\)=>/);
 assert.match(home,/data-intent-canvas=\{editorial&&commandCenter\?"true":"false"\}/);
 assert.match(home,/HudHudUserIntentCanvas text=\{inlineVoiceText\}/);
 assert.match(home,/shcSpeakerTurnStatus/);
 assert.match(home,/HudHud finishing thought/);
 assert.match(canvas,/duration=hudHudKeywordFlightMs\(distance\)/);
 assert.match(canvas,/oldDockRects\.current=next/);
 assert.match(canvas,/duration:200/);
 assert.match(css,/\.shcIntentScreenReader/);
 assert.match(css,/\.shcSpeechHistoryEntry small\{display:none!important\}/);
 assert.match(search,/hudHudVoiceApplySelectiveEdit\(raw\)/);
});
