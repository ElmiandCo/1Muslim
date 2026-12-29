import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {HOME_ENTRY_EXIT_MS,homeEntryAllowed,nextEntryIndex,offerHomeEntryNarration,listenForHomeEntryNarration,requestHomeEntryNarration,watchHomeEntryPhoto} from "../app/search/hudhud-entry.ts";
import {answerVisibleProduct,answerInPlace,showHudHudProduct,pausedSlideFollowup,interruptSelectedShopNarration} from "../app/lib/hudhud-in-place-answer.ts";
const read=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
const product={title:"Black Premium Jersey Hijab",merchant:"Haute Hijab",price:"USD 25.00",availability:"In stock",productUrl:"https://www.hautehijab.com/products/black-hijab",imageUrl:"https://images.example.test/hijab.jpg",checkedAt:"2026-12-09T20:00:00Z"};

test("an already-loaded entry photo becomes visible without another load event",async()=>{
 const states=[],img=Object.assign(new EventTarget(),{isConnected:true,complete:true,naturalWidth:1280,naturalHeight:960,decode:()=>Promise.resolve()});
 const stop=watchHomeEntryPhoto(img,ready=>states.push(ready));
 assert.deepEqual(states,[false]);await Promise.resolve();assert.deepEqual(states,[false,true]);
 img.dispatchEvent(new Event("error"));assert.equal(states.at(-1),false,"a current image failure still shows the fallback");
 stop();
});

test("a replaced entry photo cannot hide its decoded successor",async()=>{
 let rejectOld;const states=[];
 const old=Object.assign(new EventTarget(),{isConnected:true,complete:false,naturalWidth:1280,naturalHeight:960,decode:()=>new Promise((_,reject)=>{rejectOld=reject})});
 const stopOld=watchHomeEntryPhoto(old,ready=>states.push(ready));old.dispatchEvent(new Event("load"));
 old.isConnected=false;stopOld();
 const current=Object.assign(new EventTarget(),{isConnected:true,complete:true,naturalWidth:1280,naturalHeight:960,decode:()=>Promise.resolve()});
 const stop=watchHomeEntryPhoto(current,ready=>states.push(ready));await Promise.resolve();
 assert.equal(states.at(-1),true);const count=states.length;
 rejectOld(new Error("old image removed during decode"));old.dispatchEvent(new Event("error"));await Promise.resolve();
 assert.equal(states.length,count);assert.equal(states.at(-1),true);stop();
});

test("a discarded entry setup cannot publish after cleanup while its node stays mounted",async()=>{
 let resolveDecode;const states=[];
 const img=Object.assign(new EventTarget(),{isConnected:true,complete:true,naturalWidth:1280,naturalHeight:960,decode:()=>new Promise(resolve=>{resolveDecode=resolve})});
 const stop=watchHomeEntryPhoto(img,ready=>states.push(ready));stop();resolveDecode();await Promise.resolve();
 assert.deepEqual(states,[false]);img.dispatchEvent(new Event("error"));assert.deepEqual(states,[false]);
});

test("a late Home narrator catches the overlay once; discarded effect setups never speak",async t=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,"window");
 Object.defineProperty(globalThis,"window",{value:new EventTarget(),configurable:true});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,"window",previous);else delete globalThis.window});
 const calls=[];
 const discardedOffer=offerHomeEntryNarration();
 const discardedListener=listenForHomeEntryNarration(gesture=>calls.push(["discarded",gesture]));
 discardedListener();discardedOffer();
 await Promise.resolve();assert.deepEqual(calls,[]);
 const stopOffering=offerHomeEntryNarration();
 await Promise.resolve();assert.deepEqual(calls,[],"dynamic child has not mounted yet");
 const stopListening=listenForHomeEntryNarration(gesture=>calls.push(["Home",gesture]));
 await Promise.resolve();assert.deepEqual(calls,[["Home",false]]);
 requestHomeEntryNarration(false);assert.equal(calls.length,1,"automatic offers are idempotent");
 requestHomeEntryNarration(true);assert.deepEqual(calls.at(-1),["Home",true],"gesture prime/retry is synchronous");
 stopListening();stopOffering();requestHomeEntryNarration(true);assert.equal(calls.length,2);
});

test("full Home opens normally; optional landing lock respects deep links and browser Back",()=>{
 assert.equal(HOME_ENTRY_EXIT_MS,1250);
 assert.equal(homeEntryAllowed(""),false);
 assert.equal(homeEntryAllowed("?intro=1"),true);
 for(const search of ["?intro=0","?intro=other","?q=hijab","?intro=1&q=hijab","?auth=signup","?intro=1&auth=signup","?next=/profile","?code=auth-code","?history=last"])
  assert.equal(homeEntryAllowed(search),false);
 assert.equal(homeEntryAllowed("","back_forward"),false);
 assert.equal(homeEntryAllowed("?intro=1","back_forward"),true);
});

