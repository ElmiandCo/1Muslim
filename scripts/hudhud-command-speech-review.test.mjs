import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 hudHudSpeechReviewNext,hudHudLatestSpeechWords,hudHudSpeechPauseLabel,hudHudUnexpiredTopWords,
 HUDHUD_SPEECH_PAUSE_MS,
} from "../app/lib/hudhud-command-speech-review.ts";

const sample=(speaker,text,at,mode="progressive")=>({speaker,text,at,mode});
test("cumulative blue ASR corrections stay one full, time-stamped utterance",()=>{
 let h=[];
 for(const [text,at] of [["Yeah",100],["Yeah can",300],["Yeah can I see",490],
  ["Yeah can I see photos",680],["Yeah can I see photos of cats",900]]){
  h=hudHudSpeechReviewNext(h,sample("user",text,at));
 }
 assert.equal(h.length,1);
 assert.equal(h[0].text,"Yeah can I see photos of cats");
 assert.equal(h[0].at,100);
 assert.equal(hudHudSpeechReviewNext(h,sample("user",h[0].text,940)).length,1);
 h=hudHudSpeechReviewNext(h,sample("user","Yeah can I see photos of cars",1020));
 assert.equal(h.length,1);
 assert.equal(h[0].text,"Yeah can I see photos of cars");
});
test("a real pause creates a timestamped break; cumulative ASR prefix is not repeated",()=>{
 let h=hudHudSpeechReviewNext([],sample("user","I see",100));
 h=hudHudSpeechReviewNext(h,sample("user","I see mountains",2200));
 assert.equal(h.length,2);
 assert.equal(h[1].text,"mountains");
 assert.equal(h[1].pauseBeforeMs,2100);
 assert.equal(hudHudSpeechPauseLabel(h[1].pauseBeforeMs),"Pause · 2 sec");
});
test("repeating the exact same words after a long quiet pause records a new moment",()=>{
 let h=hudHudSpeechReviewNext([],sample("user","Yes",100));
 assert.equal(hudHudSpeechReviewNext(h,sample("user","Yes",140)).length,1);
 h=hudHudSpeechReviewNext(h,sample("user","Yes",2400));
 assert.equal(h.length,2);
 assert.equal(h[1].text,"Yes");
 assert.equal(h[1].pauseBeforeMs,2300);
});

test("green HudHud two-word TTS pieces join without repeating words",()=>{
 let h=hudHudSpeechReviewNext([],sample("hudhud","Yes, I",100,"chunk"));
 h=hudHudSpeechReviewNext(h,sample("hudhud","I can",390,"chunk"));
 h=hudHudSpeechReviewNext(h,sample("hudhud","can show",580,"chunk"));
 assert.equal(h[0].text,"Yes, I can show");
 assert.equal(h.length,1);
 h=hudHudSpeechReviewNext(h,sample("hudhud","you cats",2650,"chunk"));
 assert.equal(h.length,2);
 assert.equal(h[1].pauseBeforeMs,2070);
});
test("speaker handoff keeps both chronological blue and green messages",()=>{
 let h=hudHudSpeechReviewNext([],sample("user","Hi",100));
 h=hudHudSpeechReviewNext(h,sample("hudhud","Hello",110,"chunk"));
 h=hudHudSpeechReviewNext(h,sample("user","Photos please",220));
 assert.deepEqual(h.map(x=>x.speaker),["user","hudhud","user"]);
 assert.deepEqual(h.map(x=>x.id),[1,2,3]);
});
test("live caption exposes only a few newest words; archive retains full utterance",()=>{
 const text="This is one two three four five six seven eight nine ten eleven twelve";
 const history=hudHudSpeechReviewNext([],sample("user",text,500));
 assert.equal(history[0].text,text);
 assert.equal(hudHudLatestSpeechWords(text,7),"six seven eight nine ten eleven twelve");
 assert.equal(hudHudLatestSpeechWords("  ",7),"");
});
test("history is memory-only, finite and bounded even with very long answers",()=>{
 let h=[];
 for(let i=0;i<87;i++)h=hudHudSpeechReviewNext(h,sample(i%2?"user":"hudhud",
  "utterance "+i+" "+("cat ".repeat(600)),i*3000,"chunk"));
 assert.equal(h.length,40);
 assert.ok(h.every(x=>x.text.length<=1800));
 assert.equal(h[0].id,48);
 const code=readFileSync(new URL("../app/lib/hudhud-command-speech-review.ts",import.meta.url),"utf8");
 assert.doesNotMatch(code,/localStorage|sessionStorage|indexedDB|fetch\(|MediaRecorder|getUserMedia/);
 assert.equal(HUDHUD_SPEECH_PAUSE_MS,1800);
});
test("unicode and accessibility labels remain untouched by phrase truncation",()=>{
 const phrase="As-salamu alaykum. السلام عليكم 🌿 Please welcome everyone to the session";
 assert.equal(hudHudLatestSpeechWords(phrase,4),"everyone to the session");
 assert.equal(hudHudSpeechReviewNext([],sample("hudhud",phrase,30,"progressive"))[0].text,phrase);
});

test("expired top words are unmounted and never resurrected by cumulative ASR",()=>{
 const firstSeen=new Map();
 const source=[{key:"0:Egypt",text:"Egypt"},{key:"1:photos",text:"photos"}];
 const now=25000;
 assert.deepEqual(hudHudUnexpiredTopWords(source,firstSeen,now).map(x=>x.text),["Egypt","photos"]);
 assert.deepEqual(hudHudUnexpiredTopWords(source,firstSeen,now+4999).map(x=>x.text),["Egypt","photos"]);
 assert.deepEqual(hudHudUnexpiredTopWords(source,firstSeen,now+5000),[]);
 assert.deepEqual(hudHudUnexpiredTopWords(source,firstSeen,now+8000),[]);
 const corrected=[...source,{key:"2:Egypt",text:"Egypt"}];
 assert.deepEqual(hudHudUnexpiredTopWords(corrected,firstSeen,now+8000).map(x=>x.key),["2:Egypt"]);
 assert.equal(firstSeen.get("0:Egypt"),now);
});
test("a new utterance may reuse words after clearing only the top clock",()=>{
 const firstSeen=new Map([["0:Egypt",100]]);
 const words=[{key:"0:Egypt",text:"Egypt"}];
 assert.deepEqual(hudHudUnexpiredTopWords(words,firstSeen,6000),[]);
 firstSeen.clear();
 assert.deepEqual(hudHudUnexpiredTopWords(words,firstSeen,6000),words);
});
