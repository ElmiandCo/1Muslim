import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudVoiceSearchReview,hudHudSearchReviewPrompt,hudHudSearchPreferenceRead,hudHudSearchPreferenceRecord}
 from "../app/lib/hudhud-voice-search-review.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("The Avengers movie is actionable but asks before an unfamiliar auto-search",()=>{
 const choice=hudHudVoiceSearchReview("The avengers movie");
 assert.deepEqual(choice,{kind:"confirm",query:"The avengers movie"});
 assert.match(hudHudSearchReviewPrompt(choice.query),/green arrow/);
 assert.equal(hudHudVoiceSearchReview("I want to talk about the Avengers movie").kind,"submit");
 assert.equal(hudHudVoiceSearchReview("Tell me about Avengers").kind,"pass"); // Existing full query flow owns it.
});
test("yes clicks the existing search request; no clears instead of submitting",()=>{
 assert.deepEqual(hudHudVoiceSearchReview("Yes","The Avengers movie"),{kind:"submit",query:"The Avengers movie",confirmed:true});
 assert.deepEqual(hudHudVoiceSearchReview("click the green button","The Avengers movie"),{kind:"submit",query:"The Avengers movie",confirmed:true});
 assert.deepEqual(hudHudVoiceSearchReview("No, not the Avengers movie","The Avengers movie"),{kind:"clear",query:"",confirmed:false});
 assert.equal(hudHudVoiceSearchReview("no").kind,"pass");
 assert.equal(hudHudVoiceSearchReview("yes").kind,"pass");
 assert.equal(hudHudVoiceSearchReview("Can you explain how this works?","The Avengers movie").dismissPending,true);
});
test("repeated positive confirmations teach confident auto-search without recording transcripts",()=>{
 const map=new Map();
 const store={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
 assert.equal(hudHudVoiceSearchReview("The Avengers movie","",hudHudSearchPreferenceRead(store,"member-a")).kind,"confirm");
 hudHudSearchPreferenceRecord(store,"member-a","confirm");
 hudHudSearchPreferenceRecord(store,"member-a","confirm");
 assert.equal(hudHudVoiceSearchReview("The Avengers movie","",hudHudSearchPreferenceRead(store,"member-a")).kind,"submit");
 assert.equal(hudHudVoiceSearchReview("The Avengers movie","",hudHudSearchPreferenceRead(store,"member-b")).kind,"confirm");
 hudHudSearchPreferenceRecord(store,"member-a","decline");
 assert.equal(hudHudVoiceSearchReview("The Avengers movie","",hudHudSearchPreferenceRead(store,"member-a")).kind,"confirm");
 const saved=[...map.values()].join(" ");
 assert.doesNotMatch(saved,/Avengers|movie|utterance|transcript/i);
});
test("no implicit risky or accidental public query, no local storage when disabled",()=>{
 for(const phrase of ["My bank account movie","I hate the Avengers movie","yes","no","um","wait","Can you tell me what movie this is?"]){
  assert.equal(hudHudVoiceSearchReview(phrase).kind,"pass",phrase);
 }
 const store={getItem:()=> "off",setItem:()=>{throw Error("should not write")}};
 assert.deepEqual(hudHudSearchPreferenceRead(store,"person"),{confirmations:0,declines:0});
 assert.doesNotThrow(()=>hudHudSearchPreferenceRecord(store,"person","confirm"));
});
test("closed speech drawer is hidden and inert while preserving unsent draft; silent voice tag fades",()=>{
 const shelf=read("app/search/HudHudSpeechShelf.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-speech-shelf.css");
 assert.match(shelf,/useState<HudHudShelfMode>\("hidden"\)/);
 assert.match(shelf,/child\.inert=mode==="hidden";child\.hidden=mode==="hidden"/);
 assert.match(css,/\.shcSpeechShelf\[data-mode="hidden"\]>:not\(\.shcSpeechShelfGrip\)\{display:none!important;pointer-events:none!important\}/);
 assert.match(card,/data-voice-active=\{voiceIndicatorActive\?"true":"false"\}/);
 assert.match(card,/const voiceIndicatorActive=Boolean\(interimWords\|\|speaking\)/);
 assert.match(css,/\[data-voice-active="false"\]/);
});
test("member and guest use existing recognizer, arrow pipeline and pending correction",()=>{
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/lib/use-hudhud-guest-voice-caption.ts");
 const home=read("app/search/SearchGuestHudHudHome.tsx");
 assert.match(member,/hudHudVoiceSearchReview\(raw,pendingSearchReview.current,searchHabit.current\)/);
 assert.match(member,/pendingSearchReview.current=review.query/);
 assert.match(member,/noteSearchChoice\("confirm"\)/);
 assert.match(member,/setSearch\("".*?\)/);
 assert.match(member,/liveVoiceSubmit.current\(query,"hudhud"\)/);
 assert.match(guest,/hudHudVoiceSearchReview\(full,pendingSearch.current,searchHabit.current\)/);
 assert.match(guest,/callbacks.current.onQuestion\(searchReview.query,"search",searchReview.query\)/);
 assert.doesNotMatch(home,/onPreview:topic=>\{onVoiceQuestion\?\.\(topic\)\}/);
 // This feature adds no recognizer; other existing media features are untouched.
});

test("Home drawer overlays the mounted screen without a media lifecycle callback",()=>{
 const member=read("app/search/SearchMemberHome.tsx"),guest=read("app/search/SearchGuestLanding.tsx");
 const drawer=read("app/search/HomeAccountDrawer.tsx");
 const css=read("app/search/home-account-drawer.css");
 for(const home of [guest,member]){
  assert.match(home,/import \{HomeDrawerHeaderEntry\} from "\.\/HomeAccountDrawer";/);
  assert.match(home,/import "\.\/home-account-drawer\.css";/);
  assert.match(home,/<HudHudHomeTheme night=\{night\}\/>/);
  assert.match(home,/<div className="smhExplore" data-home-drawer-motion-surface="true">/);
  assert.doesNotMatch(home,/data-home-drawer-open=|privateContent=\{/);
  assert.equal((home.match(/<HomeDrawerHeaderEntry\b/g)||[]).length,1);
 }
 assert.match(guest,/<HomeDrawerHeaderEntry night=\{night\} account=\{null\} onSignIn=\{onSignIn\} audio=\{\{speaker:/);
 assert.match(guest,/className="smhGuestJoin"/);
 assert.match(member,/<div className="smhHeaderLeft">\{member\?\.id&&<HomeDrawerHeaderEntry night=\{night\} account=\{\{id:member\.id,name:displayName,avatarUrl:avatar\(member\)\}\}/);
 assert.match(member,/onOpenProfile=\{\(\)=>runQuestion\("show my profile","hudhud"\)\}/);
 assert.match(member,/blocked=\{profileSlideOpen\|\|nameEditor\|\|Boolean\(imageStudioPrompt\)\}/);
 assert.match(member,/aria-label="Sign out"/);
 assert.match(drawer,/account:null;onSignIn:\(\)=>void;onOpenProfile\?:never/);
 assert.match(drawer,/<SocialConnectionsWidget\/>/);
 assert.match(drawer,/inert=\{!open\}/);
 assert.doesNotMatch(drawer,/stopAudio\(|stopRecognition\(|setRequest\(|\.pause\(|\.play\(/);
 assert.match(drawer,/data-side=\{motion.side\}/);
 assert.match(drawer,/syncHomeDrawerMotion\(motion,open\)/);
 assert.match(drawer,/HomeDrawerToggleIcon/);
 assert.match(css,/--smh-account-width:min\(82vw,360px\)/);
 assert.doesNotMatch(css,/\[data-home-drawer-motion-surface="true"\][^{}]*\{[^{}]*scale:\.96/);
 assert.doesNotMatch(css,/\.smhPage\[data-home-drawer-open(?:="true")?\]\s*\{[^}]*\b(?:scale|translate|transform)\s*:/);
 assert.match(css,/body:has\(\.hhPanes\[data-full\],\.smhDialogBackdrop,\.smhAudioIntroOverlay,\.gscBackdrop,\.gscSheet/);
 assert.match(drawer,/function HomeDrawerHeaderEntry/);
 assert.match(drawer,/smhHeaderSpeaker smhHomeDrawerToggle/);
 assert.match(drawer,/key=\{props.account\?\.id\?"member:"\+props.account.id:"guest"\}/);
 assert.match(drawer,/privateScope&&privateContent&&<section key=\{privateScope\}/);
 assert.match(drawer,/observer.disconnect\(\)/);
 assert.match(css,/translate:var\(--smh-drawer-drag,0px\) 0/);
 assert.match(css,/backdrop-filter:blur\(12px\)/);
 assert.match(css,/--drawer-bg:rgba\(255,255,255,\.66\)/);
 assert.match(css,/--smh-drawer-top:env\(safe-area-inset-top,0px\)/);
 assert.match(css,/prefers-reduced-motion/);
});

test("Home header places Live ReCents before the logo and speaker beside Day/Night",()=>{
 const member=read("app/search/SearchMemberHome.tsx"),guest=read("app/search/SearchGuestLanding.tsx");
 for(const [source,handler] of [[member,"toggleVoice"],[guest,"onToggleVoice"]]){
  const header=source.match(/<header className="smhHeader">[\s\S]*?<\/header>/)?.[0];
  assert.ok(header);
  const left=header.slice(header.indexOf('<div className="smhHeaderLeft">'),header.indexOf('<nav aria-label="Account shortcuts"'));
  const right=header.slice(header.indexOf('<nav aria-label="Account shortcuts"'));
  assert.equal((header.match(/<HomeDrawerHeaderEntry /g)||[]).length,1);
  assert.equal((header.match(/className="smhHeaderSpeaker"/g)||[]).length,1);
  assert.ok(left.indexOf("<HomeDrawerHeaderEntry ")>=0&&left.indexOf("<HomeDrawerHeaderEntry ")<left.indexOf('<Link className="smhLogo"'),"menu precedes logo");
  assert.doesNotMatch(left,/className="smhHeaderSpeaker"/);
  assert.doesNotMatch(right,/<HomeDrawerHeaderEntry /);
  assert.match(right,/<HudHudHomeTheme night=\{night\}\/>\s*<button type="button"(?: ref=\{headerSpeaker\})? className="smhHeaderSpeaker"/);
  const speaker=right.match(/<button type="button"(?: ref=\{headerSpeaker\})? className="smhHeaderSpeaker"[\s\S]*?<\/button>/)?.[0];
  assert.ok(speaker);
  assert.ok(speaker.includes("onClick={"+handler+"}"));
  assert.match(speaker,/aria-pressed=\{voiceOn\}/);
  assert.match(speaker,/aria-label=\{voiceOn\?"Mute HudHud voice":"Enable HudHud voice"\}/);
  assert.match(speaker,/\{voiceOn\?<\>/);
 }
 assert.match(member,/ref=\{headerSpeaker\} className="smhHeaderSpeaker"/);
 assert.match(member,/headerSpeaker\.current\?\.getBoundingClientRect\(\)/);
 assert.match(member,/<HomeDrawerHeaderEntry night=\{night\} account=\{\{id:member\.id,name:displayName,avatarUrl:avatar\(member\)\}\} requestActivity=\{activity.requestActivity\} requestSessionId=\{activity.requestSessionId\}/);
 assert.match(guest,/<HomeDrawerHeaderEntry night=\{night\} account=\{null\} onSignIn=\{onSignIn\} audio=\{\{speaker:\{enabled:voiceOn,onToggle:onToggleVoice\}/);
});

test("drawer consistently opens and closes on the left edge",async()=>{
 const {syncHomeDrawerMotion}=await import("../app/search/home-drawer-motion.mjs");
 let state={open:false,side:"left",hasOpened:false};
 for(const [open,side] of [[true,"left"],[false,"left"],[true,"left"],[false,"left"],[true,"left"],[false,"left"]]){
  state=syncHomeDrawerMotion(state,open);
  assert.equal(state.open,open);assert.equal(state.side,side);
  assert.equal(syncHomeDrawerMotion(state,open),state);
 }
});


test("drawer private content is fail-closed on close, guest or absent owner",async()=>{
 const {drawerPrivateScope}=await import("../app/search/home-drawer-motion.mjs");
 for(const [open,guest,ownerId,expected] of [[true,false,"member-a","member-a"],[true,false,"member-b","member-b"],[false,false,"member-a",null],[true,true,"member-a",null],[true,false,null,null],[true,false,"",null],[true,false,"  ",null]]){
  assert.equal(drawerPrivateScope(open,guest,ownerId),expected);
 }
});


test("drawer respects global Settings and native media keyboard controls",async()=>{
 const {drawerBoundaryFocus}=await import("../app/search/home-drawer-motion.mjs");
 for(const [position,reverse,target] of [["opener",false,"first"],["opener",true,"last"],["first",true,"opener"],["first",false,null],["last",false,"opener"],["last",true,null],["other",true,null],["other",false,null]])assert.equal(drawerBoundaryFocus(position,reverse),target);
 const drawer=read("app/search/HomeAccountDrawer.tsx"),css=read("app/search/home-account-drawer.css");
 assert.match(drawer,/\.gscBackdrop,\.gscSheet\[aria-modal="true"\]/);
 assert.match(drawer,/fullscreen&&!fullscreen.closest\("\.smhDrawerHost"\)/);
 assert.match(drawer,/drawerBoundaryFocus\(position,event.shiftKey\)/);
 assert.match(drawer,/ref=\{firstControl\}/);assert.match(drawer,/ref=\{lastControl\}/);
 assert.match(drawer,/restoreAfterBlock\.current=true/);
 assert.doesNotMatch(drawer,/nodes\[next\]/);
 assert.match(css,/\.smhHeader:has\(\.smhHomeDrawerToggle\)/);
 assert.doesNotMatch(css,/\.smhPage\[data-home-drawer-open\]/);
});


test("drawer touch gestures are bounded, horizontal and isolated from the active canvas",async()=>{
 const {drawerSwipeDirection}=await import("../app/search/home-drawer-motion.mjs");
 for(const [dx,dy,ms,result] of [[-80,6,160,"left"],[82,8,230,"right"],[48,32,800,"right"],[-47,0,100,null],[90,80,100,null],[2,140,100,null],[70,0,801,null],[70,0,-1,null],[NaN,0,120,null],[70,Infinity,150,null]])assert.equal(drawerSwipeDirection(dx,dy,ms),result);
 const drawer=read("app/search/HomeAccountDrawer.tsx"),css=read("app/search/home-account-drawer.css");
 assert.match(drawer,/if\(!open\|\|event\.pointerType!=="touch"\|\|!event\.isPrimary\)return;/);
 assert.match(drawer,/onPointerCancel:reset,onLostPointerCapture:reset/);
 assert.match(drawer,/drawerShouldClose\(dx,dy,event.timeStamp-from.time,from.width\)/);
 assert.match(drawer,/disabled=\{blocked\} onClick=\{toggle\}/);
 assert.doesNotMatch(drawer,/smhDrawerSwipeGrip/);
 assert.match(css,/\.smhDrawer,\.smhDrawerDismiss\{touch-action:pan-y pinch-zoom\}/);
 assert.doesNotMatch(drawer,/addEventListener\(["'](?:touchstart|touchmove|pointerdown|pointermove)["']/);
});

test("saved chat titles fail closed across accounts, opt-out and malformed responses",async()=>{
 const {decodeSavedChatTitles}=await import("../app/search/home-saved-chat-titles.mjs");
 const a={signedIn:true,ownerId:"a",enabled:true,sessions:[{id:"chat-1",title:"Saved title",lines:["not retained"]},{id:"chat-1",title:"duplicate"},{id:"bad/id",title:"bad"},{id:"empty",title:" "}]};
 assert.deepEqual(decodeSavedChatTitles(a,"a"),{status:"ready",rows:[{id:"chat-1",title:"Saved title"}]});
 for(const value of [a,{...a,ownerId:undefined},{...a,signedIn:false},{...a,enabled:"true"},{...a,sessions:null}])assert.equal(decodeSavedChatTitles(value,"b").status,"unavailable");
 assert.deepEqual(decodeSavedChatTitles({...a,enabled:false},"a"),{status:"off",rows:[]});
 for(const value of [{...a,ownerId:undefined},{...a,signedIn:false},{...a,enabled:"true"},{...a,sessions:null}])assert.equal(decodeSavedChatTitles(value,"a").status,"unavailable");
 assert.equal(decodeSavedChatTitles({...a,sessions:Array.from({length:25},(_,i)=>({id:"chat-"+i,title:"Title "+i}))},"a").rows.length,20);
});
test("saved chats use consent-gated server title projection and abort on identity/visibility changes",()=>{
 const api=read("app/api/hudhud/memory/route.ts"),ui=read("app/search/HomeSavedChats.tsx"),drawer=read("app/search/HomeAccountDrawer.tsx");
 const start=api.indexOf("if(titlesOnly){"),end=api.indexOf("// Even when future memory is paused");
 assert.ok(start>0&&end>start);
 const titleView=api.slice(start,end);
 assert.match(api,/if\(titlesOnly&&user\.is_anonymous\)return reply\(\{signedIn:false,enabled:false,sessions:\[\]\},403\)/);
 assert.match(api,/if\(titlesOnly&&req\.headers\.get\("x-hudhud-owner"\)!==user\.id\)/);
 assert.match(titleView,/preference\?\.enabled!==true/);
 assert.match(titleView,/\.select\("id,title"\)\.eq\("user_id",user\.id\)/);
 assert.doesNotMatch(titleView,/\blines\b/);
 assert.match(titleView,/!containsRestrictedHudHudSecret\(row\.title\)/);
 assert.match(ui,/onAuthStateChange/);
 assert.match(ui,/session\?\.user\?\.id===ownerId&&session\.user\.is_anonymous!==true/);
 assert.match(ui,/const pagehide=\(\)=>clear\("loading"\)/);
 assert.match(ui,/addEventListener\("pagehide",pagehide\)/);
 assert.match(ui,/addEventListener\("pageshow",refresh\)/);
 assert.match(ui,/removeEventListener\("pagehide",pagehide\)/);
 assert.match(ui,/removeEventListener\("pageshow",refresh\)/);
 assert.match(ui,/pending===request&&!request\.signal\.aborted/);
 assert.match(ui,/pending\?\.abort\(\)/);
 assert.match(ui,/visibilitychange/);
 assert.match(ui,/subscription\.unsubscribe\(\)/);
 assert.match(ui,/href="\/hudhud"/);
 assert.doesNotMatch(ui,/localStorage|sessionStorage|\?session=|\.lines\b/);
 assert.match(drawer,/privateScope&&<HomeSavedChats key=\{privateScope\} ownerId=\{privateScope\}/);
});

 test("partial drawer drag follows finger and snaps back until close threshold",async()=>{
 const {drawerDragOffset,drawerShouldClose}=await import("../app/search/home-drawer-motion.mjs");
 assert.equal(drawerDragOffset(-30,2,300),-30);
 assert.equal(drawerDragOffset(40,0,300),0);
 assert.equal(drawerDragOffset(-40,100,300),0);
 assert.equal(drawerDragOffset(-400,0,300),-300);
 for(const [dx,dy,ms,width,expected] of [[-30,0,500,300,false],[-100,0,500,300,false],[-115,0,500,300,true],[-60,1,90,300,true],[50,0,50,300,false],[-100,200,90,300,false]])assert.equal(drawerShouldClose(dx,dy,ms,width),expected);
 });


test("guest drawer uses actual armed power state rather than transient native activity",()=>{
 const hook=read("app/lib/use-hudhud-guest-voice-caption.ts");
 const presenter=read("app/search/SearchGuestHudHudHome.tsx");
 const guest=read("app/search/SearchGuestLanding.tsx");
 const drawer=read("app/search/HomeAccountDrawer.tsx");
 assert.match(hook,/const \[armed,setArmed\]=useState\(false\)/);
 assert.match(hook,/const setWanted=useCallback\(\(value:boolean\)=>\{wanted.current=value;setArmed\(value\)\}/);
 assert.equal((hook.match(/wanted\.current\s*=(?!=)/g)||[]).length,1);
 assert.match(hook,/if\(wanted.current\)\{stopListening\(\);return\}/);
 assert.match(hook,/if\(retry.current\)clearTimeout\(retry.current\);\s*retry.current=null/);
 assert.match(hook,/if\(recognizer.current!==rec\|\|!wanted.current\)return/);
 assert.match(presenter,/registerMicPowerToggle\?\.\(dictation.toggle\)/);
 assert.match(presenter,/onMicPowerStateChange\?\.\(dictation.armed,dictation.active,dictation.available\)/);
 assert.match(presenter,/registerMicToggle\?\.\(dictation.active\?dictation.toggle:dictation.ensureListening\)/);
 assert.match(guest,/microphone:\{enabled:micPower.armed,statusLabel:!micPower.armed/);
 assert.match(guest,/onToggle:\(\)=>micPowerToggle.current\?\.\(\)/);
 assert.match(guest,/Starting \/ reconnecting/);
 assert.match(drawer,/disabled=\{audio.microphone.disabled\} onClick=\{audio.microphone.onToggle\}/);
 assert.match(drawer,/audio.microphone.statusLabel\?\?/);
});

test("actual Home request activity is scoped, deduplicated, bounded and not a prompt store",async()=>{
 const {createHomeRequestActivity,applyHomeRequestActivity,visibleHomeRequestActivity}=await import("../app/search/home-request-activity.mjs");
 const s="11111111-1111-4111-8111-111111111111",s2="22222222-2222-4222-8222-222222222222",owner="33333333-3333-4333-8333-333333333333",other="44444444-4444-4444-8444-444444444444";
 const id=n=>"aaaaaaaa-aaaa-4aaa-8aaa-"+String(n).padStart(12,"0");
 const event=(n,status="running",extra={})=>({sessionId:s,ownerId:null,id:id(n),sequence:n,status,at:n*1000,...extra});
 const empty=createHomeRequestActivity({sessionId:s,ownerId:null}),first=applyHomeRequestActivity(empty,event(1));
 assert.equal(empty.rows.length,0);assert.equal(first.rows[0].status,"running");
 assert.equal(applyHomeRequestActivity(first,event(1)),first);
 const second=applyHomeRequestActivity(first,event(2));
 assert.deepEqual(second.rows.map(r=>r.status),["running","cancelled"]);
 assert.equal(applyHomeRequestActivity(second,event(1,"completed",{at:3000})),second);
 assert.equal(applyHomeRequestActivity(second,event(2,"completed",{at:1999})),second);
 assert.equal(applyHomeRequestActivity(second,event(2,"completed",{at:3000,sessionId:s2})),second);
 const done=applyHomeRequestActivity(second,event(2,"completed",{at:3000,prompt:"private"}));
 assert.deepEqual(done.rows.map(r=>r.status),["completed","cancelled"]);
 assert.equal(applyHomeRequestActivity(done,event(2,"failed",{at:4000})),done);
 assert.equal(Object.hasOwn(done.rows[0],"prompt"),false);
 assert.deepEqual(visibleHomeRequestActivity(done,owner,s),[]);
 assert.deepEqual(visibleHomeRequestActivity(done,null,s2),[]);
 const member=createHomeRequestActivity({sessionId:s,ownerId:owner});
 const active=applyHomeRequestActivity(member,event(1,"running",{ownerId:owner}));
 assert.equal(visibleHomeRequestActivity(active,owner,s).length,1);
 assert.deepEqual(visibleHomeRequestActivity(active,other,s),[]);
 assert.deepEqual(applyHomeRequestActivity(active,event(1,"completed",{ownerId:owner,at:3000})).rows,[]);
 const opted=createHomeRequestActivity({sessionId:s,ownerId:owner,historyConsent:true});
 const optedActive=applyHomeRequestActivity(opted,event(1,"running",{ownerId:owner}));
 assert.equal(applyHomeRequestActivity(optedActive,event(1,"failed",{ownerId:owner,at:3000})).rows[0].status,"failed");
 const revoked=createHomeRequestActivity({sessionId:s2,ownerId:owner});
 assert.equal(applyHomeRequestActivity(revoked,event(1,"completed",{ownerId:owner,at:3000})),revoked);
 let bounded=empty;for(let n=1;n<=25;n++){bounded=applyHomeRequestActivity(bounded,event(n));bounded=applyHomeRequestActivity(bounded,event(n,"completed",{at:n*1000+1}));}
 assert.equal(bounded.rows.length,12);assert.equal(bounded.rows[0].sequence,25);
 assert.equal(createHomeRequestActivity({sessionId:"raw query",ownerId:null}),null);
 assert.equal(applyHomeRequestActivity(empty,event(1,"running",{id:"raw prompt"})),empty);
 assert.equal(applyHomeRequestActivity(empty,event(1,"running",{at:NaN})),empty);
 const polluted={...done,rows:[{...done.rows[0],prompt:"private",url:"private"},...done.rows]};
 assert.equal(visibleHomeRequestActivity(polluted,null,s).length,2);
 assert.equal(Object.hasOwn(visibleHomeRequestActivity(polluted,null,s)[0],"prompt"),false);
 assert.equal(Object.hasOwn(visibleHomeRequestActivity(polluted,null,s)[0],"url"),false);
 const drawer=read("app/search/HomeAccountDrawer.tsx"),css=read("app/search/home-account-drawer.css");
 assert.ok(drawer.includes("Working on your request…"));
 assert.ok(drawer.includes("{open&&(guest||privateScope)&&<HomeRequestActivity"));
 assert.ok(drawer.includes("key={row.id} data-status={row.status}"));
 assert.ok(css.includes("@media(prefers-reduced-motion:reduce){.smhLiveRequest,.smhLiveRequestDot{animation:none!important}}"));
});

test("drawer extends flush to the bottom, keeps safe-area padding and hides unconnected audio meter",()=>{
 const drawer=read("app/search/HomeAccountDrawer.tsx"),css=read("app/search/home-account-drawer.css");
 assert.doesNotMatch(drawer,/smhDrawerSwipeGrip|1Muslim\.Live · HudHud|Live level unavailable/);
 assert.doesNotMatch(css,/smhDrawerSwipeGrip/);
 assert.ok(css.includes("inset:var(--smh-drawer-top) auto 0 0;"));
 assert.ok(css.includes("padding:12px 14px max(18px,env(safe-area-inset-bottom,0px))"));
 assert.ok(drawer.includes('{typeof audio.level==="number"&&Number.isFinite(audio.level)&&<div className="smhDrawerMeter"'));
 assert.ok(drawer.includes('ref={lastControl} className="smhDrawerReturn"'));
 assert.ok(drawer.includes('drawerShouldClose(dx,dy,event.timeStamp-from.time,from.width)'));
});
