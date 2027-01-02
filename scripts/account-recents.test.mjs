import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {readDrawerOrbPose,planDrawerOrbPath,sampleDrawerOrbPath,reverseDrawerOrbPath} from "../app/search/home-drawer-orb.mjs";
import {recentTargetForLocation,recentTargetView,decodeRecentTarget,recentStorageKey,appendAccountRecent,readAccountRecents,groupAccountRecents,ACCOUNT_RECENTS_MAX,ACCOUNT_RECENTS_MAX_AGE} from "../app/lib/account-recents.mjs";
const id="00000000-0000-4000-8000-000000000001",other="00000000-0000-4000-8000-000000000002";
test("first-party routes use explicit deep links without copying search, identity or secret data",()=>{
 assert.equal(recentTargetView(recentTargetForLocation("/profile","?section=muslimeen&member="+id+"&password=secret")).href,"/profile?section=muslimeen&member="+id);
 assert.equal(recentTargetView(recentTargetForLocation("/pulse","?post="+id+"&q=private")).href,"/pulse?post="+id);
 assert.equal(recentTargetView(recentTargetForLocation("/messages","?conversation="+id+"&body=secret")).href,"/messages?conversation="+id);
 for(const path of ["/auth","/payment","/membership","/admin","/messages/call/"+id,"//evil.test","/reset","/unknown"])assert.equal(recentTargetForLocation(path,"?token=secret"),null);
 assert.equal(recentTargetView(recentTargetForLocation("/search","?q=private")).href,"/search");
 assert.equal(decodeRecentTarget({kind:"post",targetId:"javascript:alert(1)"}),null);
 assert.equal(decodeRecentTarget({kind:"page",page:"__proto__"}),null);
 assert.notEqual(recentStorageKey(id),recentStorageKey(other));assert.equal(recentStorageKey("guest"),null);
});
test("groups real bounded metadata, preserves actual time and drops old or malformed rows",()=>{
 const now=Date.now(),a={kind:"post",targetId:id},b={kind:"page",page:"shop"};
 const rows=appendAccountRecent(appendAccountRecent([],a,id,now-1),b,other,now);
 assert.deepEqual(groupAccountRecents(rows).map(g=>[g.group,g.items.length]),[["1Shop",1],["1PuLsE",1]]);
 assert.equal(readAccountRecents(JSON.stringify([{id,at:now-ACCOUNT_RECENTS_MAX_AGE-1,target:a},{id:other,at:now+1,target:b}]),now).length,0);
 assert.deepEqual(readAccountRecents("{",now),[]);
 assert.deepEqual(decodeRecentTarget({kind:"messageDeleted",targetId:id,body:"deleted text",secret:"abc"}),{kind:"messageDeleted",targetId:id});
 let many=[];for(let n=0;n<60;n++)many=appendAccountRecent(many,{kind:"searchCompleted"},`00000000-0000-4000-8000-${String(n).padStart(12,"0")}`,now+n);
 assert.equal(many.length,ACCOUNT_RECENTS_MAX);
});
test("mounted separately from optional AI memory, with verified owner and no broad event interception",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const layout=read("app/layout.tsx"),capture=read("app/components/AccountRecentCapture.tsx"),drawer=read("app/search/HomeAccountDrawer.tsx"),ribbon=read("app/search/HudHudConversationRibbon.tsx");
 assert.ok(layout.includes("<AccountRecentCapture/>"));assert.ok(capture.includes("db.auth.getUser()"));assert.ok(capture.includes("detail?.ownerId!==owner.current"));
 assert.doesNotMatch(capture,/addEventListener\("(?:input|keydown|submit|click)"|document\.cookie|window\.fetch/);
 assert.ok(drawer.includes("<AccountRecentGroups"));assert.ok(drawer.includes("<HomeSavedChats"));
 assert.doesNotMatch(ribbon,/Tap to talk|hhIdleTypography|hhConversationNav/);assert.ok(ribbon.includes("onNavigate?.(direction)"));
});

test("device activity requires a distinct affirmative versioned choice, never a legacy pause flag",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const client=read("app/lib/account-recents-client.ts"),groups=read("app/search/AccountRecentGroups.tsx"),layout=read("app/layout.tsx");
 assert.match(client,/RECENTS_CONSENT_SUFFIX=":consent:2026-12-22"/);
 assert.match(client,/getItem\(key\+RECENTS_CONSENT_SUFFIX\)===RECENTS_CONSENT_VALUE/);
 assert.match(client,/hasDeviceRecentConsent\(key\)&&localStorage\.getItem\(key\+RECENTS_PAUSE_SUFFIX\)==="0"/);
 assert.equal((client.match(/if\(!mayWriteDeviceRecent\(key\)\)return false;/g)||[]).length,2);
 assert.match(groups,/setRows\(allowed\?readAccountRecents\(localStorage\.getItem\(key\)\):\[\]\)/);
 assert.match(groups,/if\(action==="clear"\)[\s\S]*?setItem\(key\+RECENTS_PAUSE_SUFFIX,"1"\);localStorage\.removeItem\(key\+RECENTS_CONSENT_SUFFIX\);localStorage\.removeItem\(key\)/);
 assert.match(groups,/else if\(action==="enable"\)[\s\S]*?localStorage\.removeItem\(key\);\s*localStorage\.setItem\(key\+RECENTS_CONSENT_SUFFIX,RECENTS_CONSENT_VALUE\)/);
 assert.match(groups,/if\(!hasDeviceRecentConsent\(key\)\)return;/);
 assert.doesNotMatch(layout.match(/if\(GUEST_MAINTENANCE\)return ([^\n]+)/)?.[1]||"",/<AccountRecentCapture/);
});

