import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("the entire existing HudHud Command Center activates the same mic from a tap",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 assert.match(card,/onCommandCenterTap\?:\(\)=>void/);
 assert.match(card,/className="shcVoiceFloat" data-tap-to-speak=/);
 assert.match(card,/role=\{onCommandCenterTap\|\|onMessengerMicrophone\?"group":undefined\}/);
 assert.match(card,/onClick=\{event=>\{/);
 assert.match(card,/if\(!\(onMessengerMicrophone\|\|onCommandCenterTap\)\)return/);
 assert.match(card,/target\.closest\("button,a,input,textarea,select,summary,\[contenteditable=true\],\.shcSpeechHistory,\.shcMessengerComposer,\.shcCommandResizeHandle"\)/);
 assert.match(card,/event\.key==="Enter"\|\|event\.key===" "/);
 assert.match(member,/onCommandCenterTap=\{\(\)=>\{/);
 assert.match(member,/stopAudio\(\);toggleMic\(\)/);
 assert.match(member,/const startRecognition=\(fromTap=false\)=>/);
 assert.match(member,/startRecognition\(true\)/);
 assert.match(member,/\(!fromTap&&paused\)/); // Explicit user tap resumes a previously paused mic.
 assert.match(guest,/onCommandCenterTap=\{\(\)=>\{if\(speaking\|\|storyboard\?\.playing\)stop\(\);if\(!dictation\.active\)dictation\.toggle\(\)\}\}/);
 assert.match(guest,/onIdlePhotoQuery=/);
});
test("recognized user words and HudHud narration keep separate colors inside the one docked Command Center",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const css=read("app/search/search-hudhud-cards.css");
 assert.match(card,/const interimWords=liveTranscript\.trim\(\)/);
 assert.match(card,/const showInlineVoice=/);
 assert.match(card,/const inlineVoiceText=interimWords\|\|retainedUserWords\|\|/);
 assert.match(card,/showInlineVoice&&liveTopWords\.length>0&&<div className="shcInlineSpeech shcSpeakerUser"/);
 assert.match(card,/hudHudUnexpiredTopWords\(userWordTrail,topWordFirstSeen\.current,now\)/);
 assert.match(card,/const voiceCard=\(/);
 assert.match(card,/shcRestoredCommandDock/);
 assert.match(card,/liveSecondWait\?hudHudGuestSecondWaitParts\(inlineVoiceText\)/);
 assert.match(card,/const idleCommand=commandCenter&&!hasReply/);
 assert.doesNotMatch(card,/shcSpeechTether/);
 assert.doesNotMatch(guest,/dsGuestLiveWords/);
 assert.match(css,/\.shcVoiceFloat\[data-tap-to-speak="true"\]/);
 assert.match(css,/\.shcInlineSpeech p/);
 assert.doesNotMatch(css,/\.shcSpeechTether/);
});
test("existing narration controls, pricing, resizing and scroll remain separate from the mic tap",()=>{
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 assert.match(card,/onWheel=\{readerInteracted\}/);
 assert.match(card,/onTouchStart=\{event=>\{readerInteracted\(\)/);
 assert.match(card,/onPointerDown=\{readerInteracted\}/);
 assert.match(card,/onKeyDown=\{event=>\{/);
 assert.match(card,/className="shcNarrationControl"/);
 assert.match(card,/className="shcCommandResizeHandle"/);
 assert.match(card,/className="shcTierChooser"/);
 assert.match(card,/className="shcInlineSpeechLabel"/);
 assert.match(guest,/dictation\.caption\.secondWait/);
 assert.match(guest,/role="group" aria-label="HudHud live speech input"/);
});
