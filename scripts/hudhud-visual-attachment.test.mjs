import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 parseHudHudVisualAttachment,hudHudVisionUserContent,
 HUDHUD_MAX_IMAGE_FRAME_CHARS,HUDHUD_MAX_VISUAL_CHARS
} from "../lib/server/hudhud-visual-attachment.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const frame=()=> "data:image/jpeg;base64,"+Buffer.concat([
 Buffer.from([0xff,0xd8,0xff]),
 Buffer.alloc(140,0x10),
 Buffer.from([0xff,0xd9])
]).toString("base64");

test("visual API only accepts bounded JPEG image or sampled video frames",()=>{
 const image=parseHudHudVisualAttachment({kind:"image",frames:[frame()]});
 assert.equal(image?.kind,"image");
 assert.equal(image?.frames.length,1);
 const video=parseHudHudVisualAttachment({kind:"video",frames:[frame(),frame()],durationSeconds:12});
 assert.equal(video?.kind,"video");
 assert.equal(video?.durationSeconds,12);
 assert.equal(hudHudVisionUserContent("What is this?",image)[1].type,"image_url");
 assert.match(hudHudVisionUserContent("Analyze",video)[0].text,/do not claim you heard audio/i);
 assert.ok(HUDHUD_MAX_IMAGE_FRAME_CHARS<1_000_000);
 assert.ok(HUDHUD_MAX_VISUAL_CHARS<3_000_000);
});
test("no arbitrary URLs, MIME tricks, oversized frames or untrusted metadata cross the vision boundary",()=>{
 const bad=[
  null,undefined,{},[],{kind:"audio",frames:[frame()]},
  {kind:"image",frames:[]},{kind:"image",frames:[frame(),frame()]},
  {kind:"image",frames:["https://example.com/photo.jpg"]},
  {kind:"image",frames:["data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="]},
  {kind:"image",frames:["data:image/png;base64,"+frame().split(",")[1]]},
  {kind:"video",frames:[frame()],durationSeconds:121},
  {kind:"video",frames:[frame()],durationSeconds:0},
  {kind:"video",frames:[frame(),frame(),frame(),frame(),frame()],durationSeconds:40},
  {kind:"image",frames:["data:image/jpeg;base64,"+Buffer.alloc(140,0).toString("base64")]},
  {kind:"image",frames:["data:image/jpeg;base64,"+"A".repeat(1_000_000)]}
 ];
 for(const input of bad)assert.equal(parseHudHudVisualAttachment(input),null,JSON.stringify(input)?.slice(0,40));
});
test("existing verified first-party usage and approval gates precede visual answer",()=>{
 const route=read("app/api/discover/ask/route.ts");
 assert.match(route,/parseHudHudVisualAttachment\(body\.media\)/);
 assert.match(route,/const presentation=media\?\(\{kind:"text"\} as const\):selectHudHudPresentation\(message\)/);
 assert.match(route,/media\?hudHudVisionUserContent\(message,media\):message/);
 assert.match(route,/body\?\.media!=null&&!media/);
 assert.match(route,/reserve_hudhud_v2_turn/);
 assert.match(route,/HUDHUD_DAILY_AI_LIMIT=100/);
 assert.match(route,/if\(!media&&isHudHudIdentityQuestion\(message\)\)/);
 assert.match(route,/xpCandidate=!media&&auth\.userId/);
 assert.match(route,/const presentation=media\?\(\{kind:"text"\} as const\)/);
});
test("the existing lower Messenger media picker actually sends and private guest/member actions consume it",()=>{
 const composer=read("app/search/HudHudMessengerComposer.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const memberStage=read("app/profile/ProfileImmersiveStage.tsx");
 const local=read("app/lib/hudhud-visual-media.ts");
 assert.match(composer,/hudHudPrepareVisualFile\(selected\)/);
 assert.match(composer,/onSendAttachment\(message,visual\)/);
 assert.doesNotMatch(composer,/Image preview only/);
 assert.match(composer,/video\/mp4,video\/webm,video\/quicktime/);
 assert.match(composer,/preparingVisual\|\|\(!draft\.trim\(\)&&!visual\)/);
 assert.match(card,/onSendAttachment=\{onMessengerMedia\}/);
 assert.match(member,/onMessengerMedia=\{\(text,media\)=>\{/);
 assert.match(member,/mode:"chat",media/);
 assert.match(guest,/onMessengerMedia=\{\(text,media\)=>\{/);
 assert.match(guest,/media:activeMedia\?\.media/);
 assert.match(memberStage,/media:request\.media/);
 assert.match(local,/URL\.revokeObjectURL\(localUrl\)/);
 assert.match(local,/video\.muted=true/);
 assert.doesNotMatch(local,/localStorage|sessionStorage|fetch\(/);
});

test("camera opens by an explicit tap and choosing a file cannot initiate a network turn",()=>{
 const composer=read("app/search/HudHudMessengerComposer.tsx");
 assert.match(composer,/capture="environment"/);
 assert.match(composer,/cameraInput.current.*click.*Take photo/);
 assert.doesNotMatch(composer.slice(composer.indexOf("const chooseFile="),composer.indexOf("const send=")),/onSendAttachment\(|fetch\(|getUserMedia/);
 assert.match(composer,/Send shares the image with OpenAI/);
});