test("clean 1LiveReCents shell does not turn owner verification into fake activity",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const groups=read("app/search/AccountRecentGroups.tsx"),drawer=read("app/search/HomeAccountDrawer.tsx"),css=read("app/search/home-account-drawer.css");
 assert.match(groups,/if\(phase==="loading"\)return <span className="smhRecentScreenReader" role="status">Checking device activity<\/span>/);
 assert.doesNotMatch(groups,/Opening activity…/);
 assert.match(groups,/groups.length>0&&/);
 assert.match(groups,/group\.items\.length<2/);
 assert.match(groups,/setInterval\(.*1000\)/);
 assert.match(groups,/reduced\|\|expanded\|\|hovered\|\|focused/);
 assert.match(groups,/slice\(0,10\)/);
 assert.equal((groups.match(/key=\{groupKey\} groupKey=\{groupKey\}/g)||[]).length,2);
 assert.match(groups,/const groupKey="current:"\+group\.group/);
 assert.match(groups,/const groupKey="prior:"\+group\.group/);
 assert.match(groups,/data-recent-group=\{groupKey\}/);
 assert.doesNotMatch(groups,/key=\{group\.group\}/);
 assert.match(drawer,/smhPinnedHome" onClick=\{onClose\}/);
 assert.doesNotMatch(drawer,/1liverecents-wordmark\.png/);
 assert.match(drawer,/<h2 className="smhRecentScreenReader">1LiveReCents<\/h2>/);
 assert.match(drawer,/\{hudHudDock&&<button[^\n]*data-hudhud-drawer-dock="true"[^\n]*onClick=\{hudHudDock\.onListen\}/);
 assert.match(drawer,/onSignOutRequest=\{account\?onSignOutRequest:undefined\}/);
 assert.match(drawer,/<footer>\{privateScope&&onSignOutRequest\?[\s\S]*?ref=\{lastControl\} className="smhDrawerReturn smhDrawerSignOut" onClick=\{onSignOutRequest\}/);
 assert.match(css,/\.smhDrawerHudHudDock\{[^}]*width:48px;height:48px[^}]*border:0;border-radius:50%;background:transparent/);
 assert.doesNotMatch(drawer,/new (?:AudioContext|MediaRecorder)|getUserMedia\(/);
 assert.match(drawer,/onClick=\{\(\)=>navigate\("\/drive"\)\}/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});


// Execute the actual drawer lifecycle and mutation callbacks with synthetic
// browser/auth adapters. This is not a mounted browser or live account test.
function drawerLifecycleFixture(source){
 const effect=source.slice(source.indexOf(" useEffect(()=>{\n  live.current=true"),source.indexOf("\n const update=async"))
  .replace(/^ useEffect\(\(\)=>\{/,"").replace(/\},\[ownerId\]\);$/,"").replace(/:Event\b|:StorageEvent\b| as CustomEvent/g,"");
 const update=source.slice(source.indexOf(" const update=async"),source.indexOf("\n const navigateRecent=async"))
  .replace('action:"clear"|"pause"|"enable"',"action");
 const navigateSource=source.slice(source.indexOf(" const navigateRecent=async"),source.indexOf("\n // One visible entry per destination")).replace("id:string,href:string","id,href");
 const events=new Map(),ref=()=>({current:false});let auth,calls=0,rows=[],writes=0,holdNext=false,release,throwNext,consent=true,stored=true,storedId="selected-row";const navigations=[];
 const doc={hidden:false,visibilityState:"visible",addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k)};
 const win={addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k),confirm:()=>true,dispatchEvent:()=>true};
 const user={id:"synthetic-owner",is_anonymous:false};
 const reply={data:{user},error:null};
 const db={auth:{getUser:()=>{calls++;if(throwNext){const err=throwNext;throwNext=null;return Promise.reject(err)}if(holdNext){holdNext=false;return new Promise(resolve=>{release=()=>resolve({data:{user:reply.data.user},error:reply.error})})}return Promise.resolve(reply)},
  onAuthStateChange:f=>{auth=f;return {data:{subscription:{unsubscribe(){}}}}}}};
 const classify=source.match(/const definitiveAuthError=(.*);/);if(!classify)throw Error("Missing auth failure classifier");const definitiveAuthError=new Function("return "+classify[1].replace(":unknown",""))();
 const args={definitiveAuthError,live:ref(),verified:ref(),actionEpoch:{current:0},retireAuth:ref(),setRows:v=>rows=v,setConsented:()=>{},setPaused:()=>{},setPhase:()=>{},setOpen:()=>{},setNotice:()=>{},
  recentStorageKey:()=>"fixture-key",ownerId:user.id,createClient:()=>db,document:doc,window:win,
  localStorage:{getItem:()=>"0",setItem:()=>writes++,removeItem:()=>writes++},hasDeviceRecentConsent:()=>consent,
  readAccountRecents:()=>stored?[{id:storedId,target:{href:"/messages?conversation=fixture"}}]:[],recentTargetView:target=>target,onNavigate:href=>navigations.push(href),RECENTS_PAUSE_SUFFIX:":pause",RECENTS_CONSENT_SUFFIX:":consent",RECENTS_CONSENT_VALUE:"yes",
  ACCOUNT_RECENTS_CHANGED:"changed",CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail}}};
 const cleanup=new Function(...Object.keys(args),effect)(...Object.values(args));
 const mutate=new Function(...Object.keys(args),update+"\nreturn update;")(...Object.values(args));
 const navigate=new Function(...Object.keys(args),navigateSource+"\nreturn navigateRecent;")(...Object.values(args));
 return {navigate:href=>navigate("selected-row",href),replace:()=>{storedId="different-row"},navigations:()=>navigations.slice(),revoke:()=>{consent=false},remove:()=>{stored=false},snapshot:()=>({calls,rows:rows.length,writes}),event:k=>events.get(k)(),refresh:()=>auth("TOKEN_REFRESHED",{user}),signOut:()=>auth("SIGNED_OUT",null),switchOwner:()=>auth("SIGNED_IN",{user:{id:"other-synthetic-owner",is_anonymous:false}}),signIn:()=>auth("SIGNED_IN",{user}),
  deny:(error,user=null)=>{reply.error=error;reply.data.user=user},restore:()=>{reply.error=null;reply.data.user=user},reject:error=>{throwNext=error},hold:()=>{holdNext=true},release:()=>release(),mutate,cleanup};
}
const flushDrawer=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
test("pagehide retires private device rows even before document visibility changes",async()=>{
 const f=drawerLifecycleFixture(readFileSync(new URL("../app/search/AccountRecentGroups.tsx",import.meta.url),"utf8"));
 await flushDrawer();assert.deepEqual(f.snapshot(),{calls:1,rows:1,writes:0});
 f.event("pagehide");assert.equal(f.snapshot().rows,0);
 f.refresh();f.event("visibilitychange");await flushDrawer();
 assert.deepEqual(f.snapshot(),{calls:1,rows:0,writes:0});
 f.event("pageshow");await flushDrawer();assert.deepEqual(f.snapshot(),{calls:2,rows:1,writes:0});
 f.cleanup();
});
test("a pending device history mutation cannot survive pagehide and same-owner revalidation",async()=>{
 const f=drawerLifecycleFixture(readFileSync(new URL("../app/search/AccountRecentGroups.tsx",import.meta.url),"utf8"));
 await flushDrawer();f.hold();const pending=f.mutate("clear");
 f.event("pagehide");f.event("pageshow");await flushDrawer();assert.equal(f.snapshot().rows,1);
 f.release();await pending;assert.equal(f.snapshot().writes,0);assert.equal(f.snapshot().rows,1);
 await f.mutate("clear");assert.equal(f.snapshot().writes,3);assert.equal(f.snapshot().rows,0);
 f.cleanup();
});


