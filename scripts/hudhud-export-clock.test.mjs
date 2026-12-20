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

import {prepareHudHudExportVisuals,hudHudExportPlan} from "../app/search/hudhud-presentation-video-export.ts";
test("preflight lists restricted and inaccessible visuals and asks once",async()=>{
 const visuals=[{title:"Rights",note:"Image omitted: reuse rights unavailable."},{title:"Clip",note:"External video not included."},{title:"Offline",src:"https://example.org/offline.png"},{title:"Allowed",src:"https://example.org/allowed.png"},{title:"Reference",note:"Presentation reference"}];
 let prompt="",calls=0;
 const count=await prepareHudHudExportVisuals([{visuals}],new AbortController().signal,async src=>src.includes("allowed")?{}:null,()=>{},m=>{calls++;prompt=m;return true});
 assert.equal(count,3);assert.equal(calls,1);assert.match(prompt,/Rights.*reuse rights unavailable/);assert.match(prompt,/Clip.*External video not included/);assert.match(prompt,/Offline.*browser access unavailable/);assert.doesNotMatch(prompt,/Allowed|Reference/);
});
test("declined or absent confirmation fails closed; allowed visuals need no prompt",async()=>{
 const segment={visuals:[{title:"Clip",note:"External video not included."}]},signal=new AbortController().signal;
 await assert.rejects(prepareHudHudExportVisuals([segment],signal,async()=>null,()=>{},()=>false),{name:"AbortError"});
 await assert.rejects(prepareHudHudExportVisuals([segment],signal,async()=>null,()=>{}),{name:"AbortError"});
 assert.equal(await prepareHudHudExportVisuals([{visuals:[{title:"Allowed",src:"https://example.org/allowed.png"}]}],signal,async()=>({}),()=>{},()=>{throw Error("unexpected prompt")}),0);
});
test("cancelled preparation never prompts and missing photo source is an omission",async()=>{
 const controller=new AbortController();let prompts=0;
 await assert.rejects(prepareHudHudExportVisuals([{visuals:[{title:"Photo",src:"https://example.org/a.png"}]}],controller.signal,async()=>{controller.abort();return null},()=>{},()=>{prompts++;return true}),{name:"AbortError"});
 assert.equal(prompts,0);
 const p=hudHudExportPlan([{narration:"Real narration"}],[{id:"photo",sceneIndex:0,kind:"photo",title:"Missing",src:null}],[]);
 assert.match(p[0].visuals[0].note,/no permitted source available/);
});

// Exercise memory bounds and narration integrity in the existing CI presentation suite.
import "./hudhud-export-audio-body.test.mjs";
import "./hudhud-presentation-narration.test.mjs";

import "./hudhud-presentation-job.test.mjs";
