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
 assert.match(composer,/hudHudPrepareVisualFile\(selected\)/);
 assert.match(read("app/lib/hudhud-visual-media.ts"),/HUDHUD_MAX_PHOTO_BYTES=10\*1024\*1024/);
 assert.match(composer,/URL\.revokeObjectURL/);
 assert.doesNotMatch(composer,/shcMessengerMore|onGridView/);
 assert.match(layer,/gridViewRequest/);
 assert.match(layer,/useRef\(gridViewRequest\)/);
 assert.match(composer,/className="shcMessengerComposer"/);
 assert.match(card,/\.shcSpeechShelf,\.shcCommandResizeHandle/);
 assert.match(css,/shcMessengerSpokenWord/);
 assert.match(css,/shcCommandResizeHandle/);
 assert.doesNotMatch(composer,/getUserMedia\(|MediaRecorder|localStorage|fetch\(/);
});

test("Home photo controls speaker, blank panel toggles mic, and blue You caption remains readable",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const page=read("app/search/page.tsx");
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/search/hudhud-messenger-home.css");
 assert.match(member,/onMessengerMicrophone=\{toggleMic\} speakerOn=\{voiceOn\} onSpeakerToggle=\{toggleVoice\}/);
 assert.match(guest,/onMessengerMicrophone=\{dictation\.toggle\}/);
 assert.match(page,/onSpeakerToggle=\{switchGuestVoice\}/);
 assert.match(card,/const togglePanelMicrophone=\(canvasTap=false\)=>/);
 assert.match(card,/const togglePhotoSpeaker=\(\)=>/);
 assert.match(card,/className="shcMicTypewriterNotice"/);
 assert.match(card,/Microphone not active\. Check browser permission/);
 assert.match(card,/onMicrophone=\{\(\)=>togglePanelMicrophone\(false\)\}/);
 assert.match(card,/onSpeakerToggle=\{onSpeakerToggle\|\|editorial\?togglePhotoSpeaker:undefined\}/);
 assert.match(layer,/staticHomeMedia&&mediaKind==="photo"&&onSpeakerToggle/);
 assert.match(css,/\.shcMicTypewriterNotice>span/);
 assert.match(css,/shcMicTypeMessage/);
 assert.match(css,/\.shcInlineSpeechLabel/);
 assert.match(css,/color:#16679a!important/);
 assert.match(css,/opacity:\.92!important/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 // Input and output must not be coupled by a deliberate call to stopAudio.
 assert.doesNotMatch(member,/onMessengerMicrophone=\{\(\)=>\{if\(!listening\)stopAudio\(\);toggleMic\(\)\}\}/);
});

test("guest photo speaker works even when a parent Home route omits the callback",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(card,/import \{hudHudVoiceEnabled,setHudHudVoiceEnabled\} from/);
 assert.match(card,/if\(!onSpeakerToggle&&!editorial\)return/);
 assert.match(card,/else setHudHudVoiceEnabled\(!hudHudVoiceEnabled\(\)\)/);
 assert.match(card,/if\(onSpeakerToggle\|\|editorial\)togglePhotoSpeaker\(\)/);
 assert.match(card,/onSpeakerToggle=\{onSpeakerToggle\|\|editorial\?togglePhotoSpeaker:undefined\}/);
});
