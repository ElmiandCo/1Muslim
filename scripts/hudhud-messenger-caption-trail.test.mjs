import test from "node:test";
import assert from "node:assert/strict";
import {hudHudMessengerCaptionWords} from "../app/lib/hudhud-messenger-caption-trail.ts";

test("progressive speech grows without restarting prior word fade timers",()=>{
  const old=hudHudMessengerCaptionWords("Can we");
  const next=hudHudMessengerCaptionWords("Can we see the dogs");
  assert.deepEqual(old.map(x=>x.key),next.slice(0,2).map(x=>x.key));
  assert.deepEqual(next.map(x=>x.text),["Can","we","see","the","dogs"]);
  assert.equal(new Set(next.map(x=>x.key)).size,next.length);
});

test("corrections only reanimate affected tokens",()=>{
  const a=hudHudMessengerCaptionWords("Show me a panda");
  const b=hudHudMessengerCaptionWords("Show me a Python");
  assert.deepEqual(a.slice(0,3).map(x=>x.key),b.slice(0,3).map(x=>x.key));
  assert.notEqual(a[3].key,b[3].key);
});

test("long utterances show only the latest bounded words but retain indices",()=>{
  const input=Array.from({length:125},(_,i)=>"word"+i).join(" ");
  const rendered=hudHudMessengerCaptionWords(input,30);
  assert.equal(rendered.length,30);
  assert.equal(rendered[0].index,95);
  assert.equal(rendered.at(-1).text,"word124");
  const extended=hudHudMessengerCaptionWords(input+" word125",30);
  assert.equal(extended.length,30);
  assert.equal(extended.at(-1).index,125);
  assert.equal(rendered.at(-1).key,extended.at(-2).key);
});

test("the Home live canvas keeps only the latest nine words from the current utterance",()=>{
  const input="one two three four five six seven eight nine ten eleven";
  const rendered=hudHudMessengerCaptionWords(input,9);
  assert.deepEqual(rendered.map(word=>word.text),["three","four","five","six","seven","eight","nine","ten","eleven"]);
  assert.deepEqual(hudHudMessengerCaptionWords("",9),[]);
});

test("empty, huge and malformed durations produce safe bounded output",()=>{
  assert.deepEqual(hudHudMessengerCaptionWords("  " ),[]);
  assert.equal(hudHudMessengerCaptionWords("one two three",Infinity).length,3);
  assert.equal(hudHudMessengerCaptionWords("one two three",-9).length,1);
  const many=hudHudMessengerCaptionWords("abcd ".repeat(1500),250);
  assert.ok(many.length<=80);
  assert.ok(many.every(x=>x.text.length>0));
});

test("mixed spaces, punctuation, and Arabic stay intact without splitting graphemes",()=>{
  const tokens=hudHudMessengerCaptionWords("All right,  السلام عليكم!   آمل   🐕");
  assert.deepEqual(tokens.map(x=>x.text),["All","right,","السلام","عليكم!","آمل","🐕"]);
});
