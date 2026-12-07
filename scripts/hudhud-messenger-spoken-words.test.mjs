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
 assert.match(member,/onMessengerMicrophone=\{ensureMicListening\} speakerOn=\{voiceOn\} onSpeakerToggle=\{toggleVoice\}/);
 assert.match(guest,/onMessengerMicrophone=\{activateCommandMic\}/);
 assert.match(page,/onSpeakerToggle=\{switchGuestVoice\}/);
 assert.match(card,/const togglePanelMicrophone=\(canvasTap=false\)=>/);
 assert.match(card,/const togglePhotoSpeaker=\(\)=>/);
 assert.match(card,/className="shcMicTypewriterNotice"/);
 assert.match(card,/Microphone not active\. Check browser permission/);
 assert.match(card,/onMicrophone=\{\(\)=>togglePanelMicrophone\(false\)\}/);
 assert.match(card,/onSpeakerToggle=\{onSpeakerToggle\|\|editorial\?togglePhotoSpeaker:undefined\}/);
 // Photo canvas now pauses/resumes the existing spoken presentation.
 assert.match(layer,/const canvasPlaybackAvailable=Boolean\(staticHomeMedia&&storyboard&&onPause/);
 assert.match(layer,/if\(toggleCanvasPlayback\(\)\)\{event\.stopPropagation\(\);return;\}/);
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


test("HudHud floating words rise continuously until gone; fade and entrance never pause the motion",()=>{
 const css=read("app/search/hudhud-messenger-home.css");
 const dock=css.match(/\.shcRestoredCommandDock\[data-messenger-dock="true"\] \.shcMessengerSpokenWord\{([\s\S]*?)\}/);
 assert.ok(dock,"existing spoken-word style is present");
 assert.match(dock[1],/--shc-speech-exit-travel:max\(310px,40svh\)/);
 assert.match(dock[1],/shcMessengerSpeechRise 4s linear both/);
 assert.match(dock[1],/shcMessengerSpeechOpacity 4s ease-in-out both/);
 const rise=css.match(/@keyframes shcMessengerSpeechRise\{([\s\S]*?)\n\}/);
 assert.ok(rise,"rising transform runs for the FULL lifetime, without an intermediate stop");
 assert.match(rise[1],/from\{transform:translate3d\(0,24px,0\)/);
 assert.match(rise[1],/to\{transform:translate3d\(0,calc\(0px - var\(--shc-speech-exit-travel\) - 100%\)/);
 const fade=css.match(/@keyframes shcMessengerSpeechOpacity\{([\s\S]*?)\n\}/);
 assert.ok(fade,"the opacity fade is separate from the uninterrupted upward drift");
 assert.match(fade[1],/16%\{opacity:1\}/);
 assert.match(fade[1],/52%\{opacity:1\}/);
 assert.match(fade[1],/100%\{opacity:0\}/);
 assert.match(css,/\.shcMessengerSpokenWords\{[\s\S]*?overflow:hidden!important/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 // Neither the existing caption arrangement/font nor TTS lifetime changes.
 assert.match(css,/font:740 clamp\(25px,6\.4vw,48px\)\/1\.21/);
 assert.match(css,/column-gap:\.25em!important;row-gap:\.12em!important/);
 const card=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(card,/captionLineBirths\.current,captionNow,3,6200/);
});
