// Local client-side cases for the Intelligence Lab. The paid text endpoint
// cannot measure a decoded DOM frame, an audio pause, or microphone state.
import test from "node:test";
import assert from "node:assert/strict";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
import {hudHudLiveColorCue} from "../app/lib/hudhud-live-color-intent.ts";
import {imageQueryFromHudHud} from "../app/lib/hudhud-presentation.ts";
import {homeReply,photoFailure} from "../app/lib/hudhud-home-reply.ts";
import {createHomeConversation,homeAskPayload} from "../app/lib/hudhud-home-conversation.ts";
import {decodeHomePhoto} from "../app/lib/hudhud-rendered-photo.ts";
import {captureHomeReference,setHudHudVisibleScene,visiblePhotoFor,hudHudAnswerVisibleScene,trackHomePhotoWork,waitForHomePhoto} from "../app/lib/hudhud-live-screen-context.ts";
import {soundEnergy,measuredOutput,followEnergy,progressAfter} from "../app/lib/hudhud-ribbon.ts";

const question="Can you show me blue high heels?";
const scene={imageUrl:"https://example.org/blue.jpg",pageUrl:"https://example.org/shoes",source:"Test catalogue",title:"Blue high heels"};
const {relevance,footwear,familySafety}=hudHudMediaTestModules();

for(const [request,expected] of [
 ["Could you show me the color blue, please?","#0000ff"],
 ["Show me a picture of the color red","#ff0000"],
 ["What does royal blue look like?","#4169e1"],
 ["Show me images of blue high heels",null],
 ["I want to see a blue whale",null],
])test("Home Lab • "+request,()=>assert.equal(hudHudLiveColorCue(request)?.hex??null,expected));

