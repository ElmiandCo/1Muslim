import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("the one original Command Center remains full-sized from idle to conversation",()=>{
 const jsx=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-transparent-command-captions.css");
 assert.match(jsx,/const dockedCommand=editorial&&!allowCardDrag/);
 assert.match(jsx,/className="shcRestoredCommandDock"/);
 assert.match(jsx,/aria-label="HudHud Command Center, spoken words and your microphone transcript"/);
 assert.match(jsx,/data-speech-retained/);
 assert.match(css,/height:max\(var\(--shc-command-height, 218px\), clamp\(355px,43svh,495px\)\)!important/);
 assert.match(css,/min-height:355px!important/);
 assert.match(css,/>\.shcVoiceEntrance\{/);
 assert.match(css,/position:relative!important;inset:auto!important/);
 assert.match(css,/flex:1 1 auto!important;min-height:0!important;max-height:100%!important/);
 assert.match(css,/overflow-x:hidden!important;overflow-y:auto!important/);
 assert.match(css,/transition:none!important/);
 assert.doesNotMatch(css,/\.shcTierButton\b|\.shcPhotoFloat\b|\.hldMedia\b/);
});

test("user and HudHud speakers show distinct color/alignment and word-fade behavior",()=>{
 const jsx=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-transparent-command-captions.css");
 assert.match(jsx,/hudHudMessengerCaptionWords\(inlineVoiceText,48\)/);
 assert.match(jsx,/className="shcInlineSpeech shcSpeakerUser" data-messenger-speaker="user"/);
 assert.match(jsx,/data-messenger-speaker="hudhud"/);
 assert.match(jsx,/className="shcMessengerWord"/);
 assert.match(jsx,/aria-label=\{inlineVoiceText\}/);
 assert.match(jsx,/aria-hidden="true"\>\{word\.text\}/);
 assert.match(css,/background:rgba\(35,137,221,\.075\)!important/);
 assert.match(css,/background:rgba\(33,148,83,\.055\)!important/);
 assert.match(css,/@keyframes shcMessengerWordTrail/);
 assert.match(css,/animation:shcMessengerWordTrail 5s/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/forced-colors:active/);
 // No extra recording, persistence, subscription, or browser permission.
 assert.doesNotMatch(jsx,/localStorage\.setItem\([^\n]*messenger|sessionStorage\.setItem\([^\n]*messenger/);
});
