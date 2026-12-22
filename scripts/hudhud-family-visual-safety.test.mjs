import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudQuickGreeting} from "../app/lib/hudhud-quick-greeting.ts";
import {hudHudLivePhotoSubject,hudHudUnresolvedPhotoReference} from "../app/lib/hudhud-live-photo-intent.mjs";
import {imageQueryFromHudHud,selectHudHudPresentation} from "../app/lib/hudhud-presentation.ts";
import {homeReply} from "../app/lib/hudhud-home-reply.ts";
import {hudHudVoiceSettledPlan} from "../app/lib/hudhud-voice-live-draft.mjs";
import {hudHudFamilyPhotoMetadataAllowed,hudHudConversationNeedsNoWebPhotos}
 from "../app/lib/hudhud-family-visual-safety.ts";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
import {moderateHudHudPublicImages} from "../lib/server/hudhud-family-image-moderation.ts";
const file=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const sample={
 title:"Red fox in a forest",source:"Wikimedia Commons",
 pageUrl:"https://commons.wikimedia.org/wiki/File:Red_fox",
 imageUrl:"https://upload.wikimedia.org/wikipedia/commons/fox.jpg"
};

test("HudHud answers short voice checks without internet portrait searches",()=>{
 for(const q of ["Can you hear me?","HudHud, are you listening?",
  "Hello HudHud!","Do you hear us?","Is my microphone working?","Okay",
  "Hey, how you doing?","How are you?","Hello HudHud, how's it going?"]){
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),true,q);
 }
 for(const q of ["Tell me about the history of microphones",
  "Show me photos of foxes","Can you hear me? Show images of cats"]){
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),false,q);
 }
});

test("family photo metadata rejects this incident and disturbing or suggestive media",()=>{
 assert.equal(hudHudFamilyPhotoMetadataAllowed(sample),true);
 for(const value of [
  {...sample,title:"Gamer with blood on her face"},
  {...sample,pageUrl:"https://evilmilk.com/article/gamer"},
  {...sample,title:"Sexually suggestive model"},
  {...sample,title:"Bloody gunshot wound"},
  {...sample,imageUrl:"https://images.example.com/nude-photo.jpeg"},
  {...sample,imageUrl:"http://insecure.example.com/photo.jpg"},
  {...sample,title:""}
 ])assert.equal(hudHudFamilyPhotoMetadataAllowed(value),false,JSON.stringify(value));
});

test("all image routes must use server pixel moderation, not captions alone",()=>{
 const provider=file("lib/server/one-muslim-image-search.ts");
 const moderation=file("lib/server/hudhud-family-image-moderation.ts");
 const hook=file("app/search/useHudHudTopicImages.ts");
 const home=file("app/search/SearchHudHudCardStack.tsx");
 const gallery=file("app/search/search-home-gallery-data.ts");
 assert.match(provider,/moderateHudHudPublicImages/);
 assert.match(moderation,/\/v1\/moderations/);
 assert.match(moderation,/omni-moderation-latest/);
 assert.match(moderation,/if\(!key\)return false/);
 assert.match(moderation,/if\(!response\.ok\)return false/);
 assert.match(moderation,/category_scores/);
 assert.match(hook,/hudHudFamilyPhotoMetadataAllowed/);
 assert.match(home,/hudHudFamilyPhotoMetadataAllowed/);
 assert.match(gallery,/hudHudFamilyPhotoMetadataAllowed/);
});


test("pixel moderation allows safe photos but rejects violent-looking unflagged images",async()=>{
 const previous=process.env.OPENAI_API_KEY;
 const fetchBefore=globalThis.fetch;
 process.env.OPENAI_API_KEY="test-only-placeholder";
 let calls=0;
 const safeScores={
  sexual:0.001,"sexual/minors":0,violence:0.002,"violence/graphic":0.001,
  "self-harm":0.001,"self-harm/intent":0,"self-harm/instructions":0
 };
 globalThis.fetch=async(_url,options)=>{
  calls++;
  const request=JSON.parse(options.body);
  const imageUrl=request.input[0].image_url.url;
  const violent=imageUrl.includes("/red-fox-unsafe-");
  return {ok:true,json:async()=>({results:[{
   flagged:false,categories:{},category_scores:{
    ...safeScores,violence:violent?0.85:0.002
   }
  }]})};
 };
 try{
  const good={...sample,imageUrl:"https://images.example.org/red-fox-safe-1.jpg"};
  const bad={...sample,imageUrl:"https://images.example.org/red-fox-unsafe-2.jpg"};
  const checked=await moderateHudHudPublicImages([good,bad]);
  assert.deepEqual(checked.map(item=>item.imageUrl),[good.imageUrl]);
  assert.equal(calls,2);
 }finally{
  globalThis.fetch=fetchBefore;
  if(previous===undefined)delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY=previous;
 }
});