// Execute the real capture effects with synthetic auth/browser adapters; no
// actual member data, browser permission grant or hosted storage is involved.
function captureLifecycleFixture(src,routeTarget={kind:"page",page:"shop"}){
 const effects=[],events=new Map();let auth,hold=false,release,calls=0,writes=[],throwNext;
 const user={id:"synthetic-owner",is_anonymous:false},other={id:"other-synthetic-owner",is_anonymous:false};let returnedUser=user,returnedError=null;
 const doc={visibilityState:"visible",addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k)};
 const win={addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k)};
 const db={auth:{getUser(){calls++;if(throwNext){const error=throwNext;throwNext=null;return Promise.reject(error)}if(hold){hold=false;return new Promise(resolve=>{release=()=>resolve({data:{user:returnedUser},error:returnedError})})}return Promise.resolve({data:{user:returnedUser},error:returnedError})},onAuthStateChange(f){auth=f;return {data:{subscription:{unsubscribe(){}}}}}}};
 const body=src.slice(src.indexOf("export default function AccountRecentCapture")).replace("export default ","").replace(/useRef<[^>]+>/g,"useRef").replace("(event:Event)","(event)").replace("expectedOwner:string|null|undefined","expectedOwner").replace("lastVerifiedOwner:string|null","lastVerifiedOwner").replace(/ as CustomEvent<\{ownerId\?:unknown;target\?:unknown\}>/g,"");
 const args={useEffect:f=>effects.push(f),useRef:v=>({current:v}),usePathname:()=>"/shop",useSearchParams:()=>"",createClient:()=>db,recentTargetForLocation:()=>routeTarget,validRecentId:()=>true,decodeRecentTarget:t=>t,writeDeviceRecent:(id,t)=>{writes.push([id,t]);return true},ACCOUNT_RECENTS_ACTION:"action",document:doc,window:win};
 new Function(...Object.keys(args),body+"\nAccountRecentCapture();")(...Object.values(args));
 const cleanup=effects[0]();effects[1]();
 return {snapshot:()=>({calls,writes:writes.length}),fire:(k,e)=>events.get(k)?.(e),refresh:()=>auth("TOKEN_REFRESHED",{user}),signOut:()=>auth("SIGNED_OUT",null),switchOwner:()=>auth("SIGNED_IN",{user:other}),returnOther:()=>{returnedUser=other},deny:(status)=>{returnedUser=null;returnedError={status}},missing:()=>{returnedUser=null;returnedError=null},restore:()=>{returnedUser=user;returnedError=null},signIn:()=>auth("SIGNED_IN",{user}),owners:()=>writes.map(w=>w[0]),targets:()=>writes.map(w=>w[1]),action:(id=user.id)=>events.get("action")({detail:{ownerId:id,target:{kind:"page",page:"drive"}}}),reject:error=>{throwNext=error},hold:()=>hold=true,release:()=>release(),doc,cleanup};
}
test("device capture cannot reauthorize or write between pagehide and pageshow",async()=>{
 const f=captureLifecycleFixture(readFileSync(new URL("../app/components/AccountRecentCapture.tsx",import.meta.url),"utf8"));
 try{
  await flushDrawer();assert.deepEqual(f.snapshot(),{calls:1,writes:1});
  f.fire("pagehide");f.refresh();f.fire("focus");f.fire("visibilitychange");await flushDrawer();f.action();
  assert.deepEqual(f.snapshot(),{calls:1,writes:1});
  f.fire("pageshow");await flushDrawer();f.action();assert.deepEqual(f.snapshot(),{calls:2,writes:3});
 }finally{f.cleanup()}
});
test("hidden capture invalidates a pending auth result before returning to visibility",async()=>{
 const f=captureLifecycleFixture(readFileSync(new URL("../app/components/AccountRecentCapture.tsx",import.meta.url),"utf8"));
 try{
  await flushDrawer();f.hold();f.fire("focus");f.doc.visibilityState="hidden";f.fire("visibilitychange");
  f.doc.visibilityState="visible";f.release();await flushDrawer();f.action();
  assert.deepEqual(f.snapshot(),{calls:2,writes:1});
  f.fire("visibilitychange");await flushDrawer();f.action();assert.deepEqual(f.snapshot(),{calls:3,writes:3});
 }finally{f.cleanup()}
});

