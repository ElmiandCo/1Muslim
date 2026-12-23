import "./account-recents.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {LIVE_RECENTS_LIMIT,mergeLiveRecent,projectLiveRecents} from "../app/lib/live-recents.mjs";
const row=(id,n,extra={})=>({id:String(id),kind:"post",status:"ready",version:1,activityAt:n,updatedAt:n,...extra});
test("retain latest 50 ordinary references, not pinned or active jobs",()=>{
 const ordinary=Array.from({length:52},(_,i)=>row("post:"+i,i));
 const records=[...ordinary,row("pin",0,{pinned:true}),row("job",0,{kind:"image",status:"running",progress:24})];
 const p=projectLiveRecents(records);
 assert.equal(p.ordinary.length,LIVE_RECENTS_LIMIT);assert.equal(p.ordinary[0].id,"post:51");
 assert.deepEqual(p.expiredActivityIds,["post:1","post:0"]);
 assert.equal(p.pinned[0].id,"pin");assert.equal(p.active[0].id,"job");assert.equal(p.warning,"limit");
 assert.equal(records.length,54);
});
test("housekeeping warning thresholds",()=>{
 for(const [count,warning] of [[0,null],[44,null],[45,"near"],[49,"near"],[50,"limit"]])
  assert.equal(projectLiveRecents(Array.from({length:count},(_,i)=>row(i,i))).warning,warning);
});
test("likes and comments update quietly; out-of-order events do not regress",()=>{
 const before=[row("older",10,{likes:1,comments:0}),row("newer",20)];
 const next=mergeLiveRecent(before,{record:row("older",40,{version:2,likes:6,comments:3})});
 assert.equal(next[0].id,"newer");assert.equal(next[1].activityAt,10);
 assert.equal(next[1].likes,6);assert.equal(next[1].comments,3);
 const stale=mergeLiveRecent(next,{record:row("older",50,{likes:99})});
 assert.deepEqual(stale,next);
});
test("verified status transitions reorder the same row, with truthful progress",()=>{
 const before=[row("image",10,{kind:"image",status:"running",progress:22}),row("post",20)];
 const next=mergeLiveRecent(before,{record:row("image",30,{kind:"image",status:"ready",version:2,progress:100})});
 assert.equal(next.length,2);assert.equal(next[0].id,"image");assert.equal(next[0].progress,100);
 assert.equal(projectLiveRecents(next).active.length,0);
 const unknown=projectLiveRecents([row("job",10,{kind:"video",status:"running",progress:100})]);
 assert.equal(unknown.active[0].progress,undefined);
});
test("projection strips unknown fields and invalid metrics; no raw private data",()=>{
 const p=projectLiveRecents([row("safe",1,{likes:-1,comments:NaN,title:"private",token:"secret",prompt:"raw text",url:"/auth/reset-password"})]);
 assert.equal(p.ordinary[0].likes,undefined);assert.equal(p.ordinary[0].comments,undefined);
 for(const k of ["title","token","prompt","url"])assert.equal(Object.hasOwn(p.ordinary[0],k),false);
 assert.equal(projectLiveRecents([row("invalid/id",1)]).ordinary.length,0);
});

test("quiet missing references never reappear; real creation inserts once",()=>{
 const before=[row("keep",10)];
 assert.deepEqual(mergeLiveRecent(before,{record:row("removed",30,{version:9,likes:100})}),before.map(r=>({...r,pinned:false,unread:false})));
 const next=mergeLiveRecent(before,{meaningful:true,record:row("new",20)});
 assert.deepEqual(next.map(r=>r.id),["new","keep"]);
 assert.equal(mergeLiveRecent(next,{meaningful:true,record:row("new",20)}).length,2);
});
test("domain events cannot overwrite owner pin state; progress only belongs to creative jobs",()=>{
 const before=[row("pinned",10,{pinned:true}),row("post",20)];
 const next=mergeLiveRecent(before,{record:row("pinned",30,{version:2,pinned:false,likes:8})});
 assert.equal(projectLiveRecents(next).pinned[0].likes,8);
 const forged=mergeLiveRecent(next,{record:row("post",40,{version:2,pinned:true,progress:100})});
 assert.equal(projectLiveRecents(forged).pinned.length,1);
 assert.equal(forged.find(r=>r.id==="post").progress,undefined);
 assert.equal(projectLiveRecents([row("file",20,{kind:"file",status:"running",progress:40})]).active[0].progress,undefined);
});