test("failed visual moderation fails closed even when search captions are relevant",async()=>{
 const previous=process.env.OPENAI_API_KEY;
 const fetchBefore=globalThis.fetch;
 process.env.OPENAI_API_KEY="test-only-placeholder";
 globalThis.fetch=async()=>({ok:false,status:503});
 try{
  const image={...sample,imageUrl:"https://images.example.org/new-safe-looking-3.jpg"};
  assert.deepEqual(await moderateHudHudPublicImages([image]),[]);
 }finally{
  globalThis.fetch=fetchBefore;
  if(previous===undefined)delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY=previous;
 }
});


test("first-party identity and complete greetings never become external media subjects",()=>{
 const {director}=hudHudMediaTestModules();
 const replies=["I’m HudHud, the AI assistant on 1Muslim.Live. I can explain the Qur’an and visual topics.",
  "Cats and dogs live with people. 1. Iron Man\n2. Neon signs"];
 for(const q of ["I wanna know about you","Tell me about yourself","Who are you?",
  "Hey HudHud, what can you do for me?","What’s your name?","Introduce yourself",
  "How can you help me?","I want to know more about yourself","Are you still listening?","Good morning"]){
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),true,q);
  for(const reply of replies){
   const plan=director.planHudHudMedia(q,reply);
   assert.equal(plan.subject,null,q);
   assert.deepEqual(plan.topics,[],q);
   assert.deepEqual(plan.keywordCues,[],q);
   assert.equal(plan.photoTarget,0,q);
   assert.equal(plan.videoTarget,0,q);
  }
 }
 for(const q of ["Tell me about cats","Tell me about dogs","Tell me about Iron Man",
  "Tell me about yourself and show me cats","What can you do about climate change?",
  "Who are you talking about?","Show me photos of HudHud birds",
  "Can you hear me? Show images of cats","Tell me about your creator"])
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),false,q);
 for(const [q,reply] of [["Tell me about cats","Cats are mammals."],
  ["Tell me about dogs","Dogs are mammals."],["Tell me about Iron Man","Iron Man is a Marvel character."]]){
  const plan=director.planHudHudMedia(q,reply);
  assert.ok(plan.subject&&plan.photoTarget>0,q);
 }
});

test("indirect first-party identity and orb appearance stay local across the shared presentation lanes",()=>{
 const {director}=hudHudMediaTestModules();
 for(const q of ["Tell me who you are","HudHud, tell me what you can do","Could you please tell me what your name is?","I wanna know who you are","I'd like to know what you can do","I just want to know what you do","Who are you exactly?","What kind of AI are you?","What type of assistant are you?","What are you able to do for me?","What's your purpose?","What is your role?","Tell me about your capabilities","What can you do on 1Muslim.Live?","Hey HudHud, show me what you look like","Can you tell me what you look like?","What does your orb look like?","What does your logo look like?","What does your avatar look like?"]){
  const reply=hudHudQuickGreeting(q);
  assert.match(reply||"",/HudHud, the AI assistant on 1Muslim\.Live/,q);
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),true,q);
  assert.equal(hudHudLivePhotoSubject(q),null,q);
  const plan=hudHudVoiceSettledPlan(q);
  assert.equal(plan.kind,"chat",q);
  assert.equal(plan.topic,"",q);
  assert.equal(plan.autoSubmit,true,q);
  // Even a stale answer containing public topics cannot authorize photos.
  const media=director.planHudHudMedia(q,"Cats and dogs. 1. Iron Man 2. Neon signs.");
  assert.equal(media.subject,null,q);
  assert.deepEqual(media.topics,[],q);
  assert.deepEqual(media.keywordCues,[],q);
  assert.equal(media.photoTarget,0,q);
  assert.equal(media.videoTarget,0,q);
 }
 for(const q of ["Tell me about cats","Tell me about dogs","Tell me about Iron Man","Tell me who you are and show me cats","Tell me what you can do about climate change","Tell me about your creator","Show me your progress","Show me HudHud the bird","Show me what you look like next to a dog","I wanna know who you are and what cats eat","Who are you talking about?","What can you do for my business?","What does your account look like?","Tell me who you are and open DeepWatch","Can you show me your settings?","I wanna know what you"]){
  assert.equal(hudHudQuickGreeting(q),null,q);
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),false,q);
 }
 for(const q of ["Show me cats","Show me dogs","Show me Iron Man"])
  assert.ok(hudHudLivePhotoSubject(q),q);
 const capabilities=hudHudQuickGreeting("What can you do?");
 assert.match(capabilities,/Qur’an, prayer and Qibla, DeepWatch, and shopping/);
 const appearance=hudHudQuickGreeting("What does your orb look like?");
 assert.match(appearance,/the HudHud orb is my on-screen identity/);
});


