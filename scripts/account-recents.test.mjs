import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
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
