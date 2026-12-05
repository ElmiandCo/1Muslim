import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const card=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
const svg=readFileSync(new URL("../app/search/HudHudTapStateIcon.tsx",import.meta.url),"utf8");
const css=readFileSync(new URL("../app/search/hudhud-tap-confirmation.css",import.meta.url),"utf8");

test("photo still invokes existing sound preference and feedback uses an inline SVG, not an emoji",()=>{
 assert.match(card,/const togglePhotoSpeaker=\(\)=>\{/);
 assert.match(card,/if\(onSpeakerToggle\)onSpeakerToggle\(\)/);
 assert.match(card,/setSpeakerTapEpoch\(epoch=>epoch\+1\)/);
 assert.match(card,/kind="speaker" enabled=\{speakerTapNotice==="Speaker on\."\}/);
 assert.match(svg,/kind==="speaker"/);
 assert.match(svg,/3 3 21 21/);
});
test("Command Center keeps existing mic toggle and confirms only actual on-off state",()=>{
 assert.match(card,/if\(listening\)\{announceMic\("Mic on"\);return;/);
 assert.match(card,/expectedMicState\.current=!listening/);
 assert.match(card,/onClick=\{event=>\{[\s\S]*?togglePanelMicrophone\(true\)/);
 assert.match(card,/kind="microphone" enabled=\{micTapNotice==="Mic on"\}/);
 assert.match(card,/micTapNotice!=="Mic on"&&micTapNotice!=="Mic off"/);
 assert.match(card,/Microphone not active\. Check browser permission/);
});
test("tap feedback is small, animated for one second, reduced-motion friendly and does not intercept touch",()=>{
 assert.match(css,/width:54px;height:54px/);
 assert.match(css,/pointer-events:none!important/);
 assert.match(css,/1000ms cubic-bezier/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
