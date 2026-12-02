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
 assert.equal(hudHudGuestCleanCaption("a".repeat(800)).length,500);
 const hook=file("app/lib/use-hudhud-guest-voice-caption.ts");
 assert.match(hook,/rec\.interimResults=true/);
 assert.match(hook,/rec\.continuous=true/);
 assert.match(hook,/rec\.start\(\)/);
 assert.match(hook,/hudHudSoundsLikeOwnVoice/);
 assert.match(hook,/hudHudResolveVoiceQuery\(utterance/);
  assert.match(hook,/callbacks\.current\.onQuestion\(decision\.query\)/);
  assert.doesNotMatch(hook,/onQuestion\(final\)/);
 assert.match(hook,/hudHudGuestPureStop/);
 assert.match(hook,/callbacks\.current\.onStop\(\)/);
 assert.match(hook,/3900/);
 assert.doesNotMatch(hook,/localStorage|sessionStorage|MediaRecorder|getUserMedia|Blob\(/);
});
test("guest Home uses original cards, source answer and existing image search unchanged",()=>{
 const home=file("app/search/SearchGuestHudHudHome.tsx");
 assert.match(home,/<SearchHudHudCardStack line=\{line\} question=\{activeQuestion\}/);
 assert.match(home,/role="group" aria-label="HudHud live speech input"/);
 assert.match(home,/dictation\.caption\.secondWait/);
 assert.match(home,/dsGuestLiveWords/);
 assert.match(home,/activeQuestion&&webData\?\.results\?\.length/);
 assert.match(home,/fetch\("\/api\/discover\/ask"/);
 assert.match(home,/void play\(next\)/);
 assert.doesNotMatch(home,/localStorage|MediaRecorder|captureStream|window\.location/);
 const css=file("app/search/hudhud-guest-live-voice.css");
 assert.match(css,/\.dsGuestHudHome \.dsGuestLiveWords\.isVisible/);
 assert.match(css,/opacity 1\.1s ease-out/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
