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


test("retired narration requests cannot attach a PCM graph or erase a newer playback stop hook",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../app/lib/hudhud-ai-voice-player.ts",import.meta.url),"utf8");
 const pcmStart=source.indexOf("   const response=await postVoice(text,signal.signal,true);");
 const pcmEnd=source.indexOf("   if(!response.ok",pcmStart);
 const readStart=source.indexOf("    const {value,done}=await reader.read();");
 const readEnd=source.indexOf("    if(done)break;",readStart);
 const mp3Start=source.indexOf("   });",source.indexOf("    if(!playbackPaused)void player.play()"))+6;
 const mp3End=source.indexOf("   if(played&&heardAudio",mp3Start);
 assert.ok(pcmStart>=0&&pcmEnd>pcmStart&&readStart>=0&&readEnd>readStart&&mp3End>mp3Start);
 const afterFetch=new Function("postVoice","signal","epoch","turn","started","text","return (async()=>{"+source.slice(pcmStart,pcmEnd)+"return 'attach'})()");
 const afterRead=new Function("reader","signal","epoch","turn","started","return (async()=>{"+source.slice(readStart,readEnd)+"return 'schedule'})()");
 const signal={signal:{aborted:false}};
 const aborted={signal:{aborted:true}};
 for(const [fn,provider,allowed] of [[afterFetch,async()=>({}),"attach"],[afterRead,{read:async()=>({done:false,value:new Uint8Array(2)})},"schedule"]]){
  assert.equal(await fn(provider,signal,2,2,true,"fixture"),allowed);
  assert.deepEqual(await fn(provider,signal,3,2,true,"fixture"),{played:false,started:true});
  assert.deepEqual(await fn(provider,aborted,2,2,true,"fixture"),{played:false,started:true});
 }
 const next=()=>{};
 const afterMp3=new Function("epoch","turn","signal","settle","return (()=>{"+source.slice(mp3Start,mp3End)+"return settle})()");
 assert.equal(afterMp3(3,2,signal,next),false);
 assert.equal(afterMp3(2,2,aborted,next),false);
 assert.equal(afterMp3(2,2,signal,next),next);
 const begin=source.indexOf("    const finish=(success:boolean)=>{");
 const end=source.indexOf("    settle=finish;",begin);
 assert.ok(begin>=0&&end>begin);
 const finishBody=source.slice(begin,end).replace("(success:boolean)","(success)");
 const finishMp3=new Function("settle","next","let finished=false,cancelStart=null,progressTimer=null;const player={pause(){}};let result;const resolve=v=>result=v;"+finishBody+"settle=finish;if(next)settle=next;finish(false);return {settle,result}");
 assert.deepEqual(finishMp3(null,null),{settle:null,result:false});
 assert.deepEqual(finishMp3(null,next),{settle:next,result:false});
});


test("original encoded narration requires real media completion, never the last 40ms shortcut",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../app/lib/hudhud-ai-voice-player.ts",import.meta.url),"utf8");
 const start=source.indexOf("if(player.ended||");
 const end=source.indexOf("if(at>lastPosition",start);
 assert.ok(start>=0&&end>start);
 const check=new Function("player","at","finish","heardAudio","epoch","turn","signal",source.slice(start,end));
 const signal={signal:{aborted:false}};
 const outcomes=[];const finish=value=>outcomes.push(value);
 check({ended:false,duration:5},4.97,finish,true,1,1,signal);
 assert.deepEqual(outcomes,[]);
 check({ended:false,duration:5},5,finish,true,1,1,signal);
 assert.deepEqual(outcomes,[true]);
 check({ended:true,duration:5},5,finish,false,1,1,signal);
 check({ended:true,duration:5},5,finish,true,2,1,signal);
 check({ended:true,duration:5},5,finish,true,1,1,{signal:{aborted:true}});
 assert.deepEqual(outcomes,[true,false,false,false]);
 const handler=source.match(/player\.onended=\(\)=>finish\(([^\n]+?)\);player\.onerror/);
 assert.ok(handler);
 const ended=new Function("finish","heardAudio","epoch","turn","signal","finish("+handler[1]+")");
 const results=[];ended(v=>results.push(v),true,1,1,signal);ended(v=>results.push(v),false,1,1,signal);ended(v=>results.push(v),true,2,1,signal);
 assert.deepEqual(results,[true,false,false]);
});

