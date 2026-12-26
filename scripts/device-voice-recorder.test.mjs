import {readFileSync} from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {createDeviceFilesOwnerGuard,createFilesViewLease} from "../app/drive/device-files-owner.mjs";
import {createDeviceVoiceRecorder,voiceFileExtension,VOICE_MAX_MS,VOICE_MAX_BYTES,canKeepDeviceRecording} from "../app/drive/device-voice-recorder.mjs";
function fixture({deferred=false,failPermission=false,mime="audio/mp4"}={}){
 let time=0,nextTimer=0,timers=new Map(),resolve;
 const tracks=[{stops:0,stop(){this.stops++}},{stops:0,stop(){this.stops++}}];
 const stream={getTracks:()=>tracks};
 const pending=new Promise(r=>{resolve=r});
 const states=[],takes=[];
 const recorder={state:"inactive",mimeType:mime,start(){this.state="recording"},pause(){this.state="paused"},resume(){this.state="recording"},stop(){this.state="inactive"},emit(data){this.ondataavailable?.({data})},ended(){this.onstop?.()}};
 const c=createDeviceVoiceRecorder({
  requestStream:()=>failPermission?Promise.reject(Error("denied")):deferred?pending:Promise.resolve(stream),
  makeRecorder:()=>recorder,onState:s=>states.push(s),onTake:t=>takes.push(t),now:()=>time,
  schedule:(fn,ms)=>{const id=++nextTimer;timers.set(id,{fn,ms});return id},unschedule:id=>timers.delete(id)
 });
 return {c,tracks,stream,recorder,states,takes,timers,resolve,advance(t){time=t;const scheduled=[...timers];for(const [id,{fn}] of scheduled){if(timers.delete(id))fn()}},phase:()=>states.at(-1)?.phase};
}
test("normal recording, pause/resume, real final bytes and immediate mic release",async()=>{
 const f=fixture();assert.equal(await f.c.start(),true);assert.equal(f.phase(),"recording");
 assert.equal(await f.c.start(),false);
 f.recorder.emit(new Blob(["first"],{type:"audio/mp4"}));f.c.pause();assert.equal(f.phase(),"paused");assert.equal(f.recorder.state,"paused");
 f.c.resume();assert.equal(f.phase(),"recording");assert.equal(f.recorder.state,"recording");
 f.c.stop();assert.equal(f.phase(),"finishing");assert.ok(f.tracks.every(t=>t.stops>0));
 f.recorder.emit(new Blob(["last"],{type:"audio/mp4"}));f.recorder.ended();
 assert.equal(f.phase(),"ready");assert.equal(f.takes.length,1);assert.equal(await f.takes[0].blob.text(),"firstlast");assert.equal(f.takes[0].extension,"m4a");assert.equal(f.timers.size,0);
});
test("cancel during permission closes every late track and never publishes a take",async()=>{
 const f=fixture({deferred:true});const start=f.c.start();assert.equal(f.phase(),"requesting");f.c.cancel();f.resolve(f.stream);
 assert.equal(await start,false);assert.equal(f.phase(),"idle");assert.ok(f.tracks.every(t=>t.stops===1));assert.equal(f.takes.length,0);
});
test("dispose during permission invalidates late callbacks without state writes",async()=>{
 const f=fixture({deferred:true});const start=f.c.start();const count=f.states.length;f.c.dispose();f.resolve(f.stream);assert.equal(await start,false);assert.equal(f.states.length,count);assert.ok(f.tracks.every(t=>t.stops===1));
});
test("permission rejection is retryable, no fake audio",async()=>{
 const f=fixture({failPermission:true});assert.equal(await f.c.start(),false);assert.equal(f.phase(),"error");assert.equal(f.takes.length,0);f.c.cancel();assert.equal(f.phase(),"idle");
});
test("time cap stops a paused take and releases the microphone",async()=>{
 const f=fixture();await f.c.start();f.c.pause();f.advance(VOICE_MAX_MS);assert.equal(f.phase(),"finishing");assert.ok(f.tracks.every(t=>t.stops>0));f.recorder.ended();assert.equal(f.phase(),"error");assert.equal(f.takes.length,0);
});
test("oversized input cancels and discards rather than producing a corrupt file",async()=>{
 const f=fixture();await f.c.start();f.recorder.emit({size:VOICE_MAX_BYTES+1,type:"audio/mp4"});assert.equal(f.phase(),"error");assert.ok(f.tracks.every(t=>t.stops>0));f.recorder.ended();assert.equal(f.takes.length,0);
});
test("a missing final stop callback cannot leave a stuck recorder",async()=>{
 const f=fixture();await f.c.start();f.c.stop();f.advance(5000);assert.equal(f.phase(),"error");assert.equal(f.timers.size,0);assert.equal(f.takes.length,0);
});
test("cancel invalidates captured late events from the old attempt",async()=>{
 const f=fixture();await f.c.start();const old=f.recorder.onstop;f.c.cancel();old();assert.equal(f.phase(),"idle");assert.equal(f.takes.length,0);assert.ok(f.tracks.every(t=>t.stops>0));
});
test("unsupported and empty payloads never claim success; extensions follow actual MIME",async()=>{
 const f=fixture({mime:"video/mp4"});await f.c.start();f.recorder.emit(new Blob(["x"],{type:"video/mp4"}));f.c.stop();f.recorder.ended();assert.equal(f.phase(),"error");assert.equal(f.takes.length,0);
 assert.equal(voiceFileExtension("audio/webm;codecs=opus"),"webm");assert.equal(voiceFileExtension("audio/mp4"),"m4a");assert.equal(voiceFileExtension("audio/ogg; codecs=opus"),"ogg");assert.equal(voiceFileExtension("application/pdf"),null);
});

