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
