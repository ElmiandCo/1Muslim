import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("member and guest recognize visual confirmation BEFORE normal automatic search",()=>{
 const member=read("app/search/SearchMemberHome.tsx");
 const hook=read("app/lib/use-hudhud-guest-voice-caption.ts");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 for(const source of [member,hook]){
  assert.match(source,/hudHudVisualConfirmationProposal/);
  assert.match(source,/hudHudVisualConfirmationFollowup/);
  assert.match(source,/kind==="submit"/);
  assert.match(source,/kind==="cancel"/);
 }
 assert.match(member,/liveVoiceSubmit.current\(resolved.query,"hudhud",resolved.query\)/);
 assert.match(member,/visualConfirmation=\{visualConfirmation\}/);
 assert.match(hook,/callbacks.current.onQuestion\(answer.query,"search",answer.query\)/);
 assert.match(guest,/visualConfirmation=\{visualConfirmation\}/);
 assert.match(guest,/onVisualPrompt:prompt=>/);
 assert.doesNotMatch(hook,/localStorage|sessionStorage/);
});

test("Command Center renders in its original location with transparent speaker lines",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-transparent-command-captions.css");
 assert.match(stack,/shcRestoredCommandDock/);
 assert.match(stack,/shcVisualConfirmation/);
 assert.match(stack,/hudHudTwoWordCaption/);
 assert.match(stack,/shcSpokenPhrase/);
 assert.match(stack,/data-speech-retained/);
 assert.match(stack,/import "\.\/hudhud-transparent-command-captions.css"/);
 assert.match(css,/background:transparent!important/);
 assert.match(css,/color:#1169aa!important/);
 assert.match(css,/color:#136c46!important/);
 assert.match(css,/font-size:clamp\(27px,7\.2vw,36px\)!important/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/forced-colors:active/);
 assert.doesNotMatch(css,/\.shcTierButton|\.shcPhotoFloat|\.hldMedia/);
});