test("queued token refresh cannot reauthorize capture after sign-out",async()=>{
 const f=captureLifecycleFixture(readFileSync(new URL("../app/components/AccountRecentCapture.tsx",import.meta.url),"utf8"));
 try{
  await flushDrawer();assert.deepEqual(f.snapshot(),{calls:1,writes:1});
  f.refresh();f.signOut();await flushDrawer();f.action();f.fire("focus");await flushDrawer();
  assert.deepEqual(f.snapshot(),{calls:1,writes:1});
 }finally{f.cleanup()}
});
test("account switch rejects a stale verified owner until the announced owner is verified",async()=>{
 const f=captureLifecycleFixture(readFileSync(new URL("../app/components/AccountRecentCapture.tsx",import.meta.url),"utf8"));
 try{
  await flushDrawer();assert.deepEqual(f.snapshot(),{calls:1,writes:1});
  f.switchOwner();await flushDrawer();f.action();
  assert.deepEqual(f.snapshot(),{calls:2,writes:1});
  f.returnOther();f.fire("focus");await flushDrawer();f.action("other-synthetic-owner");
  assert.deepEqual(f.snapshot(),{calls:3,writes:3});
  assert.deepEqual(f.owners(),["synthetic-owner","other-synthetic-owner","other-synthetic-owner"]);
 }finally{f.cleanup()}
});


test("queued drawer refresh cannot restore private rows after sign-out",async()=>{
 const f=drawerLifecycleFixture(readFileSync(new URL("../app/search/AccountRecentGroups.tsx",import.meta.url),"utf8"));
 try{
  await flushDrawer();assert.deepEqual(f.snapshot(),{calls:1,rows:1,writes:0});
  f.refresh();f.signOut();f.event("visibilitychange");await flushDrawer();
  assert.deepEqual(f.snapshot(),{calls:1,rows:0,writes:0});
  await f.mutate("clear");assert.equal(f.snapshot().writes,0);
  f.signIn();await flushDrawer();assert.deepEqual(f.snapshot(),{calls:2,rows:1,writes:0});
 }finally{f.cleanup()}
});
test("old drawer owner stays cleared after account switch even when pageshow returns stale auth",async()=>{
 const f=drawerLifecycleFixture(readFileSync(new URL("../app/search/AccountRecentGroups.tsx",import.meta.url),"utf8"));
 try{
  await flushDrawer();assert.deepEqual(f.snapshot(),{calls:1,rows:1,writes:0});
  f.switchOwner();f.event("pagehide");f.event("pageshow");await flushDrawer();
  assert.deepEqual(f.snapshot(),{calls:1,rows:0,writes:0});
  await f.mutate("clear");assert.equal(f.snapshot().writes,0);
 }finally{f.cleanup()}
});

test("definitive capture denial cannot be undone by stale focus or visibility verification",async()=>{
 for(const deny of [f=>f.deny(401),f=>f.deny(403),f=>f.missing()]){
  const f=captureLifecycleFixture(readFileSync(new URL("../app/components/AccountRecentCapture.tsx",import.meta.url),"utf8"));
  try{
   await flushDrawer();deny(f);f.fire("focus");await flushDrawer();
   f.restore();f.fire("focus");f.fire("visibilitychange");await flushDrawer();f.action();
   assert.deepEqual(f.snapshot(),{calls:2,writes:1});
   f.signIn();await flushDrawer();f.action();
   assert.deepEqual(f.snapshot(),{calls:3,writes:3});
  }finally{f.cleanup()}
 }
});
test("transient capture verification errors remain retryable without stale writes",async()=>{
 const f=captureLifecycleFixture(readFileSync(new URL("../app/components/AccountRecentCapture.tsx",import.meta.url),"utf8"));
 try{
  await flushDrawer();f.deny(503);f.fire("focus");await flushDrawer();f.action();
  assert.deepEqual(f.snapshot(),{calls:2,writes:1});
  f.restore();f.fire("focus");await flushDrawer();f.action();
  assert.deepEqual(f.snapshot(),{calls:3,writes:3});
 }finally{f.cleanup()}
});

test("definitive drawer auth denial cannot restore private rows on stale visibility",async()=>{
 const source=readFileSync(new URL("../app/search/AccountRecentGroups.tsx",import.meta.url),"utf8");
 for(const [error,user] of [[{status:401},null],[{status:403},null],[{name:"AuthSessionMissingError"},null],[null,null],[null,{id:"synthetic-owner",is_anonymous:true}],[null,{id:"other",is_anonymous:false}]]){
  const f=drawerLifecycleFixture(source);
  try{
   await flushDrawer();assert.deepEqual(f.snapshot(),{calls:1,rows:1,writes:0});
   f.deny(error,user);f.event("visibilitychange");await flushDrawer();assert.deepEqual(f.snapshot(),{calls:2,rows:0,writes:0});
   f.restore();f.event("visibilitychange");await flushDrawer();assert.deepEqual(f.snapshot(),{calls:2,rows:0,writes:0});
   await f.mutate("clear");assert.equal(f.snapshot().writes,0);
   f.signIn();await flushDrawer();assert.deepEqual(f.snapshot(),{calls:3,rows:1,writes:0});
  }finally{f.cleanup()}
 }
});
test("transient drawer auth errors remain retryable without stale rows",async()=>{
 const f=drawerLifecycleFixture(readFileSync(new URL("../app/search/AccountRecentGroups.tsx",import.meta.url),"utf8"));
 try{
  await flushDrawer();f.deny({status:503});f.event("visibilitychange");await flushDrawer();assert.deepEqual(f.snapshot(),{calls:2,rows:0,writes:0});
  f.restore();f.event("visibilitychange");await flushDrawer();assert.deepEqual(f.snapshot(),{calls:3,rows:1,writes:0});
 }finally{f.cleanup()}
});