test("conversational identity paraphrases stay first-party in both maintenance modes and media lanes",()=>{
 const {director}=hudHudMediaTestModules();
 for(const q of ["Okay HudHud, who are you?","So, what can you do?","I'd love to learn about you","I was wondering who you are","I want to get to know you","Can you introduce yourself to me?","Could you describe yourself?","Who are you really?","I would love to know more about yourself"]){
  for(const maintenance of [false,true])assert.match(hudHudQuickGreeting(q,maintenance)||"",/HudHud, the AI assistant on 1Muslim\.Live/,q);
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),true,q);
  assert.equal(hudHudLivePhotoSubject(q),null,q);
  const plan=hudHudVoiceSettledPlan(q);
  assert.equal(plan.kind,"chat",q);
  assert.equal(plan.topic,"",q);
  assert.equal(plan.autoSubmit,true,q);
  const media=director.planHudHudMedia(q,"Cats and dogs. 1. Iron Man 2. Neon signs.");
  assert.equal(media.subject,null,q);
  assert.deepEqual(media.topics,[],q);
  assert.deepEqual(media.keywordCues,[],q);
  assert.equal(media.photoTarget,0,q);
  assert.equal(media.videoTarget,0,q);
 }
 for(const q of ["Who are you and show me cats","Okay HudHud, show me cats","So, what can you do about climate change?","Tell me about your creator","I'd love to learn about cats","I was wondering who you are talking about","Can you introduce yourself to me and open DeepWatch","Could you describe yourself next to a dog","I want to get to know you and your creator","What does your account look like?","I would love to know more about your business","Tell me about HudHud birds"]){
  assert.equal(hudHudQuickGreeting(q,false),null,q);
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),false,q);
 }
});

test("settled referential photo commands cannot reach an unrelated image or directory lane",()=>{
 const {director}=hudHudMediaTestModules();
 const cases=["Show me an image of him","Could you show me a photo of her in costume?",
  "Give me pictures of that actor","Pictures of them both","Show me a photo of his face",
  "Show me an image of the same character","Show me a picture of that movie",
  "I was thinking I wanted to see a picture of him","Show me him pictures",
  "Show me photos of cats, actually him","Show me that person","Show me a photo of him and her"];
 for(const question of cases){
  assert.equal(hudHudUnresolvedPhotoReference(question),true,question);
  assert.equal(imageQueryFromHudHud(question),null,question);
  assert.deepEqual(selectHudHudPresentation(question),{kind:"text"},question);
  assert.equal(hudHudConversationNeedsNoWebPhotos(question),true,question);
  const plan=director.planHudHudMedia(question,"Here’s an image of him. Cats and dogs. 1. Iron Man");
  assert.equal(plan.subject,null,question);
  assert.deepEqual(plan.topics,[],question);
  assert.deepEqual(plan.keywordCues,[],question);
  assert.equal(plan.photoTarget,0,question);
  assert.equal(plan.videoTarget,0,question);
  const reply=homeReply(question,{role:"assistant",content:"Here’s an image of him.",
   presentation:{kind:"image",query:"him"},images:[sample],matches:[{id:"old",kind:"post",title:"Old result",href:"/"}]});
  assert.equal(reply.homeVisual,"answer",question);
  assert.deepEqual(reply.images,[],question);assert.deepEqual(reply.matches,[],question);
  assert.deepEqual(reply.presentation,{kind:"text"},question);
  assert.match(reply.content,/Which person, character or subject/);
  assert.doesNotMatch(reply.content,/Here.s an image/);
 }
 const named="Show me an image of Doctor Doom";
 assert.equal(hudHudUnresolvedPhotoReference(named),false);
 assert.equal(imageQueryFromHudHud(named),"Doctor Doom");
 assert.deepEqual(selectHudHudPresentation(named),{kind:"image",query:"Doctor Doom"});
 assert.equal(hudHudConversationNeedsNoWebPhotos(named),false);
 assert.equal(imageQueryFromHudHud("Show me a photo of the movie Her"),"movie Her");
 assert.equal(imageQueryFromHudHud("Show me a photo of the movie It Follows"),"movie It Follows");
 assert.equal(hudHudUnresolvedPhotoReference("What happened to him?"),false);
 const clarification=homeReply(cases[0],{role:"assistant",content:"Do you mean Doctor Doom or the actor?"});
 assert.equal(clarification.content,"Do you mean Doctor Doom or the actor?");
});