test("Files denies guests and anonymous users, retains member-only local tools",()=>{
 const proxy=readFileSync(new URL("../utils/supabase/proxy.ts",import.meta.url),"utf8");
 const route=readFileSync(new URL("../app/drive/page.tsx",import.meta.url),"utf8");
 const workspace=readFileSync(new URL("../app/drive/FilesWorkspace.tsx",import.meta.url),"utf8");
 const publicPath=proxy.match(/const publicPath=([\s\S]*?);\s*if\(publicPath\)/)?.[1];
 const guestAllowed=proxy.match(/const guestAllowed = ([\s\S]*?);\s*if \(!guestAllowed\)/)?.[1];
 assert.ok(publicPath&&guestAllowed);
 assert.doesNotMatch(publicPath+guestAllowed,/\/drive|deviceFilesPage/);
 assert.match(proxy,/if \(!guestAllowed\)[\s\S]*?supabase\.auth\.getUser/);
 assert.match(route,/await db\.auth\.getUser\(\)/);
 assert.match(route,/if\(error\|\|!user\|\|user\.is_anonymous\)redirect\("\/auth\?next=%2Fdrive"\)/);
 assert.match(route,/<FilesWorkspace key=\{user\.id\} ownerId=\{user\.id\}\/>/);
 assert.doesNotMatch(route,/DriveFolderBrowser/);
 assert.doesNotMatch(workspace,/\/api\/drive\/|DriveFolderBrowser|localStorage|sessionStorage/);
});

