import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {HUDHUD_SHAHADA_QUESTION_LIMIT,hudHudShahadaQuickAnswer} from "../app/lib/hudhud-shahada-quick-guidance.ts";

test("explicit Shahada questions receive bounded, relevant, non-generative quick guidance",()=>{
 assert.match(hudHudShahadaQuickAnswer("What does Shahada mean?"),/Allah.*Muhammad/);
 assert.match(hudHudShahadaQuickAnswer("Can I say it in English?"),/Arabic and English/);
 assert.match(hudHudShahadaQuickAnswer("What happens to my recording?"),/private Shahada vault/);
 assert.match(hudHudShahadaQuickAnswer("I need more time"),/restart the 60-second attempt/);
 assert.match(hudHudShahadaQuickAnswer("Safari microphone isn't working"),/written affirmation/);
 assert.equal(hudHudShahadaQuickAnswer("   "),"");
 assert.ok(HUDHUD_SHAHADA_QUESTION_LIMIT<=200);
 assert.match(hudHudShahadaQuickAnswer("What if my car is blue?"),/won't guess at religious rulings/);
});
test("questions remain local and never become verification or surveillance inputs",()=>{
 const lib=readFileSync(new URL("../app/lib/hudhud-shahada-quick-guidance.ts",import.meta.url),"utf8");
 const component=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 assert.doesNotMatch(lib,/fetch\(|localStorage|sessionStorage|speechRecognition|MediaRecorder|hasShahada\(|api\/discover\/ask/);
 assert.match(component,/const openHelp=\(\)=>\{[\s\S]*?stop\(false\);stopGuidance\(\);setState\("help"\)/);
 assert.match(component,/hudHudShahadaQuickAnswer\(helpQuestion\)/);
 assert.match(component,/maxLength=\{HUDHUD_SHAHADA_QUESTION_LIMIT\}/);
 assert.match(component,/Questions are answered on your device and are not sent to a server/);
 assert.match(component,/aria-live="polite"/);
 assert.match(component,/type="submit" disabled=\{!helpQuestion.trim\(\)\}/);
 assert.match(component,/method==="speech-recognition-semantic-match"/,"the existing verification method stays isolated");
});
test("on-demand guidance is accessible and iPhone keyboard-safe",()=>{
 const css=readFileSync(new URL("../app/components/hudhud-shahada-v2.css",import.meta.url),"utf8");
 assert.match(css,/\.hudV2AskRow input\{[^}]*font-size:16px/);
 assert.match(css,/\.hudV2AskRow input\{[^}]*min-height:44px/);
 assert.match(css,/\.hudV2AskGuide :is\(button,input\):focus-visible/);
 assert.match(css,/@media\(forced-colors:active\)/);
 assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
});

import {createShahadaCaptureAttempts} from "../app/lib/shahada-capture-attempts.ts";
test("a cancelled microphone request cannot own a second attempt or save a stale clip",()=>{
 const a=createShahadaCaptureAttempts();const first=a.begin();
 assert.notEqual(first,null);assert.equal(a.begin(),null);
 a.cancel();const second=a.begin();assert.notEqual(first,second);
 assert.equal(a.owns(first),false);assert.equal(a.accept(first),false);
 assert.equal(a.owns(second),true);assert.equal(a.accept(second),true);
 assert.equal(a.begin(),null);assert.equal(a.consume(first),false);
 assert.equal(a.consume(second),true);assert.equal(a.consume(second),false);
 assert.notEqual(a.begin(),null);
});
test("accepted but cancelled recordings cannot save after a later restart",()=>{
 const a=createShahadaCaptureAttempts();const first=a.begin();assert.equal(a.accept(first),true);
 a.cancel();const second=a.begin();assert.equal(a.consume(first),false);
 assert.equal(a.accept(second),true);assert.equal(a.consume(second),true);
});
test("canonical recorder uses actual attempt guards, explicit mic gesture and restart",()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 assert.match(source,/attempts\.current\.owns\(token\)/);
 assert.match(source,/attempts\.current\.consume\(token\)/);
 assert.match(source,/recognizer\.onresult=null;recognizer\.onerror=null;recognizer\.onend=null/);
 assert.match(source,/Restart mic/);
 assert.match(source,/Cancel microphone request/);
 assert.match(source,/document\.addEventListener\("visibilitychange",visibility\)/);
 assert.doesNotMatch(source,/voiceRef\.current/);
});

test("accepted capture timeout releases only its token, permitting a fresh attempt",()=>{
 const a=createShahadaCaptureAttempts();const first=a.begin();
 assert.equal(a.accept(first),true);assert.equal(a.consume(first),true);
 const next=a.begin();assert.notEqual(next,first);assert.equal(a.consume(first),false);
 assert.equal(a.owns(next),true);assert.equal(a.accept(next),true);assert.equal(a.consume(next),true);
});
test("browser capture failures have a bounded recovery and never start unsupported capture",()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 assert.match(source,/setTimeout\(failAccepted,3000\)/);
 assert.match(source,/if\(!attempts.current.consume\(s.token\)\)return/);
 assert.match(source,/recorder.onerror=failCapture/);
 assert.match(source,/else if\(attempts.current.owns\(token\)\)\{\s*failCapture\(\)/);
 assert.match(source,/typeof MediaRecorder==="undefined"\|\|!Voice/);
 assert.match(source,/try\{recognizer.start\(\)\}catch\{failCapture\(\);return\}/);
 assert.match(source,/state!=="checking"&&state!=="help"/);
 assert.match(source,/if\(value&&!heardAnySpeech\)\{heardAnySpeech=true;setHeardSpeech\(true\)\}/);
});


test("cancelled Shahada attempts discard audio and invalidate stale speech guidance",()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 assert.match(source,/guidanceEpoch\.current\+\+;\s*try\{window\.speechSynthesis\?\.cancel\(\)\}/);
 assert.match(source,/active\.current=false;resetTimers\(\);stopGuidance\(\)/);
 assert.match(source,/if\(!accept\)\{[\s\S]*?s\.recorder\.ondataavailable=null;s\.recorder\.onerror=null;s\.recorder\.onstop=null;\s*s\.chunks\.length=0/);
 assert.match(source,/u\.onstart=\(\)=>\{if\(mounted\.current&&guidanceEpoch\.current===epoch\)/);
 assert.match(source,/sample\.onstart=\(\)=>\{if\(mounted\.current&&guidanceEpoch\.current===epoch\)/);
 assert.match(source,/const suspendPrivateCapture=\(\)=>\{[\s\S]*?stopGuidance\(\);[\s\S]*?if\(!attempts\.current\.capturing\(\)&&!session\.current\)return/);
 assert.match(source,/const back=\(\)=>\{stopGuidance\(\);setState\("ready"\)/);
});

test("recording disclosure precedes Start and the guide separates speech recognition from saved completion",()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 const guide=readFileSync(new URL("../app/components/HudHudShahadaGuide.tsx",import.meta.url),"utf8");
 assert.match(source,/className="hudV2PrivacyNote">Your browser may use its speech-recognition service[\s\S]*?without recording\.<\/p>/);
 assert.match(source,/aria-describedby=\{privacyNoteId\}[\s\S]*?\{retryMic\?"Restart microphone":"Start recording"\}/);
 assert.match(source,/setTranscript\(value\)/);
 assert.doesNotMatch(source,/sessionStorage\.setItem\([^\n]*(transcript|typedDeclaration)|localStorage\.setItem\([^\n]*(transcript|typedDeclaration)/);
 assert.match(source,/active\.current=false;resetTimers\(\);stopGuidance\(\);\s*if\(mounted\.current\)setHeardSpeech\(false\)/);
 assert.match(source,/if\(session\.current===s&&e\.data\.size\)s\.chunks\.push\(e\.data\)/);
 assert.match(guide,/state==="recognized"\?<span>Speech recognized<\/span>:/);
 assert.match(guide,/state==="complete"\?<span>Shahada step complete<\/span>:/);
 assert.doesNotMatch(guide,/state==="recognized"\|\|state==="complete"/);
 assert.match(guide,/state==="saving"\?<span>Saving your Shahada step…<\/span>/);
});


import {safeShahadaReturn,selectShahadaReturn} from "../app/lib/shahada-return.ts";
test("post-Shahada return is local, canonical and cannot reopen admission",()=>{
 for(const path of ["/profile","/search?q=hello%20world","/hudhud?q=Qur%27an","/messenger#inbox","/stories/abc","/search?profile=1"]){
  assert.equal(safeShahadaReturn(path),path);
 }
 for(const path of [null,undefined,"","https://evil.example","//evil.example","/\\evil.example","/\t/evil.example","/%2f/evil.example","/%5c/evil.example","/%252f/evil.example","/%00/evil.example","/a/../auth","/%2e%2e/auth","/auth","/auth/callback","/%61uth","/onboarding","/ONBOARDING/","/api/anything","/_next/data","/search?auth=shahada","/search?%61uth=signin","/?code=abc","/search?next=%2Fsearch","/search?shahada=1","/%zz"]){
  assert.equal(safeShahadaReturn(path),"/search",String(path));
 }
});
test("embedded Home and standalone admission use the same guarded return",()=>{
 const home=readFileSync(new URL("../app/search/page.tsx",import.meta.url),"utf8");
 const recorder=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 assert.match(home,/setAuthReturn\(safeShahadaReturn\(next\)\)/);
 assert.match(home,/const next=safeShahadaReturn\(authReturn\)/);
 assert.match(home,/<HudHudShahadaV2 embedded returnTo=/);
 assert.match(recorder,/import \{selectShahadaReturn\} from "\.\.\/lib\/shahada-return"/);
 assert.match(recorder,/return selectShahadaReturn\(window\.location\.pathname,new URLSearchParams\(window\.location\.search\)\.getAll\("return"\),stored,returnTo\)/);
 assert.equal((recorder.match(/router\.replace\(readShahadaReturn\(returnTo,true\)\)/g)||[]).length,2);
 assert.match(recorder,/router\.replace\(readShahadaReturn\(returnTo\)\)/);
 assert.match(recorder,/router\.replace\(readShahadaReturn\(returnTo,false,false\)\)/);
});

import {SHAHADA_NO_WORDS_MS,mergeShahadaSpeech,readShahadaRecognition,shahadaMicHealth,shahadaTranscriptWindow,likelyShahadaSpeech} from "../app/lib/shahada-live-transcript.ts";
import {hasShahada,SHAHADA_ARABIC,SHAHADA_ENGLISH} from "../app/lib/shahada-recognition.ts";
test("live words preserve actual browser interim text while only finalized phrases can pass the existing Shahada gate",()=>{
 const result=readShahadaRecognition([{0:{transcript:"I bear witness"},isFinal:true},{0:{transcript:"that there is no god except Allah"},isFinal:false}]);
 assert.equal(result.text,"I bear witness that there is no god except Allah");assert.equal(result.finalText,"I bear witness");
 assert.equal(hasShahada(result.finalText),false);
 for(const text of [SHAHADA_ENGLISH,SHAHADA_ARABIC]){
  const interim=readShahadaRecognition([{0:{transcript:text},isFinal:false}]);assert.equal(interim.text,text);assert.equal(hasShahada(interim.finalText),false);
  const settled=readShahadaRecognition([{0:{transcript:text},isFinal:true}]);assert.equal(hasShahada(settled.finalText),true);
 }
 assert.equal(mergeShahadaSpeech("I bear witness","bear witness that"),"I bear witness that");
 assert.equal(mergeShahadaSpeech("أشهد أن","أن لا إله"),"أشهد أن لا إله");
});
test("four-second no-word watchdog and rolling live typography have bounded states",()=>{
 assert.equal(SHAHADA_NO_WORDS_MS,4000);
 assert.equal(shahadaMicHealth(3999,0,false),"waiting");assert.equal(shahadaMicHealth(4000,0,false),"empty");
 assert.equal(shahadaMicHealth(5000,4000,true),"active");assert.equal(shahadaMicHealth(8000,4000,true),"paused");
 const text=Array.from({length:30},(_,i)=>"word"+i).join(" ");const window=shahadaTranscriptWindow(text);
 assert.equal(window.hidden,true);assert.equal(window.newest.split(" ").length,13);assert.equal(window.older.split(" ").length,11);assert.ok(window.newest.endsWith("word29"));
 assert.deepEqual(shahadaTranscriptWindow("أشهد أن"),{older:"",newest:"أشهد أن",hidden:false});
});
test("actual mounted stage restarts safely, uses private live words and offers typed affirmation directly",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const source=read("app/components/HudHudShahadaV2.tsx"),guide=read("app/components/HudHudShahadaGuide.tsx");
 assert.match(source,/health==="empty"[\s\S]*?stop\(false\);setRetryMic\(true\);setState\("unavailable"\)/);
 assert.match(source,/hasShahada\(finalValue\)&&!done.current/);
 assert.match(source,/previousFinal=mergeShahadaSpeech\(previousFinal,currentFinal\)/);
 assert.match(source,/transcript=\{state==="typing"\|\|typedDeclaration\?typedDeclaration:transcript\}/);
 assert.match(source,/typedMatch=\{Boolean\(typedDeclaration\)&&hasShahada\(typedDeclaration\)\}/);
 assert.match(guide,/const displayed=immediate\?text:typed/);
 assert.match(guide,/el.scrollTop=el.scrollHeight/);
 assert.match(source,/onClick=\{openTyping\}>Type declaration/);
 assert.match(source,/state==="typing"&&!hasShahada\(typedDeclaration\)/);
 assert.match(source,/active.current\|\|mutedRef.current/);
 assert.match(guide,/hudV2LiveWords/);assert.match(guide,/hudV2OlderWords/);
 assert.match(guide,/Your actual words will appear here as you speak/);
 assert.match(guide,/data-confirmed=\{confirmed/);
});

test("Shahada account changes invalidate pending capture, private text and late completion",()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 for(const marker of ["db.auth.onAuthStateChange((event,session)=>","event===\"SIGNED_OUT\"||(userId.current&&next!==userId.current)","identityEpoch.current++;userId.current=\"\";stop(false)","setAuthBlocked(true);setTranscript(\"\");setTypedDeclaration(\"\");setHelpQuestion(\"\");setHelpAnswer(\"\")","if(!current())return;\n   if(userError||!user||user.id!==owner||user.is_anonymous===true)throw Error(","update(record).eq(\"id\",owner).is(\"shahada_verified_at\",null)\n    .select(\"id,shahada_verified_at\").maybeSingle();\n   if(!current())return;","reminders.current.push(setTimeout(()=>{","subscription.unsubscribe()","authBlocked?<p role=\"alert\">{message}"])assert.ok(source.includes(marker),marker);
});

test("Shahada completion requires confirmation of the saved owner profile",()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 const start=source.indexOf("const finalize=useCallback");
 const end=source.indexOf("const finalizeRef=",start);
 const save=source.slice(start,end);
 assert.match(save,/update\(record\)\.eq\("id",owner\)\.is\("shahada_verified_at",null\)\s*\.select\("id,shahada_verified_at"\)\.maybeSingle\(\)/);
 assert.match(save,/if\(updateError\)throw Error\(/);
 assert.match(save,/if\(!confirmed\|\|confirmed\.id!==owner\|\|!confirmed\.shahada_verified_at\)/);
 assert.match(save,/if\(!confirmed&&path\)await db\.storage/);
 assert.ok(save.indexOf("if(!confirmed||")<save.indexOf('db.rpc("award_profile_badge"'));
 assert.ok(save.indexOf("if(!confirmed||")<save.indexOf('setState("complete")'));
});


test("background and cached Shahada pages clear private words and discard pending accepted audio without interrupting a settled save",()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 const start=source.indexOf("const suspendPrivateCapture=()=>");
 const end=source.indexOf('document.addEventListener("visibilitychange",visibility);',start);
 assert.ok(start>=0&&end>start);
 const block=source.slice(start,end).replace("(event:PageTransitionEvent)","(event)");
 const make=new Function("env", "with(env){"+block+";return {visibility,pagehide,pageshow}}");
 for(const phase of ["permission","capture","accepted","idle","saving"]){
  const changes={};let stops=0,guidance=0;
  const env={document:{hidden:false},attempts:{current:{capturing:()=>phase==="permission"||phase==="capture"}},session:{current:phase==="capture"||phase==="accepted"?{}:null},stop:accept=>{assert.equal(accept,false);stops++},stopGuidance:()=>guidance++,clearPreview:()=>{}};
  for(const name of ["Transcript","TypedDeclaration","HelpQuestion","HelpAnswer","Manual","Terms","HistoryEnabled","HistoryChoice","RetryMic","State","Message"])env["set"+name]=value=>{changes[name]=value};
  const callbacks=make(env);
  callbacks.visibility();callbacks.pageshow({persisted:false});
  assert.equal(guidance,0);assert.deepEqual(changes,{});
  callbacks.pagehide();
  assert.equal(guidance,1);
  for(const name of ["Transcript","TypedDeclaration","HelpQuestion","HelpAnswer"])assert.equal(changes[name],"");
  assert.equal(changes.Manual,false);assert.equal(changes.Terms,false);assert.equal(changes.HistoryEnabled,false);assert.equal(changes.HistoryChoice,"unknown");
  const pending=["permission","capture","accepted"].includes(phase);
  assert.equal(stops,pending?1:0);
  assert.equal(changes.State,pending?"ready":undefined);
  if(pending)assert.equal(changes.RetryMic,true);
  env.document.hidden=true;callbacks.visibility();callbacks.pageshow({persisted:true});
  assert.equal(guidance,3);assert.equal(stops,pending?3:0);
 }
 for(const [event,callback] of [["pagehide","pagehide"],["pageshow","pageshow"]]){
  assert.ok(source.includes('window.addEventListener("'+event+'",'+callback+')'));
  assert.ok(source.includes('window.removeEventListener("'+event+'",'+callback+')'));
 }
});

test("Shahada entry fails closed on unknown profile status or anonymous identity",async()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 const start=source.indexOf("(async()=>{\n   const {data:{user},error}=await db.auth.getUser();");
 const end=source.indexOf("const suspendPrivateCapture",start);
 assert.ok(start>=0&&end>start);
 const initializer=source.slice(start,end).trim().replace(/;$/,"").replace("let initialHistory:HistoryChoice=","let initialHistory=");
 const run=new Function("env","with(env){return "+initializer+"}");
 const member={id:"member-a",is_anonymous:false};
 const cases=[
  {name:"incomplete",user:member,profile:{id:member.id,shahada_verified_at:null},state:"ready"},
  {name:"completed",user:member,profile:{id:member.id,shahada_verified_at:"saved"},state:"complete"},
  {name:"read error",user:member,profile:null,profileError:{message:"offline"},blocked:true},
  {name:"missing",user:member,profile:null,blocked:true},
  {name:"wrong owner",user:member,profile:{id:"member-b",shahada_verified_at:null},blocked:true},
  {name:"anonymous",user:{id:"guest",is_anonymous:true},blocked:true,noRead:true},
  {name:"signed out",user:null,blocked:true,noRead:true},
  {name:"auth error",user:member,userError:{message:"auth"},blocked:true,noRead:true},
  {name:"session mismatch",user:member,observedOwner:"member-b",blocked:true,noRead:true},
  {name:"switched while reading",user:member,profile:{id:member.id,shahada_verified_at:null},stale:true}
 ];
 for(const item of cases){
  let state,blocked=false,read=0,nowCurrent=true;
  const env={previewEpoch:{current:1},initialHistoryGeneration:1,document:{hidden:false},userId:{current:""},observedOwner:item.observedOwner,current:()=>nowCurrent,blockAccount:()=>{blocked=true;env.userId.current=""},setState:v=>{state=v},setMessage:()=>{},readShahadaHistoryChoice:async()=> "initial",setHistoryChoice:()=>{},reminders:{current:[]},setTimeout:()=>1,
   db:{auth:{getUser:async()=>({data:{user:item.user},error:item.userError})},from(table){assert.equal(table,"profiles");read++;return{select(columns){assert.equal(columns,"id,shahada_verified_at");return{eq(key,value){assert.equal(key,"id");assert.equal(value,item.user.id);return{async maybeSingle(){if(item.stale)nowCurrent=false;return{data:item.profile,error:item.profileError}}}}}}}}}};
  await run(env);
  assert.equal(blocked,Boolean(item.blocked),item.name);
  assert.equal(state,item.state,item.name);
  assert.equal(read,item.noRead?0:1,item.name);
  if(item.blocked)assert.equal(env.userId.current,"",item.name);
 }
 assert.match(source,/session\?\.user\?\.is_anonymous===true\)\{blockAccount/);
 assert.match(source,/userError\|\|!user\|\|user\.id!==owner\|\|user\.is_anonymous===true/);
});


test("Shahada recovery preserves the existing optional history choice and account terms",()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 assert.match(source,/const \[historyEnabled,setHistoryEnabled\]=useState\(false\)/);
 assert.match(source,/const begin=useCallback\(async\(\)=>\{\s*if\(!terms\|\|active\.current/);
 assert.match(source,/aria-describedby=\{privacyNoteId\} disabled=\{!terms\|\|historyChoice==="unknown"\}/);
 assert.match(source,/if\(!manual\|\|!terms\|\|\(state==="typing"/);
 const finalize=source.slice(source.indexOf("const finalize=useCallback"),source.indexOf("const finalizeRef="));
 assert.match(finalize,/if\(!terms\)throw Error\(/);
 assert.match(finalize,/await recordOnboardingHistory\(user.id,historyEnabled\);\s*if\(!current\(\)\)return;/);
 assert.ok(finalize.indexOf("user.is_anonymous===true")<finalize.indexOf("await recordOnboardingHistory"));
 assert.ok(finalize.indexOf("await recordOnboardingHistory")<finalize.indexOf('db.storage.from("shahada-safe-vault")'));
 assert.match(source,/setManual\(false\);setTerms\(false\);setHistoryEnabled\(false\);setHeardError/);
 assert.equal((source.match(/\{accountTerms\}/g)||[]).length,2);
 assert.match(source,/\(state==="ready"\|\|state==="unavailable"\)&&accountTerms/);
 assert.match(source,/checked=\{historyEnabled\}/);
 assert.match(source,/Save my HudHud history to my account \(optional, initial choice only\)/);
 assert.match(source,/historyChoice==="initial"\?<label/);
 assert.match(source,/Existing choices can be changed in Settings/);
 assert.match(source,/href="\/privacy"/);
 for(const transition of ["openTyping","openHelp","back"]){const start=source.indexOf("const "+transition+"=");const end=source.indexOf("\n const ",start+1);assert.doesNotMatch(source.slice(start,end),/setTerms\(false\)|setHistoryEnabled\(false\)/);}
});

test("Shahada partial blinker is presentation-only and ordinary speech has no declaration signal",()=>{
 for(const value of ["I bear witness that there is no god","I testify that there is no deity","I witness there is none worthy of worship","I testify that no one worthy of worship","أَشْهَدُ أَنْ لَا إِلَهَ","أشهد أن لا إله إلا الله","ashhadu an la ilaha"])assert.equal(likelyShahadaSpeech(value),true,value);
 for(const value of ["","hello how are you","I bear witness in court","I testify that this is true","I testify that no one was there","I believe there is no god","what does I bear witness that there is no god mean","أشهد أن هذا صحيح","هل أشهد أن لا إله","ashhadu today","لا إله"])assert.equal(likelyShahadaSpeech(value),false,value);
 const guide=readFileSync(new URL("../app/components/HudHudShahadaGuide.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/components/hudhud-shahada-v2.css",import.meta.url),"utf8");
 for(const marker of ["confirmed?\"confirmed\":!typedSource&&state===\"listening\"&&likelyShahadaSpeech(transcript)?\"partial\":\"none\"","data-shahada-signal={signal}"])assert.ok(guide.includes(marker),marker);
 for(const marker of ["[data-shahada-signal=partial] .hudV2DeclarationSignal i","@media(prefers-reduced-motion:reduce){.hudV2DeclarationSignal i{animation:none!important}}"])assert.ok(css.includes(marker),marker);
});

import {shahadaVoiceLevel,shahadaClock} from "../app/lib/shahada-capture-media.ts";
test("Shahada waveform measures actual samples and elapsed playback clock",()=>{
 assert.equal(shahadaVoiceLevel(new Uint8Array()),0);
 assert.equal(shahadaVoiceLevel(new Uint8Array([128,128,128])),0);
 assert.equal(shahadaVoiceLevel(new Uint8Array([0,255])),1);
 assert.ok(shahadaVoiceLevel(new Uint8Array([126,130]))>0);
 assert.ok(shahadaVoiceLevel(new Uint8Array([126,130]))<shahadaVoiceLevel(new Uint8Array([100,156])));
 assert.equal(shahadaClock(0),"0:00");assert.equal(shahadaClock(65.9),"1:05");
 assert.equal(shahadaClock(-1),"0:00");assert.equal(shahadaClock(Infinity),"0:00");
});
test("mounted Shahada recorder uses existing stream and playback waits for confirmed private save",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const source=read("app/components/HudHudShahadaV2.tsx"),guide=read("app/components/HudHudShahadaGuide.tsx"),media=read("app/components/ShahadaCaptureMedia.tsx"),css=read("app/components/hudhud-shahada-v2.css");
 assert.match(source,/stream=\{state==="listening"\?session\.current\?\.stream/);
 assert.doesNotMatch(media,/getUserMedia\(|new MediaRecorder|\.connect\(.*destination|fetch\(|localStorage|sessionStorage|autoPlay/);
 assert.match(media,/getByteTimeDomainData\(samples\)/);
 assert.match(media,/cancelAnimationFrame\(frame\)/);
 assert.match(media,/context\.close\(\)/);
 const save=source.slice(source.indexOf("const finalize=useCallback"),source.indexOf("const finalizeRef="));
 assert.ok(save.indexOf("if(!confirmed||")<save.indexOf("URL.createObjectURL(clip)"));
 assert.match(save,/current\(\)&&!document.hidden&&previewEpoch.current===previewGeneration/);
 assert.match(save,/setReviewPending\(true\);[\s\S]*?return;\s*\}\s*reminders.current.push/);
 assert.match(source,/URL.revokeObjectURL\(previewRef.current\)/);
 assert.match(source,/player.pause\(\);player.removeAttribute\("src"\);player.load\(\)/);
 assert.match(source,/stopGuidance\(\);clearPreview\(\);\s*setTranscript/);
 assert.ok(guide.indexOf("{recording}")<guide.indexOf('className="hudV2LiveWords"'));
 assert.ok(guide.indexOf("{playback}")<guide.indexOf('className={"hudV2GuideTypewriter'));
 assert.match(css,/\.hudV2Shahada \.hudV2GuideCard\{[^}]*background:transparent/);
 assert.match(css,/\.hudV2CaptureCollapse\[data-active=true\]/);
});

import {requestShahadaMicrophone,observeShahadaAudioTracks} from "../app/lib/shahada-capture-attempts.ts";
test("cancel and remount cannot launch overlapping native Shahada permission requests",async()=>{
 const original=createShahadaCaptureAttempts(),replacement=createShahadaCaptureAttempts();
 const first=original.begin();let calls=0,resolvePermission;
 const pending=requestShahadaMicrophone(()=>{calls++;return new Promise(resolve=>{resolvePermission=resolve})});
 original.cancel();
 const next=replacement.begin();
 assert.notEqual(next,null);
 assert.equal(requestShahadaMicrophone(()=>{calls++;return Promise.resolve("unexpected")}),null);
 assert.equal(calls,1);
 assert.equal(original.owns(first),false);
 replacement.cancel();
 resolvePermission("late stream");assert.equal(await pending,"late stream");
 assert.equal(await requestShahadaMicrophone(()=>{calls++;return Promise.resolve("new stream")}),"new stream");
 assert.equal(calls,2);
});
test("Shahada native permission lease releases after denial or synchronous failure",async()=>{
 const failure=new Error("permission denied");
 await assert.rejects(requestShahadaMicrophone(()=>Promise.reject(failure)),/permission denied/);
 assert.throws(()=>requestShahadaMicrophone(()=>{throw failure}),/permission denied/);
 assert.equal(await requestShahadaMicrophone(()=>Promise.resolve("retry")),"retry");
});
test("mounted Shahada reserves native permission before awaiting and retains stale-track cleanup",()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 assert.ok(source.includes("const permission=requestShahadaMicrophone(()=>navigatorMedia.getUserMedia("));
 assert.ok(source.includes('if(!permission){\n    attempts.current.cancel();setRetryMic(true);setState("unavailable");'));
 assert.ok(source.includes("const stream=await permission;"));
 assert.ok(source.includes("if(!mounted.current||!attempts.current.owns(token)){stream.getTracks().forEach(t=>t.stop());return}"));
});

test('explicit canonical profile return overrides stale prior-work storage without allowing arbitrary destinations',()=>{
 const choose=(path,query,stored=null,fallback='/search')=>selectShahadaReturn(path,new URLSearchParams(query).getAll('return'),stored,fallback);
 assert.equal(choose('/onboarding','?return=profile','/stories/old'),'/profile');
 assert.equal(choose('/onboarding/','?return=profile','https://evil.example'),'/profile');
 assert.equal(choose('/onboarding','?return=pr%6Ffile'),'/profile');
 assert.equal(choose('/onboarding','?return=profile&return=profile','/hudhud'),'/hudhud');
 assert.equal(choose('/onboarding','?return=profile&return=//evil.example'),'/search');
 assert.equal(choose('/onboarding','?return=https://evil.example'),'/search');
 assert.equal(choose('/onboarding','?return=/profile'),'/search');
 assert.equal(choose('/search','?return=profile','/stories'),'/stories');
 assert.equal(choose('/onboarding','?method=audio','/hudhud?q=hello'),'/hudhud?q=hello');
 assert.equal(choose('/onboarding','?method=audio','/auth/callback'),'/search');
 assert.equal(choose('/onboarding','?method=audio',null,'/profile'),'/profile');
 assert.equal(choose('/onboarding','?method=audio',null,'//evil.example'),'/search');
});

test("uncertain Shahada completion closes capture until fresh entry and concurrent verification is never overwritten",async()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 const section=source.slice(source.indexOf("const finalize=useCallback"),source.indexOf("const finalizeRef=")).trim();
 const body=section.slice(section.indexOf("=>{")+3,section.lastIndexOf(" },[")).replace("let path:string|null=null","let path=null").replace("const record:Record<string,string|null>=","const record=");
 async function run(scenario){
  const owner={current:"member-a"},epoch={current:1},saved={current:false};
  const previewEpoch={current:0},visibility={hidden:false};
  let blocked=false,history=0,uploads=0,updates=0,verified=scenario==="preverified",removes=0,cas=false,state="",effectiveHistory=scenario==="existing-disabled"?"disabled":scenario==="existing-enabled"?"enabled":"initial",historyUi="initial";
  const readQuery={eq(key,value){assert.equal(key,"id");assert.equal(value,"member-a");return this},async maybeSingle(){return {data:{id:"member-a",shahada_verified_at:verified?"saved":null},error:scenario==="precheck-error"?{}:null}}};
  const writeQuery={eq(key,value){assert.equal(key,"id");assert.equal(value,"member-a");return this},is(key,value){assert.equal(key,"shahada_verified_at");assert.equal(value,null);cas=true;return this},select(){return this},async maybeSingle(){
   if(scenario==="race")verified=true;
   if(cas&&verified)return {data:null,error:null};
   verified=true;
   if(scenario==="throw-after-commit")throw Error("lost");
   if(scenario==="transport-lost-after-commit")return {data:null,error:{}};
   return {data:{id:"member-a",shahada_verified_at:"saved"},error:null};
  }};
  const db={auth:{getUser:async()=>({data:{user:{id:"member-a"}}})},storage:{from:()=>({upload:async()=>{uploads++;if(scenario==="hidden-upload-error")visibility.hidden=true;return {error:scenario.endsWith("upload-error")?{}:null}},remove:async()=>{removes++;return {error:null}}})},from:()=>({select:()=>readQuery,update:()=>{updates++;return writeQuery}}),rpc:async()=>({})};
  const vars={userId:owner,identityEpoch:epoch,previewEpoch,mounted:{current:true},saved,createClient:()=>db,terms:true,historyEnabled:scenario==="existing-disabled",historyChoice:["unknown-no-row","existing-disabled"].includes(scenario)?"unknown":"initial",setHistoryChoice:x=>historyUi=x,readShahadaHistoryChoice:async()=>{if(scenario==="suspended-lookup-upload-error"||(scenario==="suspended-write-upload-error"&&history>0)){previewEpoch.current++;historyUi="unknown"}return effectiveHistory},recordOnboardingHistory:async()=>{history++;effectiveHistory="disabled";if(scenario==="lost-history-reply")throw Error("lost history reply")},language:"en",setState:x=>state=x,setMessage:()=>{},setAuthBlocked:x=>blocked=x,setTerms:()=>{},setHistoryEnabled:()=>{},setTranscript:()=>{},setTypedDeclaration:()=>{},setHelpQuestion:()=>{},setHelpAnswer:()=>{},setManual:()=>{},sessionStorage:{setItem:()=>{}},window:{dispatchEvent:()=>{}},Event:class{},setReviewPending:()=>{},document:visibility,previewRef:{current:null},setPreviewUrl:()=>{},reminders:{current:[]},setTimeout:()=>0,onComplete:null,router:{replace:()=>{}},readShahadaReturn:()=>"/search",URL:{createObjectURL:()=>""}};
  const fn=new Function(...Object.keys(vars),"method","clip","return (async()=>{"+body+"})()");
  await fn(...Object.values(vars),"speech-recognition-semantic-match",{size:10,type:"audio/webm"});
  return {scenario,blocked,saved:saved.current,owner:owner.current,history,uploads,updates,verified,cas,removes,state,historyUi,effectiveHistory};
 }
 const results=[];
 for(const scenario of ["success","transport-lost-after-commit","throw-after-commit","preverified","precheck-error","race","upload-error"])results.push(await run(scenario));
 assert.equal(results[0].state,"complete");assert.equal(results[0].cas,true);assert.equal(results[0].uploads,1);assert.equal(results[0].blocked,false);
 for(const x of results.slice(1,6)){assert.equal(x.blocked,true,x.scenario);assert.equal(x.saved,true,x.scenario);assert.equal(x.owner,"",x.scenario)}
 for(const x of results.slice(3,5)){assert.equal(x.uploads,0);assert.equal(x.history,0);assert.equal(x.updates,0)}
 assert.equal(results[5].removes,1);assert.equal(results[5].cas,true);
 assert.equal(results[1].removes,0);assert.equal(results[2].removes,0);
 assert.equal(results[6].blocked,false);assert.equal(results[6].saved,false);assert.equal(results[6].historyUi,"disabled");
 for(const scenario of ["existing-enabled","existing-disabled"]){const x=await run(scenario);assert.equal(x.history,0,scenario);assert.equal(x.state,"complete");assert.equal(x.historyUi,x.effectiveHistory)}
 const lost=await run("lost-history-reply");assert.equal(lost.historyUi,"unknown");assert.equal(lost.uploads,0);assert.equal(lost.saved,false);assert.equal(lost.effectiveHistory,"disabled");
 const unknown=await run("unknown-no-row");assert.equal(unknown.history,0);assert.equal(unknown.uploads,0);assert.equal(unknown.historyUi,"initial");
 for(const scenario of ["suspended-lookup-upload-error","suspended-write-upload-error","hidden-upload-error"]){const x=await run(scenario);assert.equal(x.uploads,1,scenario);assert.equal(x.updates,0,scenario);assert.equal(x.saved,false,scenario);assert.equal(x.blocked,false,scenario);assert.equal(x.historyUi,"unknown",scenario)}
});


test("Shahada reads only the existing owner-scoped history preference and rejects unknown state",async()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 const start=source.indexOf("async function readShahadaHistoryChoice(");
 const end=source.indexOf("\n}",start);
 const body=source.slice(source.indexOf("{\n",start)+2,end);
 const read=new Function("db","owner","return (async()=>{"+body+"})()");
 for(const [data,error,expected] of [[null,null,"initial"],[{enabled:true},null,"enabled"],[{enabled:false},null,"disabled"],[{enabled:"false"},null,null],[null,{},null]]){
  const db={from(table){assert.equal(table,"hudhud_memory_preferences");return{select(columns){assert.equal(columns,"enabled");return{eq(key,value){assert.equal(key,"user_id");assert.equal(value,"member-a");return{maybeSingle:async()=>({data,error})}}}}}}};
  if(expected)assert.equal(await read(db,"member-a"),expected);else await assert.rejects(read(db,"member-a"),/Could not confirm/);
 }
});

test("Shahada rechecks unknown history before another capture or affirmation and drops stale replies",async()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 const start=source.indexOf("const refreshHistoryChoice=useCallback(async()=>{");
 const end=source.indexOf(" },[]);",start);
 assert.ok(start>=0&&end>start);
 const body=source.slice(source.indexOf("=>{",start)+3,end);
 const run=new Function("env","with(env){return (async()=>{"+body+"})()}");
 for(const scenario of ["initial","enabled","disabled","denied","account-switch","pagehide","anonymous","hidden","saving","superseded"]){
  const state={choice:"unknown",checked:true,error:false,reads:0};
  const env={userId:{current:"member-a"},identityEpoch:{current:1},previewEpoch:{current:1},historyCheckSerial:{current:0},mounted:{current:true},document:{hidden:scenario==="hidden"},saved:{current:scenario==="saving"},setHistoryCheckError:x=>state.error=x,setHistoryEnabled:x=>state.checked=x,setHistoryChoice:x=>state.choice=x,createClient:()=>({auth:{getUser:async()=>({data:{user:{id:"member-a",is_anonymous:scenario==="anonymous"}}})}}),readShahadaHistoryChoice:async(db,owner)=>{
   assert.equal(owner,"member-a");state.reads++;
   if(scenario==="denied")throw Error("denied");
   if(scenario==="account-switch")env.identityEpoch.current++;
   if(scenario==="pagehide")env.previewEpoch.current++;
   if(scenario==="superseded")env.historyCheckSerial.current++;
   return ["initial","enabled","disabled"].includes(scenario)?scenario:"enabled";
  }};
  await run(env);
  const success=["initial","enabled","disabled"].includes(scenario);
  assert.equal(state.choice,success?scenario:"unknown",scenario);
  assert.equal(state.checked,!success,scenario);
  assert.equal(state.error,["denied","anonymous"].includes(scenario),scenario);
  assert.equal(state.reads,["anonymous","hidden","saving"].includes(scenario)?0:1,scenario);
 }
 const begin=source.slice(source.indexOf("const begin=useCallback"),source.indexOf("const openTyping="));
 assert.ok(begin.indexOf('historyChoice==="unknown"')>=0&&begin.indexOf('historyChoice==="unknown"')<begin.indexOf("requestShahadaMicrophone("));
 assert.match(source,/if\(!manual\|\|!terms\|\|\(state==="typing"&&!hasShahada\(typedDeclaration\)\)\|\|historyChoice==="unknown"\)return/);
 assert.match(source,/onClick=\{\(\)=>void refreshHistoryChoice\(\)\}>Check history preference/);
 assert.doesNotMatch(body,/recordOnboardingHistory|\.upload\(|\.update\(/);
});


test("Shahada initial history lookup never restores a choice across page suspension",async()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 assert.ok(source.indexOf("const initialHistoryGeneration=previewEpoch.current;")<source.indexOf("const {data:{subscription}}=db.auth.onAuthStateChange"));
 const start=source.indexOf("   // An entry read can outlive pagehide");
 const end=source.indexOf("\n  })().catch",start);
 assert.ok(start>=0&&end>start);
 const body=source.slice(start,end).replace("let initialHistory:HistoryChoice=","let initialHistory=");
 const run=new Function("env","with(env){return (async()=>{"+body+"})()}");
 for(const scenario of ["normal","hidden-before","suspended-before","suspended-during","stale-denial","account-switch","fresh-denial"]){
  const state={choice:"unknown",reads:0,ready:false,message:"",ownerCurrent:true};
  const env={current:()=>state.ownerCurrent,previewEpoch:{current:scenario==="suspended-before"?2:1},initialHistoryGeneration:1,document:{hidden:scenario==="hidden-before"},db:{},user:{id:"member-a"},setHistoryChoice:v=>state.choice=v,setState:v=>state.ready=v==="ready",setMessage:v=>state.message=v,readShahadaHistoryChoice:async(db,id)=>{
   assert.equal(id,"member-a");state.reads++;
   if(["suspended-during","stale-denial"].includes(scenario))env.previewEpoch.current++;
   if(scenario==="account-switch")state.ownerCurrent=false;
   if(["stale-denial","fresh-denial"].includes(scenario))throw Error("denied");
   return "enabled";
  }};
  if(scenario==="fresh-denial"){await assert.rejects(run(env),/denied/);assert.equal(state.ready,false);continue}
  await run(env);
  assert.equal(state.choice,scenario==="normal"?"enabled":"unknown",scenario);
  assert.equal(state.ready,scenario!=="account-switch",scenario);
  assert.equal(state.reads,["hidden-before","suspended-before"].includes(scenario)?0:1,scenario);
  if(state.ready&&scenario!=="normal")assert.match(state.message,/Check your saved history preference/);
 }
});

test("microphone track loss stops only its owning Shahada attempt and permits fresh capture",()=>{
 class Track {
  readyState="live";handlers=new Set();
  addEventListener(type,fn){assert.equal(type,"ended");this.handlers.add(fn)}
  removeEventListener(type,fn){assert.equal(type,"ended");this.handlers.delete(fn)}
  end(){this.readyState="ended";for(const fn of [...this.handlers])fn()}
 }
 let losses=0;const a=new Track(),b=new Track();
 const first=observeShahadaAudioTracks([a,b],()=>losses++);
 assert.equal(first.check(),true);
 const stale=[...a.handlers][0];
 a.end();assert.equal(losses,1);assert.equal(a.handlers.size,0);assert.equal(b.handlers.size,0);
 b.end();stale();first.detach();assert.equal(losses,1);
 const fresh=new Track(),second=observeShahadaAudioTracks([fresh],()=>losses++);
 assert.equal(second.check(),true);stale();assert.equal(losses,1);
 second.detach();fresh.end();assert.equal(losses,1);assert.equal(fresh.handlers.size,0);
 const ended=new Track();ended.end();
 const invalid=observeShahadaAudioTracks([ended],()=>losses++);
 assert.equal(invalid.check(),false);assert.equal(losses,2);assert.equal(ended.handlers.size,0);
 assert.equal(observeShahadaAudioTracks([],()=>losses++).check(),false);assert.equal(losses,3);
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 assert.match(source,/observeShahadaAudioTracks\(stream\.getAudioTracks\(\),failCapture\)/);
 assert.match(source,/s\.detachTrackEnds=trackObserver\.detach;\s*if\(!trackObserver\.check\(\)\)return;/);
 assert.match(source,/if\(!s\)return;\s*s\.detachTrackEnds\(\)/);
 assert.match(source,/recorder\.onstop=\(\)=>\{\s*s\.detachTrackEnds\(\)/);
 assert.match(source,/if\(!attempts\.current\.owns\(token\)\|\|session\.current!==s\)return;\s*stop\(false\)/);
});

test("Shahada recorder falls back to native MIME on unsupported or misleading browser capability reports",()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 const start=source.indexOf('   const mime=["audio/mp4"');
 const end=source.indexOf("\n   const s={token,stream,recorder",start);
 assert.ok(start>=0&&end>start);
 const body=source.slice(start,end).replace("let recorder:MediaRecorder;","let recorder;").replace("let requestedMime:string|undefined;","let requestedMime;");
 const make=new Function("MediaRecorder","stream",body+"\nreturn {recorder,requestedMime};");
 for(const scenario of ["supported","missing-probe","throwing-probe","reject-preferred","reject-both","no-supported"]){
  const stream={id:"one-granted-stream"},calls=[];
  class Recorder{
   constructor(s,options){
    assert.equal(s,stream);calls.push(options?.mimeType??"default");
    if(scenario==="reject-both"||(scenario==="reject-preferred"&&options?.mimeType))throw Error("constructor rejected");
    this.mimeType=options?.mimeType??"audio/webm";
   }
  }
  if(scenario!=="missing-probe")Recorder.isTypeSupported=()=>{
   if(scenario==="throwing-probe")throw Error("probe rejected");
   return scenario!=="no-supported";
  };
  if(scenario==="reject-both")assert.throws(()=>make(Recorder,stream),/constructor rejected/);
  else{
   const {recorder,requestedMime}=make(Recorder,stream);
   assert.equal(recorder.mimeType,scenario==="supported"?"audio/mp4":"audio/webm",scenario);
   assert.equal(requestedMime,scenario==="supported"?"audio/mp4":undefined,scenario);
  }
  assert.deepEqual(calls,["reject-preferred","reject-both"].includes(scenario)?["audio/mp4","default"]:scenario==="supported"?["audio/mp4"]:["default"],scenario);
 }
 assert.match(source,/const recordedMime=recorder\.mimeType\|\|s\.chunks\.find\([\s\S]*?\?\.type\|\|requestedMime;/);
 assert.match(source,/if\(!recordedMime\)\{[\s\S]*?setState\("unavailable"\)[\s\S]*?return;/);
 assert.match(source,/new Blob\(s\.chunks,\{type:recordedMime\}\)/);
});


test("Shahada accepted recorder with empty audio retries locally without invoking private finalization",()=>{
 const source=readFileSync(new URL("../app/components/HudHudShahadaV2.tsx",import.meta.url),"utf8");
 const start=source.indexOf("   recorder.onstop=()=>{");
 const end=source.indexOf("\n   recorder.start(250);",start);
 assert.ok(start>=0&&end>start);
 const body=source.slice(start,end).replace("(chunk):chunk is Blob=>","(chunk)=>");
 const run=new Function("env","with(env){"+body+";recorder.onstop()}");
 for(const scenario of ["empty","valid","no-format","stale","unmounted"]){
  const result={finalize:0,size:0,retry:false,state:"recognized",message:"",stops:0,detach:0,reset:0};
  const recorder={mimeType:scenario==="no-format"?"":"audio/webm"};
  const s={detachTrackEnds:()=>result.detach++,stream:{getTracks:()=>[{stop:()=>result.stops++}]},chunks:["valid","stale"].includes(scenario)?[new Blob(["sample"],{type:"audio/webm"})]:[]};
  const env={recorder,s,attempts:{current:{consume:()=>scenario!=="stale",owns:()=>false}},token:1,resetTimers:()=>result.reset++,session:{current:s},mounted:{current:scenario!=="unmounted"},requestedMime:undefined,setRetryMic:v=>result.retry=v,setState:v=>result.state=v,setMessage:v=>result.message=v,finalizeRef:{current:(method,clip)=>{assert.equal(method,"speech-recognition-semantic-match");result.finalize++;result.size=clip.size}},failCapture:()=>assert.fail("unexpected failure"),Blob};
  run(env);
  assert.equal(result.finalize,scenario==="valid"?1:0,scenario);
  assert.equal(result.size,scenario==="valid"?6:0,scenario);
  assert.equal(result.retry,["empty","no-format"].includes(scenario),scenario);
  assert.equal(result.state,result.retry?"unavailable":"recognized",scenario);
  assert.equal(result.stops,1,scenario);assert.equal(result.detach,1,scenario);
  assert.equal(result.reset,scenario==="stale"?0:1,scenario);
  if(scenario==="empty"){assert.match(result.message,/couldn't capture your audio/);assert.equal(s.chunks.length,0);assert.equal(env.session.current,null)}
 }
});
