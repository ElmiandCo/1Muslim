import test from "node:test";
import assert from "node:assert/strict";
import {createHudHudExportClock} from "../app/search/hudhud-presentation-video-export.ts";

test("export clock detects frozen audio despite running context",()=>{
 const stalled=createHudHudExportClock(2,100);
 assert.equal(stalled(2,4099),false);
 assert.equal(stalled(2,4100),true);
});
test("actual audio advancement renews the watchdog independently of UI progress",()=>{
 const stalled=createHudHudExportClock(0,0);
 assert.equal(stalled(.2,3900),false);
 assert.equal(stalled(.2,7800),false);
 assert.equal(stalled(.3,7900),false);
 assert.equal(stalled(.3,11900),true);
});