test("unresolved photo requests cannot bypass the guard via result or web metadata",()=>{
 const question="Show me an image of him";
 const stale={role:"assistant",content:"Here's an image of him.",presentation:{kind:"results",query:"old topic"},
  images:[sample],matches:[{id:"old",kind:"post",title:"Old result",href:"/"}],
  webResult:{title:"Old topic",url:"https://example.com/old",source:"Example",thumbnailUrl:"https://example.com/old.jpg"}};
 const reply=homeReply(question,stale);
 assert.equal(reply.homeVisual,"answer");
 assert.deepEqual(reply.presentation,{kind:"text"});
 assert.deepEqual(reply.images,[]);
 assert.deepEqual(reply.matches,[]);
 assert.equal(reply.webResult,undefined);
 assert.match(reply.content,/Which person, character or subject/);
 assert.equal(homeReply("Find posts about cats",stale),stale);
});

import {hudHudFirstPartyPricingIntent,hudHudPhotoIsSuitableDisplayFormat} from "../app/lib/hudhud-family-visual-safety.ts";
test("First-party pricing questions route to native membership UI, never external photos or stale answer-derived visuals",()=>{
 const {director}=hudHudMediaTestModules();
 for(const q of ["Hey HudHud, is One Muslim free?","Is 1Muslim.Live free?","Is HudHud free?","How much does 1Muslim cost?","What are the 1Muslim pricing plans?","What is the pricing of One Muslim?","Show me the 1Muslim pricing page","How much is HudHud Unlocked?","How much do I pay for 1Muslim?","What does One Muslim charge?","How much does it cost to use 1Muslim?","Is the 1Muslim app free?","How much are 1Muslim subscriptions?","Does One Muslim have a free plan?","1Muslim pricing","What are the 1Muslim membership plans?","Hey HudHud, what are your prices?","Can you show me One Muslim membership plans?","How much is 1Muslim Platinum?"]){
  assert.equal(hudHudFirstPartyPricingIntent(q),true,q);
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),true,q);
  assert.equal(hudHudPhotoIsSuitableDisplayFormat({...sample,title:"Unrelated company pricing $49/month"},q),false,q);
  const plan=director.planHudHudMedia(q,"Cats and dogs. 1. Iron Man 2. Unrelated pricing $49 per month.");
  assert.equal(plan.subject,null,q);assert.deepEqual(plan.topics,[],q);assert.deepEqual(plan.keywordCues,[],q);assert.equal(plan.photoTarget,0,q);assert.equal(plan.videoTarget,0,q);
 }
 for(const q of ["Is one Muslim free to leave the country?","Is one Muslim free from prison?","What are the pricing plans for ChatGPT?","Is ChatGPT free?","Show me photos of HudHud birds","Show me photos of foxes","How much does one Muslim family spend on food?","Compare 1Muslim vs ChatGPT prices","Show me random pricing screenshots","What do Muslims believe about free will?","Tell me about one Muslim","Show me your progress","What are the plans?","Tell me about your business"])assert.equal(hudHudFirstPartyPricingIntent(q),false,q);
});
