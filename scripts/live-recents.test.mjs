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
