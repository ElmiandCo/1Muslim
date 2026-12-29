import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudGuestCleanCaption,hudHudGuestWaitCount,hudHudGuestSecondWaitParts,
 hudHudGuestPureStop,hudHudGuestCanSubmit} from "../app/lib/hudhud-guest-voice-caption.ts";
const file=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("only second recognized wait is red; first wait stays ordinary text",()=>{
 assert.deepEqual(hudHudGuestSecondWaitParts("wait"),{before:"wait",red:"",after:""});
 assert.deepEqual(hudHudGuestSecondWaitParts("wait wait"),{before:"wait ",red:"wait",after:""});
 assert.deepEqual(hudHudGuestSecondWaitParts("Wait. WAIT, please"),{before:"Wait. ",red:"WAIT",after:", please"});
 assert.equal(hudHudGuestWaitCount("Wait? wait."),2);
 assert.equal(hudHudGuestWaitCount("waiting for HudHud"),0);
});
test("interrupt commands are never submitted as a user AI question",()=>{
 for(const word of ["wait","Wait.","HudHud, wait","stop","pause","hold on"]){
  assert.equal(hudHudGuestPureStop(word),true,word);
  assert.equal(hudHudGuestCanSubmit(word),false,word);
 }
 assert.equal(hudHudGuestCanSubmit("Can I see photos of cats?"),true);
 assert.equal(hudHudGuestCanSubmit("Tell me about Surah 2 verse 153"),true);
 assert.equal(hudHudGuestCanSubmit(""),false);
 assert.equal(hudHudGuestCanSubmit("x ".repeat(201)),false);
});
test("visible transcript remains bounded without persisting or HTML rendering",()=>{
 assert.equal(hudHudGuestCleanCaption("  wait\n  wait "), "wait wait");
 assert.equal(hudHudGuestCleanCaption("a".repeat(1600)).length,1400);
 const hook=file("app/lib/use-hudhud-guest-voice-caption.ts");
 assert.match(hook,/rec\.interimResults=true/);
 assert.match(hook,/rec\.continuous=true/);
 assert.match(hook,/rec\.start\(\)/);
 assert.match(hook,/hudHudSoundsLikeOwnVoice/);
 assert.match(hook,/callbacks\.current\.onQuestion\(item\.query,item\.kind,item\.topic\)/);
 assert.match(hook,/hudHudSpeechDecision\(hudHudResolveSpokenFollowup\(fresh,context\.current\)\)/);
 assert.match(hook,/decision\.kind==="slide"/);
 assert.match(hook,/decision\.kind==="end"/);
 assert.match(hook,/callbacks\.current\.onStop\(\)/);
 assert.match(hook,/3900/);
 assert.match(hook,/hudHudVoiceSettledPlan\(full\)/);
 assert.match(hook,/unfinishedVoice\.current=full/);
 assert.match(hook,/smart\.silenceMs/);
 assert.doesNotMatch(hook,/localStorage|sessionStorage|MediaRecorder|getUserMedia|Blob\(/);
});
test("guest voice works in the same HudHud Command Center without a second text field",()=>{
 const home=file("app/search/SearchGuestHudHudHome.tsx");
 const card=file("app/search/SearchHudHudCardStack.tsx");
 assert.match(home,/<SearchHudHudCardStack line=\{line\} freeLimitReached=\{freeLimitReached\} privateConversation=\{isPersonalChat\} question=\{!isPersonalChat/);
 assert.match(home,/dictation\.caption\.secondWait/);
 assert.match(home,/liveTranscript=\{dictation\.caption\.visible\?dictation\.caption\.text:""\}/);
 // A shared gesture handler replaced the brittle inline callback. Validate the
 // wiring AND the original stop-before-toggle behavior, not its formatting.
 assert.ok(home.includes("const activateCommandMic=()=>{"));
 assert.ok(home.includes("if(welcomeActive||speaking||storyboard?.playing)stop();"));
 assert.ok(home.includes("dictation.ensureListening();"));
 assert.ok(home.includes("onCommandCenterTap={activateCommandMic}"));
 assert.ok(home.includes("onClick={activateCommandMic}"));
 assert.match(card,/hudHudGuestSecondWaitParts\(inlineVoiceText\)/);
 assert.doesNotMatch(home,/dsGuestLiveWords/);
 assert.match(home,/activeQuestion&&!isPersonalChat&&\(webData\?\.results\?\.length\|\|\(!thinking&&line\?\.content\)\)/);
 assert.match(home,/fetch\("\/api\/discover\/ask"/);
 assert.match(home,/void play\(next\)/);
 assert.doesNotMatch(home,/localStorage|MediaRecorder|captureStream|window\.location/);
 const css=file("app/search/hudhud-guest-live-voice.css");
 assert.doesNotMatch(css,/\.dsGuestHudHome \.dsGuestLiveWords/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});

test("guest Yes uses native recognizer on the original tap; No never opens a microphone",()=>{
 const landing=file("app/search/SearchGuestLanding.tsx");
 const guest=file("app/search/SearchGuestHudHudHome.tsx");
 const hook=file("app/lib/use-hudhud-guest-voice-caption.ts");
 assert.match(landing,/Yes, enable microphone/);
 assert.match(landing,/Not now, continue without microphone/);
 assert.match(landing,/registerMicDecline=\{registerMicDecline\}/);
 assert.match(guest,/dictation.active\?dictation.toggle:dictation.ensureListening/);
 assert.match(guest,/registerMicDecline\?\.\(dictation.deferPermission\)/);
 assert.match(hook,/startRecognition\(\); \/\/ iOS user activation stays inside the click handler/);
 assert.match(hook,/const deferPermission=useCallback/);
 assert.match(hook,/stopListening\(\);setPermissionResolved\(true\)/);
 assert.doesNotMatch(hook,/getUserMedia\(|MediaRecorder|localStorage|sessionStorage/);
});