test("member Files owner guard rejects late verification after logout",()=>{
 const states=[],events=[];const g=createDeviceFilesOwnerGuard("owner",s=>states.push(s),()=>events.push("stop"));
 const t=g.begin();g.observe("SIGNED_OUT",null);g.resolve(t,{id:"owner"});
 assert.deepEqual(states.at(-1),{phase:"revoked",opened:false});assert.equal(events.length,1);assert.equal(g.begin(),null);
});
test("same owner verification keeps the session mounted but hidden; stale responses cannot reveal it",()=>{
 const states=[],events=[];const g=createDeviceFilesOwnerGuard("owner",s=>states.push(s),()=>events.push("stop"));
 g.resolve(g.begin(),{id:"owner"});assert.deepEqual(states.at(-1),{phase:"ready",opened:true});
 const old=g.begin(),fresh=g.begin();assert.deepEqual(states.at(-1),{phase:"checking",opened:true});
 g.resolve(old,{id:"owner"});assert.equal(states.at(-1).phase,"checking");
 g.resolve(fresh,{id:"owner"});assert.equal(states.at(-1).phase,"ready");assert.equal(events.length,0);
});
test("account switch, anonymous session and failed verification revoke once; disposed guards are silent",()=>{
 for(const user of [{id:"different"},{id:"owner",is_anonymous:true},null]){
  const states=[],events=[];const g=createDeviceFilesOwnerGuard("owner",s=>states.push(s),()=>events.push("stop"));
  g.resolve(g.begin(),{id:"owner"});g.observe("SIGNED_IN",user);g.observe("SIGNED_OUT",null);
  assert.deepEqual(states.at(-1),{phase:"revoked",opened:false});assert.equal(events.length,1);
 }
 const states=[],events=[];const g=createDeviceFilesOwnerGuard("owner",s=>states.push(s),()=>events.push("stop"));
 g.resolve(g.begin(),null);assert.equal(states.at(-1).phase,"revoked");
 const h=createDeviceFilesOwnerGuard("owner",s=>states.push(s),()=>events.push("stop"));const t=h.begin();h.dispose();const n=states.length;h.resolve(t,{id:"owner"});h.observe("SIGNED_OUT",null);assert.equal(states.length,n);
});

test("mounted Files boundary verifies owner and stops recorder on revocation",()=>{
 const route=readFileSync(new URL("../app/drive/page.tsx",import.meta.url),"utf8");
 const boundary=readFileSync(new URL("../app/drive/DeviceFilesOwnerBoundary.tsx",import.meta.url),"utf8");
 const recorder=readFileSync(new URL("../app/drive/DeviceVoiceRecorder.tsx",import.meta.url),"utf8");
 assert.match(route,/<DeviceFilesOwnerBoundary key=\{user.id\} ownerId=\{user.id\}>/);
 assert.match(boundary,/auth\.onAuthStateChange/);assert.match(boundary,/auth\.getUser\(\)/);
 assert.match(boundary,/access\.phase==="revoked"\)return/);assert.match(boundary,/hidden=\{access.phase!=="ready"\}/);
 assert.match(recorder,/addEventListener\(DEVICE_FILES_REVOKED_EVENT,hide\)/);
 assert.match(recorder,/removeEventListener\(DEVICE_FILES_REVOKED_EVENT,hide\)/);
});

