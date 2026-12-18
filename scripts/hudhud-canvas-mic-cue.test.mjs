import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("idle canvas uses real mic action and a four-second, nonblocking cue",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx"),cue=read("app/search/HudHudCanvasMicCue.tsx"),css=read("app/search/hudhud-canvas-mic-cue.css"),camera=read("app/search/hudhud-pane-camera.ts");
 assert.match(home,/if\(canCanvasMic&&!listening\)togglePanelMicrophone\(true\)/);
 assert.ok(home.includes("!privateConversation&&!inlineComposer?.active"));
 assert.ok(home.includes("data-idle-mic-canvas"));
 assert.ok(cue.includes("deadline.current??=Date.now()+4000"));
 assert.ok(cue.includes("setTimeout(dismiss,remaining)"));
 assert.ok(cue.includes('listening?"Listening…":"Tap anywhere to speak"'));
 assert.ok(!cue.includes("<button"));
 assert.ok(css.includes("pointer-events:none!important"));
 assert.ok(css.includes("background:none!important"));
 assert.ok(camera.includes(".shcMessengerComposer"));
 assert.ok(camera.includes(".shcCommandResizeHandle"));
 assert.ok(css.includes("prefers-reduced-motion:reduce"));
});


test("canvas completion predicate is initialized before eligibility and composer controls stay still",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx"),css=read("app/search/hudhud-canvas-mic-cue.css");
 const playing=home.indexOf("const playing=verseLookupKey"),completed=home.indexOf("const completed=!!line"),eligible=home.indexOf("const canCanvasMic=");
 assert.ok(playing>=0&&playing<completed&&completed<eligible);
 assert.equal(home.match(/const completed=!!line/g)?.length,1);
 assert.ok(home.includes('data-inline-compose={inlineComposer?.active?"true":undefined}'));
 assert.ok(css.includes('.shcVoiceFloat[data-inline-compose="true"]{animation:none!important;transform:none!important}'));
 assert.ok(!css.includes(".shcVoiceFloat{animation:none"));
});