test("definitive drawer mutation denial retires visible rows and blocks stale reauthorization",async()=>{
 const source=readFileSync(new URL("../app/search/AccountRecentGroups.tsx",import.meta.url),"utf8");
 for(const [error,user] of [[{status:401},null],[{status:403},null],[{name:"AuthSessionMissingError"},null],[null,null],[null,{id:"synthetic-owner",is_anonymous:true}],[null,{id:"other",is_anonymous:false}]]){
  const f=drawerLifecycleFixture(source);
  try{
   await flushDrawer();assert.deepEqual(f.snapshot(),{calls:1,rows:1,writes:0});
   f.deny(error,user);await f.mutate("clear");assert.deepEqual(f.snapshot(),{calls:2,rows:0,writes:0});
   f.restore();f.event("visibilitychange");await flushDrawer();assert.deepEqual(f.snapshot(),{calls:2,rows:0,writes:0});
   await f.mutate("pause");assert.equal(f.snapshot().writes,0);
   f.signIn();await flushDrawer();assert.deepEqual(f.snapshot(),{calls:3,rows:1,writes:0});
  }finally{f.cleanup()}
 }
});
test("transient drawer mutation auth failure hides stale rows but permits verified recovery",async()=>{
 const f=drawerLifecycleFixture(readFileSync(new URL("../app/search/AccountRecentGroups.tsx",import.meta.url),"utf8"));
 try{
  await flushDrawer();f.deny({status:503});await f.mutate("clear");assert.deepEqual(f.snapshot(),{calls:2,rows:0,writes:0});
  f.restore();f.event("visibilitychange");await flushDrawer();assert.deepEqual(f.snapshot(),{calls:3,rows:1,writes:0});
 }finally{f.cleanup()}
});


test("rejected authorization promises retire drawer read and mutation leases",async()=>{
 const source=readFileSync(new URL("../app/search/AccountRecentGroups.tsx",import.meta.url),"utf8");
 for(const via of ["read","mutation"])for(const [error,definitive] of [[{status:401},true],[{status:403},true],[{name:"AuthSessionMissingError"},true],[{status:503},false],[new Error("network"),false]]){
  const f=drawerLifecycleFixture(source);
  try{
   await flushDrawer();assert.deepEqual(f.snapshot(),{calls:1,rows:1,writes:0});
   f.reject(error);if(via==="read"){f.event("visibilitychange");await flushDrawer()}else await f.mutate("clear");
   assert.deepEqual(f.snapshot(),{calls:2,rows:0,writes:0});
   if(definitive){await f.mutate("pause");assert.equal(f.snapshot().writes,0)}
   f.event("visibilitychange");await flushDrawer();assert.deepEqual(f.snapshot(),definitive?{calls:2,rows:0,writes:0}:{calls:3,rows:1,writes:0});
   if(definitive){f.signIn();await flushDrawer();assert.deepEqual(f.snapshot(),{calls:3,rows:1,writes:0})}
  }finally{f.cleanup()}
 }
});

test("rejected capture auth promises retire definitive denials and preserve transient recovery",async()=>{
 const source=readFileSync(new URL("../app/components/AccountRecentCapture.tsx",import.meta.url),"utf8");
 for(const [error,definitive] of [[{status:401},true],[{status:403},true],[{name:"AuthSessionMissingError"},true],[{status:503},false],[new Error("network"),false]]){
  const f=captureLifecycleFixture(source);
  try{
   await flushDrawer();assert.deepEqual(f.snapshot(),{calls:1,writes:1});
   f.reject(error);f.fire("focus");await flushDrawer();f.action();
   assert.deepEqual(f.snapshot(),{calls:2,writes:1});
   f.fire("focus");await flushDrawer();f.action();
   assert.deepEqual(f.snapshot(),definitive?{calls:2,writes:1}:{calls:3,writes:3});
   if(definitive){f.signIn();await flushDrawer();f.action();assert.deepEqual(f.snapshot(),{calls:3,writes:3})}
  }finally{f.cleanup()}
 }
});

test("capture binds the initial verified owner and requires an auth event after an unexpected identity change",async()=>{
 const source=readFileSync(new URL("../app/components/AccountRecentCapture.tsx",import.meta.url),"utf8");
 for(const transient of [false,true]){
  const f=captureLifecycleFixture(source);
  try{
   await flushDrawer();assert.deepEqual(f.owners(),["synthetic-owner"]);
   if(transient){f.deny(503);f.fire("focus");await flushDrawer();f.restore()}
   f.returnOther();f.fire("focus");await flushDrawer();f.action("other-synthetic-owner");
   assert.deepEqual(f.owners(),["synthetic-owner"]);
   f.restore();f.fire("focus");f.fire("visibilitychange");await flushDrawer();f.action();
   assert.deepEqual(f.owners(),["synthetic-owner"]);
   f.returnOther();f.switchOwner();await flushDrawer();f.action("other-synthetic-owner");
   assert.deepEqual(f.owners(),["synthetic-owner","other-synthetic-owner","other-synthetic-owner"]);
  }finally{f.cleanup()}
 }
});

test("capture suspends writes during pending authorization without duplicating a verified route",async()=>{
 const source=readFileSync(new URL("../app/components/AccountRecentCapture.tsx",import.meta.url),"utf8");
 for(const denied of [false,true])for(const trigger of ["focus","refresh"]){
  const f=captureLifecycleFixture(source);
  try{
   await flushDrawer();assert.deepEqual(f.snapshot(),{calls:1,writes:1});
   f.hold();if(trigger==="focus")f.fire("focus");else f.refresh();f.action();
   await flushDrawer();f.action();
   assert.deepEqual(f.snapshot(),{calls:2,writes:1});
   if(denied)f.deny(401);
   f.release();await flushDrawer();f.action();
   assert.deepEqual(f.snapshot(),{calls:2,writes:denied?1:2});
  }finally{f.cleanup()}
 }
});

