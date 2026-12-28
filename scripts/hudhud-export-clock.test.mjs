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


test("original PCM playback separates EOF from the network watchdog and recognizes an already ended buffer",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../app/lib/hudhud-ai-voice-player.ts",import.meta.url),"utf8");
 const start=source.indexOf("   // EOF ends the network watchdog");
 const end=source.indexOf("   if(queued.length>=2)schedule",start);
 assert.ok(start>=0&&end>start);
 const eof=new Function("stallTimer","clearTimeout","epoch","turn","signal","started",source.slice(start,end)+"return {stallTimer};");
 const cleared=[];
 assert.deepEqual(eof(12,id=>cleared.push(id),1,1,{signal:{aborted:false}},true),{stallTimer:null});
 assert.deepEqual(cleared,[12]);
 assert.deepEqual(eof(null,()=>assert.fail("no timer"),1,1,{signal:{aborted:true}},true),{played:false,started:true});
 assert.deepEqual(eof(null,()=>assert.fail("no timer"),2,1,{signal:{aborted:false}},true),{played:false,started:true});
 const begin=source.indexOf("   const played=await new Promise<boolean>(resolve=>{");
 const finish=source.indexOf("   if(played&&firstAt!==null)",begin);
 assert.ok(begin>=0&&finish>begin);
 const body=source.slice(begin,finish).replace("new Promise<boolean>","new Promise").replace("(value:boolean)","(value)");
 const run=new Function("sources","finalSource","epoch","turn","nextAt","ctx","watchPlayback","settle","return (async()=>{"+body+"return played})()");
 const ended={addEventListener:()=>assert.fail("already ended")};
 const never=()=>assert.fail("already ended must not start watchdog");
 assert.equal(await run(new Set(),ended,1,1,20,{currentTime:21},never,null),true);
 assert.equal(await run(new Set(),ended,2,1,20,{currentTime:21},never,null),false);
 let fire,cleans=0;
 const active={addEventListener:(name,fn)=>{assert.equal(name,"ended");fire=fn}};
 const pending=run(new Set([active]),active,1,1,20,{currentTime:5},()=>()=>cleans++,null);
 fire();
 assert.equal(await pending,true);assert.equal(cleans,1);
});
