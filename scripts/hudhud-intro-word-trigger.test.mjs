import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const scene=read("app/preview/shutdown/HudHudShutdownScene.tsx");
const css=read("app/preview/shutdown/shutdown-scene.css");
const auth=read("app/components/SearchAuthFlow.tsx");

test("first Stop right there card is visible while a word or tap initiates its narration",()=>{
 assert.match(scene,/headline:"Stop right there\."/);
 assert.match(scene,/useState\(false\);/);
 assert.match(scene,/const \[activated,setActivated\]=useState\(false\)/);
 assert.match(scene,/if\(!activated\|\|holdSpeech\)return/);
 assert.match(scene,/if\(!activated\|\|\(phase==="intro"&&narratedFirst\.current\)\)return/);
 assert.match(scene,/const beginPresentation=\(firstWords=""\)=>/);
 assert.match(scene,/narratedFirst\.current=true/);
 assert.match(scene,/setActivated\(true\)/);
 assert.match(scene,/narrate\(false\)/);
 assert.match(scene,/onClick=\{\(\)=>beginPresentation\(\)\}/);
 assert.match(scene,/ref=\{initialFocus\}/);
 assert.match(scene,/if\(!activated\)\{beginPresentation\(\);return\}/);
 assert.match(scene,/setActivated\(false\);setEntryWords\("")/);
});
test("dictation or a consented first speech result triggers at one word and exposes maximum three words",()=>{
 assert.match(scene,/const initialThreeWords=\(text:string\)=>text\.trim\(\)\.split/);
 assert.match(scene,/\.slice\(0,3\)\.join\(" "\)/);
 assert.match(scene,/const hasSpokenWord=\(text:string\)=>/);
 assert.match(scene,/SpeechRecognition\?:new\(\)=>IntroRecognizer/);
 assert.match(scene,/webkitSpeechRecognition\?:new\(\)=>IntroRecognizer/);
 assert.match(scene,/rec\.interimResults=true/);
 assert.match(scene,/onresult=event=>/);
 assert.match(scene,/if\(hasSpokenWord\(transcript\)\)beginPresentation\(transcript\)/);
 assert.match(scene,/onClick=\{startIntake\}/);
 assert.match(scene,/aria-pressed=\{entryListening==="listening"\}/);
 assert.match(scene,/onChange=\{event=>/);
 assert.match(scene,/if\(hasSpokenWord\(words\)\)beginPresentation\(words\)/);
 assert.match(scene,/aria-label="First recognized words"/);
 assert.match(scene,/window\.setTimeout\(\(\)=>setEntryWords\(" "\),3500\)|window\.setTimeout\(\(\)=>setEntryWords\(""\),3500\)/);
 assert.match(scene,/rec\.onresult=null;rec\.onerror=null;rec\.onend=null;rec\.abort\(\)/);
 assert.match(css,/\.hsEntryIntake\{/);
 assert.match(css,/\.hsEntryDictation input:focus-visible/);
});
test("ID recovery uses established secure reset process; Shahada is not identity proof",()=>{
 assert.match(scene,/Can't find your 1Muslim ID\?/);
 assert.match(scene,/const wantsAccountHelp=/);
 assert.match(scene,/if\(wantsAccountHelp\(firstWords\)\)setAccountHelp\(true\)/);
 assert.match(scene,/href="\/search\?auth=recover"/);
 assert.match(scene,/href="\/support"/);
 assert.match(scene,/sign-in required/);
 assert.match(scene,/I cannot identify you from a voice sample or Shahada alone/);
 assert.match(scene,/Your declaration does not replace secure account verification/);
 assert.match(scene,/No account lookup or support message has been sent yet/);
 assert.match(auth,/resetPasswordForEmail/);
 assert.match(auth,/\/api\/auth\/id-access/);
 assert.match(auth,/If this account exists, a password reset link/);
 assert.doesNotMatch(scene,/MediaRecorder|audio\/(?:webm|wav)|navigator\.mediaDevices\.getUserMedia|upload\(/);
 assert.match(css,/\.hsAccountHelp\{/);
});