test("schema-review routines use matched PostgreSQL dollar-quoted bodies",async()=>{
 const {readFile}=await import("node:fs/promises");
 const sql=await readFile(new URL("../supabase/schema-review/live-recents-owner-projection.sql",import.meta.url),"utf8");
 const names=[...sql.matchAll(/create function public\.(\w+)\(/g)].map(m=>m[1]);
 const bodies=[...sql.matchAll(/create function public\.(\w+)\([\s\S]*?\bas (\$\$)([\s\S]*?)\2;/g)].map(m=>m[1]);
 assert.deepEqual(bodies,names);
 assert.equal(sql.split("$$").length-1,names.length*2);
 assert.doesNotMatch(sql,/(?:as|;)\s+\$(?!\$)/);
});


test("individual removal shares the owner lock and blocks replays before writes",async()=>{
 const {readFile}=await import("node:fs/promises");
 const sql=await readFile(new URL("../supabase/schema-review/live-recents-owner-projection.sql",import.meta.url),"utf8");
 const remove=sql.slice(sql.indexOf("create function public.live_recents_remove("),sql.indexOf("-- Atomic owner lock shared"));
 assert.match(remove,/v_owner uuid := auth\.uid\(\)/);
 assert.match(remove,/where owner_id=v_owner for update/);
 assert.match(remove,/delete from public\.live_recents_references where owner_id=v_owner and activity_id=p_id/);
 assert.match(remove,/insert into public\.live_recents_removed\(owner_id,activity_id\)/);
 assert.match(remove,/perform public\.live_recents_compact_removed\(v_owner\)/);
 assert.match(sql,/revoke all on public\.live_recents_removed from public,anon,authenticated,service_role/);
 assert.match(sql,/alter table public\.live_recents_removed enable row level security/);
 assert.match(sql,/if exists\(select 1 from public\.live_recents_removed where owner_id=p_owner and activity_id=p_id\) then return false; end if;\s*select \* into v_old/);
 assert.match(sql,/delete from public\.live_recents_removed where owner_id=v_owner;\s*update public\.live_recents_preferences/);
});

test("ordinary trim atomically fences evicted IDs and shares bounded generation compaction",async()=>{
 const {readFile}=await import("node:fs/promises");
 const sql=await readFile(new URL("../supabase/schema-review/live-recents-owner-projection.sql",import.meta.url),"utf8");
 const compact=sql.slice(sql.indexOf("create function public.live_recents_compact_removed("),sql.indexOf("-- Internal trim helper"));
 const trim=sql.slice(sql.indexOf("create function public.live_recents_trim_ordinary("),sql.indexOf("-- Pin is a user preference"));
 assert.match(compact,/where owner_id=p_owner\)>512 then[\s\S]*?set generation=pg_catalog\.gen_random_uuid\(\)[\s\S]*?offset 256/);
 assert.match(compact,/revoke all on function public\.live_recents_compact_removed\(uuid\) from public,anon,authenticated,service_role/);
 assert.match(trim,/with evicted as \([\s\S]*?delete from public\.live_recents_references[\s\S]*?not o\.pinned and o\.status in \('ready','failed','cancelled'\)[\s\S]*?offset 50[\s\S]*?returning r\.owner_id,r\.activity_id[\s\S]*?insert into public\.live_recents_removed\(owner_id,activity_id\)[\s\S]*?select owner_id,activity_id from evicted[\s\S]*?select public\.live_recents_compact_removed\(p_owner\)/);
});

import {createHomeRequestController} from "../app/search/home-request-controller.mjs";
import {visibleHomeRequestActivity} from "../app/search/home-request-activity.mjs";
const activityUuid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
const activityFixture=(ownerId=null,historyConsent=false)=>{
 let tick=100,id=10;const changes=[];
 const sessionId=activityUuid(1);
 const controller=createHomeRequestController({sessionId,ownerId,historyConsent},{newId:()=>activityUuid(++id),now:()=>tick,onChange:s=>changes.push(s)});
 const rows=()=>visibleHomeRequestActivity(controller.getSnapshot(),ownerId,sessionId);
 return {controller,rows,changes,clock:n=>{tick=n},sessionId};
};
test("actual request lease projects running and one terminal row without text",()=>{
 const {controller,rows,changes,clock}=activityFixture();
 assert.equal(controller.begin(false),null);
 assert.equal(rows().length,0);
 const request=controller.begin(true);
 assert.equal(rows()[0].id,request.id);assert.equal(rows()[0].status,"running");
 assert.deepEqual(Object.keys(rows()[0]).sort(),["id","sequence","startedAt","status","updatedAt"].sort());
 clock(120);assert.equal(request.finish("completed"),true);assert.equal(request.finish("failed"),false);
 assert.equal(rows().length,1);assert.equal(rows()[0].status,"completed");assert.equal(rows()[0].updatedAt,120);
 assert.equal(changes.length,2);
});
test("a replaced request is cancelled; late callbacks cannot finish a newer request",()=>{
 const {controller,rows,clock}=activityFixture();
 const old=controller.begin(true);clock(110);const next=controller.begin(true);
 assert.deepEqual(rows().map(r=>r.status),["running","cancelled"]);
 assert.equal(old.finish("completed"),false);assert.equal(old.finish("failed"),false);
 assert.equal(rows()[0].id,next.id);assert.equal(next.finish("failed"),true);
 assert.deepEqual(rows().map(r=>r.status),["failed","cancelled"]);
});
test("member session-only status is independent of durable consent and scoped to its owner/session",()=>{
 const owner=activityUuid(2),other=activityUuid(3);
 const disabled=activityFixture(owner,false);
 const lease=disabled.controller.begin(true);
 assert.equal(disabled.rows()[0].status,"running");
 assert.deepEqual(visibleHomeRequestActivity(disabled.controller.getSnapshot(),other,disabled.sessionId),[]);
 assert.deepEqual(visibleHomeRequestActivity(disabled.controller.getSnapshot(),owner,activityUuid(9)),[]);
 assert.equal(lease.finish("completed"),true);assert.equal(disabled.rows()[0].status,"completed");
 disabled.controller.close();assert.deepEqual(disabled.rows(),[]);assert.equal(lease.finish("failed"),false);
 const enabled=activityFixture(owner,true);
 enabled.controller.begin(true).finish("completed");assert.equal(enabled.rows()[0].status,"completed");
});
test("closing a scope clears its snapshot and revokes every old callback",()=>{
 const first=activityFixture(activityUuid(2),true);const lease=first.controller.begin(true);
 first.controller.close();first.controller.close();
 assert.equal(first.controller.getSnapshot(),null);assert.deepEqual(first.rows(),[]);
 assert.equal(lease.finish("completed"),false);assert.equal(first.controller.begin(true),null);
 assert.equal(first.changes.length,2);assert.equal(first.changes.at(-1),null);
 const second=activityFixture(activityUuid(3),true);const next=second.controller.begin(true);
 assert.equal(lease.finish("failed"),false);assert.equal(second.rows()[0].id,next.id);assert.equal(second.rows()[0].status,"running");
});
test("bounded session history and non-monotonic device clock cannot corrupt terminal timestamps",()=>{
 const {controller,rows,clock}=activityFixture();
 for(let i=0;i<52;i++){clock(100+i);const l=controller.begin(true);clock(50);assert.equal(l.finish("completed"),true)}
 assert.equal(rows().length,50);assert.equal(rows()[0].sequence,52);assert.equal(rows()[0].startedAt,151);assert.equal(rows()[0].updatedAt,151);
 const running=controller.begin(true);assert.equal(rows().length,51);assert.equal(rows()[0].status,"running");
 assert.equal(running.finish("completed"),true);assert.equal(rows().length,50);assert.equal(rows().at(-1).sequence,4);
});
test("invalid ID, invalid clock, unknown status and duplicate start fail closed",()=>{
 const scope={sessionId:activityUuid(1),ownerId:null};
 assert.equal(createHomeRequestController({...scope,sessionId:"invalid"}),null);
 const bad=createHomeRequestController(scope,{newId:()=>{throw Error("unavailable")},now:()=>100});
 assert.equal(bad.begin(true),null);
 const time=createHomeRequestController(scope,{newId:()=>activityUuid(2),now:()=>NaN});
 assert.equal(time.begin(true),null);
 const duplicate=createHomeRequestController(scope,{newId:()=>activityUuid(2),now:()=>100});
 const lease=duplicate.begin(true);assert.equal(duplicate.begin(true),null);assert.equal(lease.finish("running"),false);assert.equal(lease.finish("cancelled"),true);
});
test("a failing display observer cannot fail the underlying request lease",()=>{
 const c=createHomeRequestController({sessionId:activityUuid(1),ownerId:null},{newId:()=>activityUuid(2),now:()=>100,onChange:()=>{throw Error("observer")}});
 const lease=c.begin(true);assert.equal(lease.finish("completed"),true);assert.equal(c.getSnapshot().rows[0].status,"completed");
});

test("both actual Home headers pass the scoped live request state to the existing drawer",async()=>{
 const {readFile}=await import("node:fs/promises");
 const read=p=>readFile(new URL("../"+p,import.meta.url),"utf8");
 const [guestLanding,memberHome,adapter]=await Promise.all([read("app/search/SearchGuestLanding.tsx"),read("app/search/SearchMemberHome.tsx"),read("app/search/useHomeRequestActivity.ts")]);
 for(const source of [guestLanding,memberHome]){
  const start=source.indexOf("<HomeDrawerHeaderEntry ");
  const end=source.indexOf("/>",start);
  assert.ok(start>=0&&end>start);
  assert.match(source.slice(start,end),/requestActivity=\{activity.requestActivity\} requestSessionId=\{activity.requestSessionId\}/);
  assert.match(source,/onRequestBegin=\{activity.begin\}/);
 }
 assert.match(guestLanding,/const activity=useHomeRequestActivity\(null\)/);
 assert.match(memberHome,/useHomeRequestActivity\(member\?\.id===activityOwner\?activityOwner:undefined,false\)/);
 assert.match(memberHome,/setActivityOwner\(!activityRevoked&&user.is_anonymous!==true&&/);
 assert.match(memberHome,/activityRevoked=true;setActivityOwner\(undefined\)/);
 assert.match(memberHome,/activityAuth.unsubscribe\(\)/);
 assert.match(adapter,/const pagehide=\(\)=>revoke\(\)/);
 assert.match(adapter,/if\(event.persisted\)start\(\)/);
 assert.doesNotMatch(adapter,/localStorage|sessionStorage|dispatchEvent|fetch\(/);
});
test("Home places Live ReCents before the logo and the actual voice toggle beside Day/Night",async()=>{
 const {readFile}=await import("node:fs/promises");
 const read=p=>readFile(new URL("../"+p,import.meta.url),"utf8");
 const [guestLanding,memberHome]=await Promise.all([read("app/search/SearchGuestLanding.tsx"),read("app/search/SearchMemberHome.tsx")]);
 for(const [source,handler] of [[memberHome,"toggleVoice"],[guestLanding,"onToggleVoice"]]){
  const header=source.match(/<header className="smhHeader">[\s\S]*?<\/header>/)?.[0];
  assert.ok(header,"real Home header exists");
  const left=header.slice(header.indexOf('<div className="smhHeaderLeft">'),header.indexOf('<nav aria-label="Account shortcuts"'));
  const right=header.slice(header.indexOf('<nav aria-label="Account shortcuts"'));
  assert.equal((header.match(/<HomeDrawerHeaderEntry /g)||[]).length,1);
  assert.equal((header.match(/className="smhHeaderSpeaker"/g)||[]).length,1);
  assert.ok(left.indexOf("<HomeDrawerHeaderEntry ")>=0&&left.indexOf("<HomeDrawerHeaderEntry ")<left.indexOf('<Link className="smhLogo"'),"Live ReCents is the first left control");
  assert.doesNotMatch(left,/className="smhHeaderSpeaker"/);
  assert.doesNotMatch(right,/<HomeDrawerHeaderEntry /);
  assert.match(right,/<HudHudHomeTheme night=\{night\}\/>\s*<button type="button"(?: ref=\{headerSpeaker\})? className="smhHeaderSpeaker"/);
  const speaker=right.match(/<button type="button"(?: ref=\{headerSpeaker\})? className="smhHeaderSpeaker"[\s\S]*?<\/button>/)?.[0];
  assert.ok(speaker);
  assert.ok(speaker.includes("onClick={"+handler+"}"),"uses original voice control");
  assert.match(speaker,/aria-pressed=\{voiceOn\}/);
  assert.match(speaker,/aria-label=\{voiceOn\?"Mute HudHud voice":"Enable HudHud voice"\}/);
  assert.match(speaker,/\{voiceOn\?<\>/);
 }
 assert.match(memberHome,/ref=\{headerSpeaker\} className="smhHeaderSpeaker"/);
 assert.match(memberHome,/headerSpeaker\.current\?\.getBoundingClientRect\(\)/);
 assert.match(memberHome,/<HomeDrawerHeaderEntry night=\{night\} account=\{\{id:member\.id,name:displayName,avatarUrl:avatar\(member\)\}\}[\s\S]*?onOpenProfile=\{\(\)=>\{if\(!profileSlideOpen\)runQuestion\("show my profile","hudhud"\)\}\} onSelectHistory=\{openHistory\} blocked=\{nameEditor\|\|Boolean\(imageStudioPrompt\)\}/);
 assert.match(guestLanding,/<HomeDrawerHeaderEntry night=\{night\} account=\{null\} onSignIn=\{onSignIn\} audio=\{\{speaker:\{enabled:voiceOn,onToggle:onToggleVoice\}/);
});
test("real guest and member transport retain original leases across outcome and abort paths",async()=>{
 const {readFile}=await import("node:fs/promises");
 const read=p=>readFile(new URL("../"+p,import.meta.url),"utf8");
 const [guest,stage]=await Promise.all([read("app/search/SearchGuestHudHudHome.tsx"),read("app/profile/ProfileImmersiveStage.tsx")]);
 assert.match(guest,/const controller=new AbortController\(\);activeAsk.current=controller;[\s\S]*?const activity=onRequestBegin\?\.\(!isPersonalChat,turn\.recentAnchor\)\?\?null/);
 assert.match(guest,/controller.signal.addEventListener\("abort",\(\)=>activity.finish\("cancelled"\),\{once:true\}\)/);
 assert.match(guest,/isHudHudFreeLimitError\(data,response.status\)[\s\S]*?activity\?\.finish\("failed"\)/);
 assert.match(guest,/conversation.complete\(turn,local.content\);activity\?\.finish\("completed"\)/);
 assert.match(guest,/conversation.complete\(turn,next.content,Date.now\(\),data.maintenance===true\?undefined:next\)\)\{activity\?\.finish\("cancelled"\);return\}/);
 assert.match(guest,/activity\?\.finish\(data.maintenance===true\?"failed":"completed"\)/);
 assert.match(stage,/if\(request.mode!=="search"&&request.mode!=="hudhud"\)return null/);
 assert.match(stage,/controller.signal.addEventListener\("abort",\(\)=>lease.finish\("cancelled"\),\{once:true\}\)/);
 assert.match(stage,/activity=beginActivity\(next,controller\),response=ask\(next,controller\)/);
 assert.match(stage,/pending.current=\{request:next,controller,response,activity\}/);
 assert.match(stage,/const activity=early\?early.activity:beginActivity\(request,controller\)/);
 assert.match(stage,/isHudHudFreeLimitError\(payload,response.status\)\)\{\s*activity\?\.finish\("failed"\)/);
 assert.match(stage,/if\(ai\)\{\s*activity\?\.finish\(ai.maintenance===true\?"failed":"completed"\)/);
 assert.match(stage,/if\(!webResult\)\{\s*activity\?\.finish\("failed"\)/);
 assert.match(stage,/activity\?\.finish\("failed"\);\s*const assistant:HudHudLine=\{role:"assistant",content:hudHudExplanationPrompt/);
});


test("local Recents attaches only a decoded safe turn anchor and rejects another account or session",async()=>{
 const {deriveHomeConversationLabel,decodeHomeConversationAnchor,resolveHomeConversationMessage}=await import("../app/lib/hudhud-conversation-metadata.mjs");
 const owner=activityUuid(2),other=activityUuid(3),scope=activityUuid(1);
 const anchor={conversationId:activityUuid(7),turnId:2,messageId:4,...deriveHomeConversationLabel("what came first nike or adidas")};
 assert.equal(anchor.title,"Sportswear Brand History");assert.equal(anchor.category,"Business");
 assert.deepEqual(deriveHomeConversationLabel("my password and Nike"),{title:"Private conversation",category:"Private"});
 assert.deepEqual(deriveHomeConversationLabel("name@example.com",false),{title:"Private conversation",category:"Private"});
 assert.equal(decodeHomeConversationAnchor({...anchor,title:"raw private text"}),null);assert.equal(decodeHomeConversationAnchor({...anchor,messageId:5}),null);
 const {controller,rows,sessionId}=activityFixture(owner,false);const lease=controller.begin(true,anchor);assert.deepEqual(rows()[0].anchor,anchor);lease.finish("completed");assert.deepEqual(rows()[0].anchor,anchor);
 assert.deepEqual(visibleHomeRequestActivity(controller.getSnapshot(),other,sessionId),[]);assert.deepEqual(visibleHomeRequestActivity(controller.getSnapshot(),owner,activityUuid(99)),[]);
 const entries=[{id:4,speaker:"user",conversationId:anchor.conversationId,turnId:2,text:"Repeated"},{id:6,speaker:"user",conversationId:anchor.conversationId,turnId:3,text:"Repeated"}];
 assert.equal(resolveHomeConversationMessage(entries,anchor),entries[0]);assert.equal(resolveHomeConversationMessage(entries,{...anchor,conversationId:scope}),null);assert.equal(resolveHomeConversationMessage([],anchor),null);
});
