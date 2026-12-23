import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createPrivateFileHandoff,createPrivateVisualRequest,createPrivateVisualSubmission,privateVisualPayload,visualFileAllowed,PRIVATE_FILE_HANDOFF_TTL} from "../app/lib/private-file-handoff.mjs";
import {parseHudHudVisualAttachment,hudHudVisionUserContent} from "../lib/server/hudhud-visual-attachment.mjs";
const owner="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",other="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",nonce="cccccccc-cccc-cccc-cccc-cccccccccccc",id="dddddddd-dddd-dddd-dddd-dddddddddddd";
const source={kind:"cloud",item:{id,mediaType:"image/png",bytes:128,createdAt:"2026-12-22T21:00:00Z",position:null,displayName:"photo.png",signedUrl:"https://untrusted.example/private"}};
function fixture(){let time=0;const timers=new Map;let serial=0;return {options:{now:()=>time,schedule:fn=>{timers.set(++serial,fn);return serial},unschedule:id=>timers.delete(id)},advance:n=>{time=n},timers}}
test("cloud lease contains only owner-bound reference metadata and is consumed once",()=>{const f=fixture(),h=createPrivateFileHandoff(f.options);assert.equal(h.stage(owner,"hudhud",nonce,source),true);assert.equal(h.take(owner,"stories",nonce),null);const selected=h.take(owner,"hudhud",nonce);assert.equal(selected.item.id,id);assert.equal(selected.item.signedUrl,undefined);assert.equal(h.take(owner,"hudhud",nonce),null);assert.equal(f.timers.size,0)});
test("wrong owner, expired lease, unsupported types",()=>{const f=fixture(),h=createPrivateFileHandoff(f.options);h.stage(owner,"hudhud",nonce,source);assert.equal(h.take(other,"hudhud",nonce),null);assert.equal(h.take(owner,"hudhud",nonce),null);h.stage(owner,"stories",nonce,source);f.advance(PRIVATE_FILE_HANDOFF_TTL);assert.equal(h.take(owner,"stories",nonce),null);assert.equal(h.stage(owner,"hudhud",nonce,{...source,item:{...source.item,mediaType:"text/plain"}}),false);assert.equal(visualFileAllowed("image/svg+xml",100),false);assert.equal(visualFileAllowed("image/png",11*1024*1024),false)});
test("device file stays a File object in the same tab",()=>{const f=fixture(),h=createPrivateFileHandoff(f.options),file=new File(["synthetic"],"sample.png",{type:"image/png"});assert.ok(h.stage(owner,"stories",nonce,{kind:"device",file}));assert.equal(h.take(owner,"stories",nonce).file,file)});
test("submitted visual request is one-shot and has no public query or model history",()=>{const f=fixture(),media={kind:"image",frames:["local-synthetic"]};const req=createPrivateVisualRequest(owner,media,f.options);assert.deepEqual(req.take(),{owner,media});assert.equal(req.take(),null);const payload=privateVisualPayload(owner,"What is visible?",media);assert.equal(payload.query,"");assert.deepEqual(payload.history,[]);assert.equal(payload.chat,true);assert.equal(payload.mediaOwner,owner);assert.equal(payload.mediaConsent,true)});
test("shared parser remains bounded and rejects URLs",()=>{const frame="data:image/jpeg;base64,"+Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(140,16),Buffer.from([255,217])]).toString("base64");assert.equal(parseHudHudVisualAttachment({kind:"image",frames:[frame]}).kind,"image");assert.equal(parseHudHudVisualAttachment({kind:"image",frames:["https://example.test/a.jpg"]}),null);assert.match(hudHudVisionUserContent("Explain",{kind:"video",frames:[frame],durationSeconds:2})[0].text,/do not claim you heard audio/i)});
test("real Files, Home and Stories mounts use explicit member-bound processing",()=>{const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");const api=read("app/api/discover/ask/route.ts"),conv=read("app/lib/hudhud-home-conversation.ts"),stage=read("app/profile/ProfileImmersiveStage.tsx"),home=read("app/search/SearchMemberHome.tsx"),stories=read("app/stories/StoriesWorkspace.tsx"),cloud=read("app/drive/DriveFolderBrowser.tsx"),device=read("app/drive/FilesWorkspace.tsx"),intake=read("app/components/PrivateFileIntake.tsx");
 assert.match(api,/auth\.userId!==body\.mediaOwner/);assert.match(api,/body\.mediaConsent!==true/);assert.match(api,/media\?\[\]:homeContext/);assert.match(api,/const selected = media\?\(\{kind:"text"\}/);assert.match(api,/xpCandidate=!media/);assert.match(api,/privateVisionSystem/);
 assert.match(conv,/if\(!turn\.privateAttachment\)historyListener/);assert.match(conv,/context=turn\.privateAttachment\?\[\]/);
 assert.match(stage,/request\.privateVisual\.take\(\)/);assert.match(home,/conversation\.beginPrivateAttachment\(message\)/);assert.match(home,/<PrivateFileIntake/);assert.match(stories,/Use direction in Stories/);assert.match(cloud,/<PrivateFileUse source=\{\{kind:"cloud",item\}\}/);assert.match(device,/<PrivateFileUse source=\{\{kind:"device",file:active\.file\}\}/);assert.match(intake,/hudHudPrepareVisualFile\(current,controller\.signal\)/);assert.doesNotMatch(intake,/localStorage|sessionStorage/);
});

test("private submission remains cancelable until actual result; terminal results remove abort listener",async()=>{
 let cancelled=0;const controller=new AbortController(),submission=createPrivateVisualSubmission(controller.signal,()=>cancelled++);
 controller.abort();submission.settle(true);assert.equal(await submission.result,false);assert.equal(cancelled,1);
 const next=new AbortController(),finished=createPrivateVisualSubmission(next.signal,()=>cancelled++);
 finished.settle(true);next.abort();assert.equal(await finished.result,true);assert.equal(cancelled,1);
 const already=new AbortController();already.abort();assert.equal(await createPrivateVisualSubmission(already.signal,()=>cancelled++).result,false);assert.equal(cancelled,2);
});
test("Home propagates the actual intake signal and cancels only its pending turn; private provider receives language",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const home=read("app/search/SearchMemberHome.tsx"),stage=read("app/profile/ProfileImmersiveStage.tsx"),api=read("app/api/discover/ask/route.ts");
 assert.ok(home.includes("runPrivateAttachment(text,media,owner,signal)"));
 assert.ok(home.includes("return submission.result"));
 assert.ok(home.includes("requestSequence.current!==token||!conversation.current(turn)||currentRequest.current?.token!==token"));
 assert.ok(home.includes("currentRequest.current=next;"));
 assert.ok(home.includes("conversation.cancel();\n   setRequest(null);"));
 assert.ok(stage.includes('submission?.signal.addEventListener("abort",abortPrivate,{once:true})'));
 assert.ok(stage.includes("submission?.settle(true)"));
 assert.ok(stage.includes("submission?.settle(false)"));
 assert.ok(api.includes('const privateVisionSystem=languageGuidance+"\\n"+'));
 assert.ok(api.includes("AbortSignal.any([req.signal,AbortSignal.timeout(attempt.timeout)])"));
});
