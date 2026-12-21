import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("consented HudHud AI says a single short salam before opening listening",()=>{
 const page=read("app/hudhud/page.tsx");
 assert.match(page,/const firstConsentGreeting=useRef\(false\)/);
 assert.match(page,/micAccess!=="granted"\|\|!autoListening/);
 assert.match(page,/firstConsentGreeting\.current=true/);
 assert.match(page,/player\.play\("Assalamu alaikum\."\)/);
 assert.match(page,/setSpeechPending\(true\)/);
 assert.match(page,/setSpeechPending\(false\)/);
 assert.match(page,/if\(!readAloud\|\|!hudHudVoiceEnabled\(\)\)return/);
});
test("live speech uses the actual HudHud keyboard, corrections appear before final and recognizer is reused",()=>{
 const page=read("app/hudhud/page.tsx");
 const recognizer=page.slice(page.indexOf('const startVoice=useCallback('),page.indexOf('const close=()=>{'));
 assert.match(recognizer,/rec\.interimResults=true;rec\.continuous=true/);
 assert.match(recognizer,/const fresh=total\.startsWith\(consumed\)/);
 assert.match(recognizer,/setDraft\(hudHudVoiceSearchQuery\(normalized\)\)/);
 assert.match(recognizer,/setLiveTranscript\(fresh\)/);
 assert.match(recognizer,/consumed=snapshot/);
 assert.match(recognizer,/deliver\(completedWords\)/);
 assert.doesNotMatch(recognizer.replace(/\/\/[^\n]*/g,""),/rec\.stop\(\)/);
 assert.match(page,/useLayoutEffect\(\(\)=>\{/);
 assert.match(page,/hudHudComposerHeight\(contentHeight/);
});
test("Search Home displays interim words live and keeps the same green person / blue HudHud Command Center",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-live-words.css");
 assert.match(home,/setSearch\(correctedPreview\)/);
 assert.match(home,/setLiveTranscript\(spoken\)/);
 assert.match(home,/data-capture=\{listening\?"live":"ready"\}/);
 assert.match(home,/else if\(!welcomed.current&&!landingVoiceInterrupted.current\)greet\(true\);/);
 assert.match(card,/shcInlineSpeech shcSpeakerUser/);
 assert.match(card,/shcLiveNarratedText/);
 assert.match(css,/shcInlineSpeech\.shcSpeakerUser/);
 assert.match(css,/color:#147951!important/);
 assert.match(css,/\.shcLiveNarratedText\{/);
 assert.match(css,/color:#236a98!important/);
 assert.doesNotMatch(css,/\.shcTierChooser/);
});
test("microphone status does not blink even when browser reconnects; user control stays available",()=>{
 const home=read("app/search/search-member-home.css");
 const hudhud=read("app/hudhud/hudhud-immersive.css");
 const page=read("app/search/SearchMemberHome.tsx");
 assert.match(home,/smhVoiceLineListening \.smhListening i\{\s*animation:none!important/);
 assert.match(hudhud,/\.hudListeningStatus i\{\s*animation:none!important/);
 assert.match(page,/onClick=\{toggleMic\}/);
 assert.match(page,/aria-label=\{listening\?"HudHud microphone is listening":"HudHud microphone is ready and reconnecting silently"\}/);
});