test("same-owner auth events invalidate already queued stale capture replies",async()=>{
 const f=captureLifecycleFixture(readFileSync(new URL("../app/components/AccountRecentCapture.tsx",import.meta.url),"utf8"));
 try{
  await flushDrawer();f.hold();f.fire("focus");f.deny(401);f.release();
  f.restore();f.refresh();await flushDrawer();f.action();
  assert.deepEqual(f.snapshot(),{calls:3,writes:2});
 }finally{f.cleanup()}
});
test("same-owner drawer refresh retires queued read and mutation leases",async()=>{
 const source=readFileSync(new URL("../app/search/AccountRecentGroups.tsx",import.meta.url),"utf8");
 for(const action of ["read","clear"]){
  const f=drawerLifecycleFixture(source);
  try{
   await flushDrawer();f.hold();let pending;
   if(action==="read"){f.event("visibilitychange");f.deny({status:401});f.release();f.restore()}
   else{pending=f.mutate("clear");f.release()}
   f.refresh();assert.equal(f.snapshot().rows,0);
   await flushDrawer();if(pending)await pending;
   assert.deepEqual(f.snapshot(),{calls:3,rows:1,writes:0});
  }finally{f.cleanup()}
 }
});


test("verified account switch does not copy a still-mounted private entity route into the new owner's device history",async()=>{
 const source=readFileSync(new URL("../app/components/AccountRecentCapture.tsx",import.meta.url),"utf8");
 for(const kind of ["thread","conversation"])for(const signedOut of [false,true]){
  const target={kind,targetId:"00000000-0000-4000-8000-000000000001"};
  const f=captureLifecycleFixture(source,target);
  try{
   await flushDrawer();assert.deepEqual(f.owners(),["synthetic-owner"]);
   if(signedOut)f.signOut();
   f.returnOther();f.switchOwner();await flushDrawer();
   f.fire("focus");await flushDrawer();
   assert.deepEqual(f.owners(),["synthetic-owner"]);
   f.action("other-synthetic-owner");
   assert.deepEqual(f.owners(),["synthetic-owner","other-synthetic-owner"]);
   assert.deepEqual(f.targets(),[target,{kind:"page",page:"drive"}]);
  }finally{f.cleanup()}
 }
});


test("device recent navigation revalidates the verified owner and the retained consented row",async()=>{
 const source=readFileSync(new URL("../app/search/AccountRecentGroups.tsx",import.meta.url),"utf8");
 const href="/messages?conversation=fixture";
 for(const invalidate of ["none","signout","switch","refresh","pagehide","deny","revoke","remove","replace","unmount","unknown"]){
  const f=drawerLifecycleFixture(source);let cleaned=false;
  try{
   await flushDrawer();assert.equal(f.snapshot().rows,1);
   f.hold();const pending=f.navigate(invalidate==="unknown"?"/unknown":href);
   if(invalidate==="signout")f.signOut();
   if(invalidate==="switch")f.switchOwner();
   if(invalidate==="refresh")f.refresh();
   if(invalidate==="pagehide")f.event("pagehide");
   if(invalidate==="deny")f.deny({status:403});
   if(invalidate==="revoke")f.revoke();
   if(invalidate==="remove")f.remove();
   // Another recent for the same URL must not authorize a removed selected row.
   if(invalidate==="replace")f.replace();
   if(invalidate==="unmount"){f.cleanup();cleaned=true}
   f.release();await pending;await flushDrawer();
   assert.deepEqual(f.navigations(),invalidate==="none"?[href]:[]);
   assert.equal(f.snapshot().writes,0);
  }finally{if(!cleaned)f.cleanup()}
 }
 const f=drawerLifecycleFixture(source);
 try{await flushDrawer();f.reject({status:401});await f.navigate(href);assert.deepEqual(f.navigations(),[]);assert.equal(f.snapshot().rows,0);
  f.restore();f.event("visibilitychange");await flushDrawer();await f.navigate(href);assert.deepEqual(f.navigations(),[]);
  f.signIn();await flushDrawer();await f.navigate(href);assert.deepEqual(f.navigations(),[href]);
 }finally{f.cleanup()}
});

