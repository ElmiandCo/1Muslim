import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudMessengerSpokenWords} from "../app/lib/hudhud-messenger-spoken-words.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("spoken words use actual TTS progress; seven to ten words max and no future words",()=>{
 const source="One two three four five six seven eight nine ten eleven twelve";
 const clock=new Map();
 assert.equal(hudHudMessengerSpokenWords(source,0,clock,1000).length,0);
 const chars=source.indexOf("eleven");
 const list=hudHudMessengerSpokenWords(source,chars,clock,1000);
 assert.equal(list.length,9);
 assert.equal(list[0].text,"two");
 assert.equal(list[8].text,"ten");
 assert.equal(list.some(w=>w.text==="eleven"),false);
 assert.equal(list.every(w=>w.ageMs===0),true);
});
test("each word independently expires within four seconds and retains its original birth time",()=>{
 const clock=new Map();
 assert.deepEqual(hudHudMessengerSpokenWords("alpha beta",5,clock,0).map(w=>w.text),["alpha"]);
 assert.deepEqual(hudHudMessengerSpokenWords("alpha beta",10,clock,2500).map(w=>w.text),["alpha","beta"]);
 assert.deepEqual(hudHudMessengerSpokenWords("alpha beta",10,clock,4000).map(w=>w.text),["beta"]);
 assert.equal(hudHudMessengerSpokenWords("alpha beta",10,clock,6500).length,0);
});
test("the new Messenger dock uses existing Home hooks; camera does not capture without consent",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const composer=read("app/search/HudHudMessengerComposer.tsx");
 const home=read("app/search/SearchMemberHome.tsx");
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/search/hudhud-messenger-home.css");
 assert.match(card,/HudHudMessengerComposer/);
 assert.match(card,/onSendMessage/);
 assert.match(home,/onMessengerSend=\{text=>runQuestion\(text,"hudhud"\)\}/);
 assert.match(composer,/href="\/create"/);
 assert.match(composer,/MAX_LOCAL_IMAGE_SIZE/);
 assert.match(composer,/URL\.revokeObjectURL/);
 assert.match(composer,/onGridView/);
 assert.match(layer,/gridViewRequest/);
 assert.match(layer,/useRef\(gridViewRequest\)/);
 assert.match(card,/\.shcMessengerComposer/);
 assert.match(css,/shcMessengerSpokenWord/);
 assert.match(css,/shcCommandResizeHandle/);
 assert.doesNotMatch(composer,/getUserMedia\(|MediaRecorder|localStorage|fetch\(/);
});