test("source rotation covers the whole pool and recovers malformed saved indexes",()=>{
 assert.equal(nextEntryIndex(-1,4,.999),3);
 assert.equal(nextEntryIndex(NaN,4,.4),1);
 assert.equal(nextEntryIndex(999,4,0),0);
 for(let prior=0;prior<4;prior++)for(const random of [0,.3,.7,.999]){
  const next=nextEntryIndex(prior,4,random);assert.notEqual(next,prior);assert.ok(next>=0&&next<4);
 }
 assert.equal(nextEntryIndex(0,1),0);
});

test("current product answers use the selected verified facts without conflating shipping and price",()=>{
 assert.match(answerVisibleProduct("Hey how much is this product",product),/USD 25\.00/);
 assert.match(answerVisibleProduct("Is it in stock?",product),/In stock/);
 assert.match(answerVisibleProduct("Where can I buy this?",product),/Haute Hijab/);
 for(const query of ["How much is shipping for this?","What is the total with tax?","Can I return this?","Is this machine washable?","Is this hijab opaque?","Does it come in blue?","Is this available in blue?","Is this available in XL?","Do you have this in red?"]){
  const answer=answerVisibleProduct(query,product);assert.ok(answer,query);assert.match(answer,/not verified|do not have verified|does not verify/i);assert.doesNotMatch(answer,/USD 25/);
 }
 assert.equal(answerVisibleProduct("What is it like to live in Chicago?",product),null);
 assert.equal(answerVisibleProduct("Show me another hijab",product),null);
 assert.equal(answerVisibleProduct("Find a prayer mat instead",product),null);
 assert.match(answerVisibleProduct("How much is this?",{...product,price:""}),/does not include a price/);
});

test("product context follows selection and only its owner may clear it",()=>{
 const a={},b={},stopped=[];showHudHudProduct(a,product,()=>stopped.push("a"));
 assert.match(answerInPlace("How much is this?",{paused:false}),/USD 25/);
 showHudHudProduct(b,{...product,title:"Blue Chiffon Hijab",price:"USD 19.00"},()=>stopped.push("b"));
 showHudHudProduct(a,null);
 assert.match(answerInPlace("How much is this?",{paused:false}),/USD 19/);
 interruptSelectedShopNarration();assert.deepEqual(stopped,["b"],"only the currently shown listing yields its queued/active narration");
 showHudHudProduct(b,null);
 assert.equal(answerInPlace("How much is this?",{paused:false}),null);
 interruptSelectedShopNarration();assert.deepEqual(stopped,["b"],"an ordinary paused story has no shop player to stop");
});

test("paused slide followups carry only the current source and narration, new subjects continue normally",()=>{
 const scene={title:"Domestic cat",source:"Example Museum",imageUrl:"https://example.test/cat.jpg",pageUrl:"https://example.test/cats"};
 const followup=pausedSlideFollowup("Why does this cat purr?",true,"Cats communicate through vocal signals.",scene);
 assert.equal(followup.message,"Why does this cat purr?");assert.match(followup.context,/Example Museum/);assert.match(followup.context,/Cats communicate/);
 assert.match(pausedSlideFollowup("Explain this point",true,"The moon reflects sunlight.",null).context,/text slide/);
 assert.equal(pausedSlideFollowup("Why does this cat purr?",false,"Cats communicate.",scene),null);
 assert.equal(pausedSlideFollowup("Find me a car instead",true,"Cats communicate.",scene),null);
});