test("cloud view lease rejects out-of-order preview, logout and stale remount completions",()=>{
 const lease=createFilesViewLease("owner");
 assert.equal(lease.begin(),null);lease.activate();
 const a=lease.begin(),first=lease.startPreview(),second=lease.startPreview();
 assert.equal(lease.current(a),true);assert.equal(lease.previewCurrent(first),false);assert.equal(lease.previewCurrent(second),true);
 lease.clearPreview();assert.equal(lease.previewCurrent(second),false);
 const third=lease.startPreview();lease.revoke();
 assert.equal(lease.current(a),false);assert.equal(lease.previewCurrent(third),false);
 lease.activate();assert.equal(lease.current(a),false);assert.equal(lease.previewCurrent(third),false);
 assert.equal(lease.owns({id:"owner"}),true);assert.equal(lease.owns({id:"other"}),false);assert.equal(lease.owns({id:"owner",is_anonymous:true}),false);
});
test("mounted cloud workspace keeps existing storage separate from device-only recording",()=>{
 const workspace=readFileSync(new URL("../app/drive/FilesWorkspace.tsx",import.meta.url),"utf8");
 assert.match(workspace,/\.eq\("owner_id",ownerId\)/);
 assert.match(workspace,/createSignedUrl\(item\.storage_path,60\)/);
 assert.match(workspace,/previewView\.current===view&&lease\.previewCurrent\(view\.ticket\)/);
 assert.match(workspace,/addEventListener\(DEVICE_FILES_REVOKED_EVENT,clearPrivateView\)/);
 assert.match(workspace,/DeviceVoiceRecorder onAdd=\{addRecording\}/);
 const local=workspace.match(/function addRecording\([\s\S]*?\n }/)?.[0]??"";
 assert.match(local,/URL\.createObjectURL/);assert.doesNotMatch(local,/\.upload\(|\.insert\(|addFiles\(/);
 assert.match(workspace,/aria-label="Recordings on this device"/);
 assert.match(workspace,/onClick=\{\(\)=>void downloadSelected\(active\)\}/);
});

test("device recording gallery enforces count, per-file and total byte limits",()=>{
 const mb=1024*1024,full=[16*mb,16*mb,16*mb];
 assert.equal(canKeepDeviceRecording([],16*mb),true);
 assert.equal(canKeepDeviceRecording(full,2*mb),true);
 assert.equal(canKeepDeviceRecording(full,2*mb+1),false);
 assert.equal(canKeepDeviceRecording(full,16*mb),false);
 assert.equal(canKeepDeviceRecording(full.slice(1),16*mb),true);
 assert.equal(canKeepDeviceRecording(Array(29).fill(1),1),true);
 assert.equal(canKeepDeviceRecording(Array(30).fill(1),1),false);
 for(const invalid of [0,-1,NaN,Infinity,16*mb+1])assert.equal(canKeepDeviceRecording([],invalid),false);
 assert.equal(canKeepDeviceRecording([Infinity],1),false);
 const workspace=readFileSync(new URL("../app/drive/FilesWorkspace.tsx",import.meta.url),"utf8");
 const add=workspace.match(/function addRecording\([\s\S]*?\n }/)?.[0]??"";
 assert.match(add,/canKeepDeviceRecording\(localRef\.current\.map\(entry=>entry\.file\.size\),file\.size\)/);
 assert.ok(add.indexOf("canKeepDeviceRecording")<add.indexOf("URL.createObjectURL"));
});

test("cancel and restart cannot open a second unresolved browser microphone request",async()=>{
 const f=fixture({deferred:true});const first=f.c.start();f.c.cancel();
 assert.equal(await f.c.start(),false);assert.equal(f.phase(),"error");
 assert.match(f.states.at(-1).error,/previous microphone request/);
 f.resolve(f.stream);assert.equal(await first,false);assert.ok(f.tracks.every(t=>t.stops===1));
 assert.equal(await f.c.start(),true);assert.equal(f.phase(),"recording");f.c.cancel();
});
test("an unmounted recorder retains its pending permission lease until the browser settles",async()=>{
 const old=fixture({deferred:true}),fresh=fixture();const first=old.c.start();old.c.dispose();
 assert.equal(await fresh.c.start(),false);assert.equal(fresh.phase(),"error");
 assert.ok(fresh.tracks.every(t=>t.stops===0));old.resolve(old.stream);
 assert.equal(await first,false);assert.ok(old.tracks.every(t=>t.stops===1));
 assert.equal(await fresh.c.start(),true);fresh.c.cancel();
});


test("private preview renewal and download remain selected-owner scoped",()=>{
 const workspace=readFileSync(new URL("../app/drive/FilesWorkspace.tsx",import.meta.url),"utf8");
 assert.match(workspace,/lease\.clearPreview\(\);previewView\.current=null/);
 assert.match(workspace,/!viewCurrent\(view\)\|\|!await verifyOwner\(ticket\.generation\)\|\|!viewCurrent\(view\)/);
 assert.match(workspace,/createSignedUrl\(item\.storage_path,60,download\?\{download:item\.name\}:undefined\)/);
 assert.match(workspace,/if\(!viewCurrent\(view\)\)return null/);
 assert.match(workspace,/view\.url!==failedUrl/);
 assert.match(workspace,/if\(view\.renewed\)\{setNotice/);
 assert.match(workspace,/view\.renewed=true;void loadSelected\(view\)/);
 assert.equal((workspace.match(/onError=\{\(\)=>renewMedia\(active,preview\)\}/g)||[]).length,3);
 assert.match(workspace,/view\.downloading\|\|!viewCurrent\(view\)/);
 assert.match(workspace,/const url=await signSelected\(view,true\);\s*if\(!viewCurrent\(view\)\)return/);
 assert.match(workspace,/link\.download=item\.name;link\.rel="noreferrer"/);
 assert.match(workspace,/try\{link\.click\(\)\}finally\{link\.remove\(\)\}/);
 assert.doesNotMatch(workspace,/href=\{preview\}/);
});