test("real drawer orb route shrinks, clears the exposed edge, follows slot height, and reverses",()=>{
 const from={x:180,y:570,r:65},to={x:46,y:270,r:20};
 const panel={left:0,right:320,top:0,bottom:820},view={left:0,right:390,top:0,bottom:844};
 const path=planDrawerOrbPath(from,to,panel,view);
 assert.equal(path.length,5);
 assert.equal(path[0].r,65);
 assert.equal(path[1].r,20);
 assert.ok(path[2].x-path[2].r>panel.right);
 assert.equal(path[2].x,path[3].x);
 assert.ok(path[3].y<path[2].y);
 assert.equal(path[3].y,to.y);
 assert.deepEqual(sampleDrawerOrbPath(path,1),{...to,t:1});
 const reverse=reverseDrawerOrbPath(path);
 assert.deepEqual(sampleDrawerOrbPath(reverse,0),{...to,t:0});
 assert.deepEqual(sampleDrawerOrbPath(reverse,1),{...from,t:1});
 for(let n=0;n<=100;n++){const p=sampleDrawerOrbPath(path,n/100);assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.r>0)}
 const right=planDrawerOrbPath(from,{x:344,y:270,r:20},{left:70,right:390,top:0,bottom:820},view);
 assert.ok(right[2].x+right[2].r<70);
 const tight=planDrawerOrbPath(from,to,{...panel,right:385},view);
 assert.equal(tight.length,2);
 assert.deepEqual(readDrawerOrbPose("translate3d(10px, -20px, 0px) scale(0.5)",{left:10,top:30,width:300,height:500}),{x:170,y:260,r:50.25});
 assert.equal(readDrawerOrbPose("none",{left:0,top:0,width:390,height:844}),null);
 assert.equal(readDrawerOrbPose("translate3d(0px,0px,0) scale(0)",{left:0,top:0,width:390,height:844}),null);
});
test("drawer moves existing renderer only, cleans top layer and retains real callbacks",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const drawer=read("app/search/HomeAccountDrawer.tsx"),flight=read("app/search/home-drawer-orb.mjs"),css=read("app/search/home-account-drawer.css");
 assert.match(drawer,/opener\.current\?\.closest<HTMLElement>\("main\.smhPage"\)/);
 assert.match(drawer,/mountDrawerOrbFlight\(\{root,target,panel,isBlocked:/);
 assert.match(drawer,/dockFlight\.current\?\.close\(\)/);
 assert.match(drawer,/dockFlight\.current\?\.dispose\(\)/);
 assert.match(flight,/matches\.length===1/);
 assert.match(flight,/entry\.layer\.showPopover\(\)/);
 assert.match(flight,/old\.layer\.hidePopover\(\)/);
 assert.match(flight,/window\.addEventListener\("pagehide",onPageHide\)/);
 assert.match(flight,/window\.addEventListener\("pageshow",onPageShow\)/);
 assert.match(flight,/if\(motion\.matches\)startAt=now-760/);
 assert.match(flight,/!inBounds\(tb,pb\)/);
 assert.doesNotMatch(flight,/cloneNode\(|appendChild\(|getUserMedia\(|new AudioContext|fetch\(/);
 assert.match(css,/--hh-recents-transform\)!important/);
 assert.match(css,/\.hhOrbHandle\{visibility:hidden!important;pointer-events:none!important\}/);
});

test("member and guest docks use existing native gesture handlers; footer reuses confirmed member sign-out",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const member=read("app/search/SearchMemberHome.tsx"),guest=read("app/search/SearchGuestLanding.tsx"),presenter=read("app/search/SearchGuestHudHudHome.tsx"),drawer=read("app/search/HomeAccountDrawer.tsx");
 assert.match(member,/hudHudDock=\{\{onListen:ensureMicListening,listening:listening\|\|bargeInActive/);
 assert.match(member,/onSignOutRequest=\{requestSignOut\}/);
 assert.match(member,/onClick=\{requestSignOut\} aria-label="Sign out"/);
 assert.equal((member.match(/window\.confirm\("Sign out of 1Muslim\?"\)/g)||[]).length,1);
 assert.match(member,/const requestSignOut=\(\)=>\{if\(window\.confirm\("Sign out of 1Muslim\?"\)\)void onSignOut\(\)\}/);
 assert.match(guest,/hudHudDock=\{\{onListen:\(\)=>micListen\.current\?\.\(\),listening:micPower\.active/);
 assert.match(guest,/registerMicListen=\{registerMicListen\}/);
 assert.doesNotMatch(guest,/onSignOutRequest=/);
 assert.match(presenter,/registerMicListen\?\.\(dictation\.ensureListening\)/);
 assert.match(presenter,/return\(\)=>registerMicListen\?\.\(null\)/);
 assert.match(drawer,/onSignOutRequest=\{account\?onSignOutRequest:undefined\}/);
 assert.match(drawer,/onClick=\{hudHudDock\.onListen\}/);
 assert.doesNotMatch(drawer,/\.auth\.signOut\(|getUserMedia\(/);
});


// Synthetic frame/geometry adapter: exercise the actual module body, not a duplicate flight model.
function exerciseMovingDock(mount, reduced=false, supportsAnimations=true, retire=null){
 let time=0,frame=0,frameFn=null,lifts=0,releaseCount=0,offset=-30,animating=true,hidden=false,opacity="1",popoverOpen=false,sourceCount=1;
 const makeBox=(left,top,width,height)=>({left,top,right:left+width,bottom:top+height,width,height});
 const attrs=new Map(),targetAttrs=new Map(),vars=new Map();
 const style={transform:"translate3d(-15px, 180px, 0) scale(0.5)",setProperty:(k,v)=>vars.set(k,v),removeProperty:k=>vars.delete(k)};
 const handle={disabled:false,dataset:{}};
 const host={querySelector:()=>handle};
 const plane={parentElement:host,dataset:{},isConnected:true,getBoundingClientRect:()=>makeBox(0,0,390,780)};
 const layer={parentElement:plane,isConnected:true,style,hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),matches:selector=>selector===":popover-open"&&popoverOpen,showPopover:()=>{lifts++;popoverOpen=true},hidePopover:()=>{releaseCount++;popoverOpen=false}};
 const target={isConnected:true,getBoundingClientRect:()=>makeBox(24+offset,250,48,48),setAttribute:(k,v)=>targetAttrs.set(k,v),removeAttribute:k=>targetAttrs.delete(k)};
 const panel={isConnected:true,parentElement:{dataset:{}},getBoundingClientRect:()=>makeBox(offset,0,320,820),...(supportsAnimations?{getAnimations:()=>animating?[{playState:"running"}]:[]}: {})};
 const secondLayer={...layer,hasAttribute:()=>false};
 const root={isConnected:true,querySelectorAll:()=>sourceCount===0?[]:sourceCount===2?[layer,secondLayer]:[layer]};
 const listeners=new Map();
 const doc={hidden:false,documentElement:{clientWidth:390},addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name)=>listeners.delete(name)};
 const preference={matches:reduced};const win={innerHeight:844,matchMedia:()=>preference,addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)};
 const clock={now:()=>time};
 const raf=f=>{frameFn=f;return ++frame};
 const caf=()=>{frameFn=null};
 const getComputedStyle=node=>({visibility:"visible",display:node===plane&&hidden?"none":"block",opacity:node===plane?opacity:"1"});
 const run=mount({window:win,document:doc,performance:clock,requestAnimationFrame:raf,cancelAnimationFrame:caf,getComputedStyle},{root,target,panel,isBlocked:()=>false});
 const at=(t,x,active)=>{time=t;offset=x;animating=active;const f=frameFn;frameFn=null;f?.(time)};
 at(0,-30,true);at(16,-12,true);at(32,-6,true);at(48,-2,true);at(64,0,false);
 const early=lifts;
 at(96,0,false);at(128,0,false);at(160,0,false);
 const settled=lifts;
 const initialTransform=vars.get("--hh-recents-transform");
 if(retire==="motionchange"){
  at(200,0,false);preference.matches=true;at(240,0,false);
  const docked=vars.get("--hh-recents-transform");
  preference.matches=false;at(300,0,false);
  const after=vars.get("--hh-recents-transform");
  at(950,0,false);const final=vars.get("--hh-recents-transform");
  run.dispose();return {docked,after,final,clean:attrs.size===0&&targetAttrs.size===0&&vars.size===0};
 }
 at(350,0,false);const middleTransform=vars.get("--hh-recents-transform");
 at(950,0,false);const finalTransform=vars.get("--hh-recents-transform");
 if(retire){
  if(retire==="nativeclose")popoverOpen=false;
   if(retire==="ambiguous")sourceCount=2;
   if(retire==="no-match")sourceCount=0;
  if(retire==="disabled")handle.disabled=true;
  if(retire==="held")handle.dataset.held="true";
  if(retire==="display")hidden=true;
  if(retire==="opacity")opacity="0";
  if(retire==="visibility"){doc.hidden=true;listeners.get("visibilitychange")?.()}
  if(retire==="pagecache"||retire==="pageexit"){
   listeners.get("pagehide")?.({persisted:retire==="pagecache"});
   // A visibility event before pageshow must not reacquire the frozen renderer.
   listeners.get("visibilitychange")?.();
  }
  at(1000,0,false);if(retire!=="nativeclose")at(1200,0,false);
  const released=!popoverOpen&&releaseCount===1&&lifts===1&&attrs.size===0&&targetAttrs.size===0&&vars.size===0;
  handle.disabled=false;delete handle.dataset.held;hidden=false;opacity="1";sourceCount=1;
  if(retire==="visibility"){doc.hidden=false;listeners.get("visibilitychange")?.()}
  if(retire==="pagecache"||retire==="pageexit")listeners.get("pageshow")?.({persisted:true});
  at(1400,0,false);at(1500,0,false);at(1700,0,false);at(2500,0,false);
  const recovered=popoverOpen&&lifts===2&&attrs.has("data-hudhud-drawer-flight");
  run.dispose();return {released,recovered,clean:attrs.size===0&&targetAttrs.size===0&&vars.size===0};
 }
 run.dispose();
 return {early,settled,initialTransform,middleTransform,finalTransform,releaseCount,clean:attrs.size===0&&targetAttrs.size===0&&vars.size===0};
}
test("drawer entrance does not short-circuit the actual orb flight when the slot moves",()=>{
 const source=readFileSync(new URL("../app/search/home-drawer-orb.mjs",import.meta.url),"utf8");
 const mount=new Function("env","args","const {window,document,performance,requestAnimationFrame,cancelAnimationFrame,getComputedStyle}=env;\n"+source.replace(/export /g,"")+"\nreturn mountDrawerOrbFlight(args);");
 for(const supportsAnimations of [true,false]){
  const r=exerciseMovingDock(mount,false,supportsAnimations);
  assert.equal(r.early,0,"no lift while the real slot is moving");
  assert.equal(r.settled,1);
  assert.notEqual(r.initialTransform,r.middleTransform);
  assert.notEqual(r.middleTransform,r.finalTransform);
  assert.equal(r.finalTransform,"translate3d(-147px,-116px,0) scale("+20/(.335*390)+")");
  assert.equal(r.releaseCount,1);assert.equal(r.clean,true);
 }
 const reduced=exerciseMovingDock(mount,true);
 assert.equal(reduced.early,1,"reduced motion does not wait for an animated flight");
 assert.equal(reduced.settled,1);
 assert.equal(reduced.initialTransform,reduced.finalTransform);
 assert.equal(reduced.releaseCount,1);assert.equal(reduced.clean,true);
});


test("a docked renderer releases its top layer when Home loses source eligibility, then safely reacquires",()=>{
 const source=readFileSync(new URL("../app/search/home-drawer-orb.mjs",import.meta.url),"utf8");
 const mount=new Function("env","args","const {window,document,performance,requestAnimationFrame,cancelAnimationFrame,getComputedStyle}=env;\n"+source.replace(/export /g,"")+"\nreturn mountDrawerOrbFlight(args);");
 for(const retire of ["disabled","held","display","opacity","visibility","pagecache","pageexit","nativeclose","ambiguous","no-match"])for(const reduced of [false,true]){
  const r=exerciseMovingDock(mount,reduced,true,retire);
  assert.equal(r.released,true,retire+" releases top layer, fallback label and overrides");
  assert.equal(r.recovered,retire!=="pageexit",retire+" reacquires only for an eligible still-mounted page");
  assert.equal(r.clean,true,retire+" leaves no attributes or overrides on disposal");
 }
});


test("enabling reduced motion during drawer flight completes the entrance without rewinding when disabled",()=>{
 const source=readFileSync(new URL("../app/search/home-drawer-orb.mjs",import.meta.url),"utf8");
 const mount=new Function("env","args","const {window,document,performance,requestAnimationFrame,cancelAnimationFrame,getComputedStyle}=env;\n"+source.replace(/export /g,"")+"\nreturn mountDrawerOrbFlight(args);");
 for(const reduced of [false,true]){
  const r=exerciseMovingDock(mount,reduced,true,"motionchange");
  assert.equal(r.docked,"translate3d(-147px,-116px,0) scale("+20/(.335*390)+")");
  assert.equal(r.after,r.docked,"disabling reduced motion never restarts a completed entrance");
  assert.equal(r.final,r.docked);assert.equal(r.clean,true);
 }
});