test("original PCM progress cannot outrun scheduled samples or advance paused and retired turns",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../app/lib/hudhud-ai-voice-player.ts",import.meta.url),"utf8");
 const begin=source.indexOf("      if(epoch!==turn||firstAt===null");
 const end=source.indexOf("     },180);",begin);
 assert.ok(begin>=0&&end>begin);
 const progress=new Function("epoch","turn","firstAt","signal","playbackPaused","events","ctx","nextAt","streamComplete",source.slice(begin,end));
 const check=(at,{epoch=1,aborted=false,paused=false,complete=false,first=10,end=12}={})=>{
  const calls=[];progress(epoch,1,first,{signal:{aborted}},paused,{onProgress:(...v)=>calls.push(v)},{currentTime:at},end,complete);return calls;
 };
 assert.deepEqual(check(9),[[0,null]]);
 assert.deepEqual(check(11),[[1000,null]]);
 assert.deepEqual(check(15),[[2000,null]]);
 assert.deepEqual(check(15,{complete:true}),[[2000,2000]]);
 assert.deepEqual(check(16,{end:17}),[[6000,null]]);
 assert.deepEqual(check(11,{paused:true}),[]);
 assert.deepEqual(check(11,{aborted:true}),[]);
 assert.deepEqual(check(11,{epoch:2}),[]);
 assert.deepEqual(check(11,{first:null}),[]);
});

test("original narration completion never publishes a retired PCM clock or reports success after callback cancellation",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../app/lib/hudhud-ai-voice-player.ts",import.meta.url),"utf8");
 const begin=source.indexOf("   if(played&&firstAt!==null){");
 const end=source.indexOf("  }catch{return {played:false,started}}",begin);
 const mp3Begin=source.indexOf("   if(played&&heardAudio&&Number.isFinite(player.duration)");
 const mp3End=source.indexOf("  }catch{return epoch===turn",mp3Begin);
 assert.ok(begin>=0&&end>begin&&mp3Begin>=0&&mp3End>mp3Begin);
 const check=async(mode,{retired=false,aborted=false,callerAborted=false,cancelAt="",played=true}={})=>{
  const body=mode==="pcm"?source.slice(begin,end):source.slice(mp3Begin,mp3End).replace("const original:HudHudOriginalAudio","const original");
  const run=new Function("retired","aborted","callerAborted","cancelAt","played",`return (async()=>{
   let epoch=retired?2:1;const turn=1,started=true,heardAudio=true,firstAt=10,nextAt=12;
   const signal={signal:{aborted}},player={duration:2},bytes={size:2},ORIGINAL_AUDIO_LIMIT=8000000,captured=[{startMs:0,bytes}];
   let progress=0,captures=0;
   const events={signal:{aborted:callerAborted},onProgress(){progress++;if(cancelAt==="progress")epoch++},onOriginalAudio(){captures++;if(cancelAt==="capture")epoch++}};
   const emitOriginalAudio=(event,original)=>{if(!event.signal.aborted)event.onOriginalAudio(original)};
   const nativeSpeak=()=>{throw Error("unexpected fallback")};
   const result=await (async()=>{${body}})();
   return {played:typeof result==="boolean"?result:result.played,progress,captures};
  })()`);
  return run(retired,aborted,callerAborted,cancelAt,played);
 };
 assert.deepEqual(await check("pcm"),{played:true,progress:1,captures:1});
 assert.deepEqual(await check("pcm",{retired:true}),{played:false,progress:0,captures:0});
 assert.deepEqual(await check("pcm",{aborted:true}),{played:false,progress:0,captures:0});
 assert.deepEqual(await check("pcm",{callerAborted:true}),{played:false,progress:0,captures:0});
 assert.deepEqual(await check("pcm",{cancelAt:"progress"}),{played:false,progress:1,captures:0});
 assert.deepEqual(await check("pcm",{cancelAt:"capture"}),{played:false,progress:1,captures:1});
 assert.deepEqual(await check("pcm",{played:false}),{played:false,progress:0,captures:0});
 assert.deepEqual(await check("mp3"),{played:true,progress:1,captures:1});
 assert.deepEqual(await check("mp3",{cancelAt:"progress"}),{played:false,progress:1,captures:0});
 assert.deepEqual(await check("mp3",{cancelAt:"capture"}),{played:false,progress:1,captures:1});
});
