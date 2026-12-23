import test from "node:test";
import assert from "node:assert/strict";
import {hudHudLiveWords} from "../app/lib/hudhud-live-words.ts";

const visible=parts=>parts.map(piece=>piece.text).join("");
const highlighted=parts=>parts.filter(piece=>piece.current).map(piece=>piece.text);

test("before the first TTS boundary the scene is blank, then the first word appears at offset zero",()=>{
 assert.deepEqual(hudHudLiveWords("Lions hunt together.",-1),[]);
 const start=hudHudLiveWords("Lions hunt together.",0);
 assert.equal(visible(start),"Lions");
 assert.deepEqual(highlighted(start),["Lions"]);
});

test("exact speech boundary grows one word without presenting future words",()=>{
 const text="Lions hunt together.";
 assert.equal(visible(hudHudLiveWords(text,3)),"Lions");
 const second=hudHudLiveWords(text,6);
 assert.equal(visible(second),"Lions hunt");
 assert.deepEqual(highlighted(second),["hunt"]);
 assert.equal(visible(hudHudLiveWords(text,11)),"Lions hunt together.");
 assert.deepEqual(highlighted(hudHudLiveWords(text,11)),["together."]);
});

test("preserve punctuation, line breaks and whitespace verbatim, including Arabic",()=>{
 const text="Peace,  everyone!\nالله أكبر.";
 const steps=hudHudLiveWords(text,text.length);
 assert.equal(visible(steps),text);
 assert.deepEqual(highlighted(steps),["أكبر."]);
 assert.equal(visible(hudHudLiveWords(text,9)),"Peace,  everyone!");
});

test("completed or manually browsed scenes show all existing text without highlighting",()=>{
 const text="Faith and knowledge.";
 const complete=hudHudLiveWords(text,-1,true);
 assert.equal(visible(complete),text);
 assert.deepEqual(highlighted(complete),[]);
 assert.deepEqual(hudHudLiveWords(text,NaN),[]);
});
