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
 assert.match(groups,/key=\{group.group\}/);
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
 assert.match(flight,/window\.addEventListener\("pagehide",dispose\)/);
 assert.match(flight,/motion\.matches\?1:/);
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
