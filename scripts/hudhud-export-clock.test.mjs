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

import {beginHudHudExportShare} from "../app/search/hudhud-export-share.ts";

test("native export share dispatches the exact prepared file synchronously",async()=>{
 const file=new File(["fixture"],"presentation.mp4",{type:"video/mp4"});
 let called=false;
 const share=beginHudHudExportShare({canShare:data=>data.files[0]===file,share:data=>{called=true;assert.equal(data.files[0],file);return Promise.resolve()}},file);
 assert.equal(called,true);
 assert.equal(await share,"shared");
});
test("unsupported native share falls back to the existing download gesture",()=>{
 const file=new File(["fixture"],"presentation.mp4",{type:"video/mp4"});
 assert.equal(beginHudHudExportShare({},file),null);
 assert.equal(beginHudHudExportShare({canShare:()=>false,share:()=>{throw Error("must not call")}},file),null);
});
test("cancellation and failure preserve the verified file for retry",async()=>{
 const file=new File(["fixture"],"presentation.mp4",{type:"video/mp4"});
 assert.equal(await beginHudHudExportShare({canShare:()=>true,share:()=>Promise.reject(new DOMException("Cancelled","AbortError"))},file),"cancelled");
 assert.equal(await beginHudHudExportShare({canShare:()=>true,share:()=>Promise.reject(Error("Unavailable"))},file),"failed");
});