test("Home Lab • keep both the color and product in retrieval and fallback",()=>{
 assert.equal(imageQueryFromHudHud(question),"blue high heels");
 assert.equal(imageQueryFromHudHud("Why do people wear blue high heels?"),null);
 assert.equal(imageQueryFromHudHud("Don't show me blue high heels"),null);
 assert.deepEqual(footwear.hudHudFootwearTopics(question,""),["blue high heels","blue stiletto pumps"]);
 for(const title of ["Blue high heels","Blue suede pumps","Navy blue stilettos"])
  assert.equal(relevance.hudHudPhotoIsRelevant(title,question,""),true,title);
 for(const title of ["Blue sky","Red high heels","Blue running shoes","Black high heels on a blue background","High heels"])
  assert.equal(relevance.hudHudPhotoIsRelevant(title,question,""),false,title);
 assert.equal(familySafety.hudHudFamilyPhotoMetadataAllowed({...scene,title:"Watermarked stock preview of blue high heels"}),false);
});
test("Home Lab • the brief photo offer stays in context without unsolicited generation or usage advice",()=>{
 const content="This image shows high heels. I can generate another one. Check licensing for commercial use.";
 const line=homeReply(question,{role:"assistant",content});
 assert.equal(line.homeVisual,"photo");
 assert.equal(line.content,"Here’s an image of blue high heels. Would you like to explore this in more detail?");
 const session=createHomeConversation();
 session.complete(session.begin(question,false),line.content);
 const intent=session.classify("Yes, please.");
 assert.ok(intent.reply&&intent.chat);
 const payload=homeAskPayload(session.begin("Yes, please.",intent.chat),"yes","en");
 assert.equal(payload.query,"");
 assert.equal(payload.history.at(-1).content,line.content);
 assert.equal(homeReply("How do I check commercial use rights?",{role:"assistant",content:"Check licensing for commercial use."}).content,"Check licensing for commercial use.");
 assert.equal(homeReply("Describe a blue jay.",{role:"assistant",content:"This image shows a bird. Blue jays have a crest."}).content,"Blue jays have a crest.");
});
test("Home Lab • failed decode, missing pixels, detached and superseded nodes are not presented",async()=>{
 const src=scene.imageUrl;
 const el={src,isConnected:true,complete:true,naturalWidth:450,naturalHeight:320,decode:async()=>{}};
 assert.equal(await decodeHomePhoto(el,src),true);
 for(const patch of [{naturalWidth:0},{naturalHeight:0},{isConnected:false},{currentSrc:"https://example.org/old.jpg"},{decode:async()=>{throw Error("corrupt")}}])
  assert.equal(await decodeHomePhoto({...el,...patch},src),false);
});
test("Home Lab • only the current visible turn can answer an image reference",async()=>{
 const turn={},next={};
 let visible=false;
 setHudHudVisibleScene("home",scene,turn,()=>visible);
 try{
  assert.equal(visiblePhotoFor(turn),null);
  assert.equal(hudHudAnswerVisibleScene("What's in this image?").photo,null);
  visible=true;
  assert.equal(visiblePhotoFor(turn),scene);
  assert.equal(visiblePhotoFor(next),null);
  assert.match(hudHudAnswerVisibleScene("Describe this image.").answer,/Blue high heels/);
  const submitted=captureHomeReference(" What is in this image? ");
  visible=false;
  assert.equal(submitted.query,"What is in this image?");
  assert.equal(submitted.shown.photo,scene);
  assert.equal(captureHomeReference(submitted.query).shown.photo,null);
  assert.equal(captureHomeReference("Show me red high heels"),null);
  assert.equal(visiblePhotoFor(turn),null);
  assert.equal(await waitForHomePhoto(next,()=>false),"cancelled");
 }finally{setHudHudVisibleScene("home",null)}
});
test("Home Lab • slow lookups and downloads survive the display grace period until visible, cancelled or exhausted",async()=>{
 const previous=globalThis.document,turn={};
 let pending=true,current=true;
 const release=trackHomePhotoWork(turn,()=>pending);
 try{
  globalThis.document={hidden:false};
  const delayed=waitForHomePhoto(turn,()=>current,0);
  assert.equal(await waitForHomePhoto({},()=>true,0),"failed");
  setHudHudVisibleScene("slow",scene,turn,()=>true);
  assert.equal(await delayed,"visible");
  setHudHudVisibleScene("slow",null);
  const exhausted=waitForHomePhoto(turn,()=>current,0);
  pending=false;
  assert.equal(await exhausted,"failed");
  pending=true;
  const stopped=waitForHomePhoto(turn,()=>current,0);
  current=false;
  assert.equal(await stopped,"cancelled");
 }finally{
  release();setHudHudVisibleScene("slow",null);
  if(previous)globalThis.document=previous;else delete globalThis.document;
 }
});
test("Home Lab • exhausted photo sources give a short truthful response",async()=>{
 const previous=globalThis.document;
 try{
  globalThis.document={hidden:false};
  assert.equal(await waitForHomePhoto({},()=>true,0),"failed");
  assert.equal(photoFailure().content,"I couldn't display a matching image.");
 }finally{if(previous)globalThis.document=previous;else delete globalThis.document}
});
for(const source of ["microphone","HudHud output"]){
 test("Home Lab • "+source+" settles during pauses and resumes before the transcript ends",t=>{
  const samples=new Float32Array(512);
  const measure=amp=>{
   for(let i=0;i<samples.length;i++)samples[i]=(i%2?-1:1)*amp;
   const level=soundEnergy(samples);
   return source==="microphone"?level:measuredOutput(level,5);
  };
  let level=0;
  for(let i=0;i<5;i++)level=followEnergy(level,measure(.25),20);
  assert.ok(level>.95);
  const falling=followEnergy(level,measure(0),20);
  assert.ok(falling<level&&falling>.7);
  let ms=20;level=falling;
  while(level>.008&&ms<300){level=followEnergy(level,measure(0),20);ms+=20}
  assert.ok(ms>=180&&ms<=220);
  t.diagnostic(source+" • settled in "+ms+" ms at 20 ms sample intervals");
  for(let i=0;i<4;i++){
   const peak=followEnergy(level,measure(.09),20);
   assert.ok(peak>level&&peak>.6);
   level=followEnergy(peak,measure(0),60);
   assert.ok(level<peak*.6);
  }
  assert.equal(measuredOutput(1,70),0);
  assert.equal(progressAfter(1,true,200,false),1);
  assert.equal(progressAfter(1,false,1000,false),0);
 });
}
