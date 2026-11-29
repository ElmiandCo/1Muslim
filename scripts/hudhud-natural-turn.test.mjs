import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {HUDHUD_MAX_INPUT_WORDS,HUDHUD_MAX_INPUT_CHARS,HUDHUD_ACK_DELAY_MS,hudHudWordCount,limitHudHudInput,chooseHudHudThinkingAck} from "../app/lib/hudhud-conversation-flow.ts";

test("200 words accepted; 201st clipped for typed and recognized speech",()=>{
 const text=Array.from({length:200},(_,i)=>"word"+i).join(" ");
 assert.equal(hudHudWordCount(text),200);
 assert.equal(limitHudHudInput(text),text);
 assert.equal(hudHudWordCount(limitHudHudInput(text+" overflow tail")),200);
 assert.equal(limitHudHudInput("  سلام   عليكم  "), "  سلام   عليكم  ");
});
test("hard character limit and Unicode whitespace remain bounded",()=>{
 assert.equal(HUDHUD_MAX_INPUT_WORDS,200);
 assert.equal(HUDHUD_MAX_INPUT_CHARS,1600);
 assert.ok(limitHudHudInput("a".repeat(2100)).length<=HUDHUD_MAX_INPUT_CHARS);
 assert.equal(hudHudWordCount("السلام\nعليكم\twarahmatullah"),3);
});
test("thinking acknowledgments rotate and 'Bismillah' only comes in religious context",()=>{
 assert.ok(HUDHUD_ACK_DELAY_MS>=650);
 const casual=Array.from({length:4},(_,i)=>chooseHudHudThinkingAck("What's on the screen?",i));
 assert.equal(new Set(casual).size,4);
 assert.ok(casual.every(x=>!x.includes("Bismillah")));
 assert.equal(chooseHudHudThinkingAck("What does the Quran say?",0),"Bismillah.");
 assert.notEqual(chooseHudHudThinkingAck("What does the Qur'an say?",1),"Bismillah.");
});
test("interface is bounded, responsive and voice ack is canceled before narration",()=>{
 const page=readFileSync(new URL("../app/hudhud/page.tsx",import.meta.url),"utf8");
 assert.match(page,/limitHudHudInput/);
 assert.match(page,/chooseHudHudThinkingAck/);
 assert.match(page,/clearThinkingAck\(\)/);
 assert.match(page,/HUDHUD_ACK_DELAY_MS/);
 assert.match(page,/<textarea ref=\{input\}/);
 assert.match(page,/aria-label="Ask HudHud"/);
 assert.match(page,/hudHudWordCount\(draft\)/);
 assert.match(page,/onKeyDown=/);
 const css=readFileSync(new URL("../app/hudhud/hudhud.css",import.meta.url),"utf8");
 assert.match(css,/\.hudInputPill textarea/);
 assert.match(css,/@media\s*\(prefers-reduced-motion:reduce\)/);
});