test("overlay preserves one mounted Home, existing voice, source loading and one primary action",()=>{
 const page=read("app/search/page.tsx"),overlay=read("app/search/HomeIntroBoundary.tsx");
 assert.equal((page.match(/<HomeIntroBoundary/g)||[]).length,2);
 assert.match(page,/onSignUp=\{\(\)=>openAuth\("signup"\)\}/);
 assert.doesNotMatch(overlay,/createHudHudAiVoicePlayer|SpeechRecognition|getUserMedia|router\.(?:push|replace)|location\.(?:assign|replace)/);
 assert.match(overlay,/useState\(true\)/);assert.doesNotMatch(overlay,/useState\(claim\)/);
 assert.match(overlay,/if\(exit\.current\)return;exit\.current=true/);
 assert.match(overlay,/inert=\{open\|\|undefined\}/);
 const reel=read("app/search/HomeEntryReel.tsx");
 assert.match(overlay,/<HomeEntryReel exiting=\{exiting\} onOpen=\{enter\}\/>/);
 assert.match(reel,/probe\.decode\(\)/);
 assert.match(reel,/current\.ms\+1400/);
 assert.match(reel,/href=\{current.source\}/);
 assert.match(reel,/onClick=\{\(\)=>onOpen\(current.query\)\}/);
 assert.match(reel,/ms:1000,arabic:p.arabic/);
 assert.match(reel,/1muslim-commercial\.mp4/);
 assert.equal((overlay.match(/<button\b/g)||[]).length,1);
 assert.match(overlay,/aria-label="Enter Home"/);
 assert.match(overlay,/hhEntryRingOuter/);assert.match(overlay,/hhEntryIris/);
 assert.match(overlay,/navigator.vibrate\?\.\(12\)/);
 assert.match(overlay,/reduced\?0:HOME_ENTRY_EXIT_MS/);
 assert.doesNotMatch(overlay,/hhEntryPay|hhEntrySound|hhEntryVerse|chapter=94/);
 const lockCss=read("app/search/hudhud-entry.css");
 assert.match(lockCss,/hhEntryUnlock 1\.25s/);
 assert.match(lockCss,/hhEntrySplitLeft \.82s/);
 assert.match(lockCss,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(overlay,/window.dispatchEvent\(new Event\(HOME_ENTRY_REVEALED\)\)/);
 const reply=read("app/search/useHudHudInPlaceReply.ts");
 assert.match(reply,/typeof data.reply==="string"\?data.reply/);
 assert.match(reply,/chat:true/);assert.match(reply,/if\(run!==s.sequence\|\|document.hidden\)return/);
 assert.match(reply,/s.request\?\.abort\(\)/);assert.match(reply,/setChar\(-2\)/);
 assert.match(read("app/search/hudhud-transparent-command-captions.css"),/data-static=true[\s\S]*?animation:none!important;opacity:1!important/);
 assert.doesNotMatch(reply,/setCardReply|setLine|setStoryboard|setHomeStoryboard|setShopSubject/);
 assert.doesNotMatch(reply,/addEventListener\("1muslim:hudhud:user-sound-start"/);
 const shop=read("app/search/HudHudShopHero.tsx"),voice=read("app/search/useHudHudShopNarration.ts");
 assert.match(shop,/products.find\(p=>p.productUrl===selected\)\|\|products\[0\]/);
 assert.match(shop,/showHudHudProduct\(owner,product\|\|null,voice.cancel\)/);
 assert.match(shop,/onInteraction\?\.\(\);voice.cancel\(\)/);
 assert.match(shop,/const hear=\(gesture=false\)=>\{onInteraction\?\.\(\);voice.hear\(gesture\)\}/);
 assert.match(voice,/const cancel=useCallback\(\(\)=>\{\s*stop\(\);setState/);
});

test("2026 iris gate preserves its single enter action and reduced-motion path",()=>{
 const css=read("app/search/hudhud-entry.css");
 const entry=read("app/search/HomeIntroBoundary.tsx");
 assert.match(css,/hhEntryOuterIdle 24s linear infinite/);
 assert.match(css,/hhEntryMiddleIdle 38s linear infinite/);
 assert.match(css,/hhEntryOrbFloat 5s ease-in-out infinite/);
 assert.match(css,/hhEntryOrbRelease/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)[\s\S]*?animation:none!important/);
 assert.match(entry,/aria-label="Enter Home"/);
 assert.match(entry,/reduced\?0:HOME_ENTRY_EXIT_MS/);
 assert.equal(HOME_ENTRY_EXIT_MS,1250);
});


test("Stories intro uses the owner-approved local artwork, with readable full-frame placement and existing HudHud action",()=>{
 const reel=read("app/search/HomeEntryReel.tsx"),css=read("app/search/hudhud-entry.css");
 assert.match(reel,/id:"stories",title:"Stories by HudHud",detail:"Create your own AI character",query:"Tell me about Stories by HudHud and how I can create my own AI character",ms:4500,image:"\/images\/hudhud-stories-intro\.webp"/);
 assert.match(reel,/frame\.id!=="stories"&&<div className="hhEntryReelText">/);
 assert.match(reel,/current\.id!=="stories"&&<span className="hhEntryReelOpen">/);
 assert.match(reel,/onClick=\{\(\)=>onOpen\(current.query\)\}/);
 assert.match(css,/\[data-kind=stories\] img\{object-fit:contain;object-position:center\}/);
 const photo=readFileSync(new URL("../public/images/hudhud-stories-intro.webp",import.meta.url));
 assert.equal(photo.length,234012);assert.equal(photo.toString("ascii",0,4),"RIFF");assert.equal(photo.toString("ascii",8,12),"WEBP");
});
