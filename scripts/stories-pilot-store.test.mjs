import {test} from "node:test";
import assert from "node:assert/strict";
import {storiesPilotStore} from "../lib/server/stories-pilot-store.mjs";
const owner="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222",id="33333333-3333-4333-8333-333333333333";
const state={id,ownerId:owner,revision:0};
function mock(){
 const calls=[];let response={data:state,error:null};
 const db={async rpc(name,args){calls.push([name,args]);return response},from(name){calls.push(["from",name]);return {select(cols){calls.push(["select",cols]);return this},eq(k,v){calls.push(["eq",k,v]);return this},async maybeSingle(){return response}}}};
 return {db,calls,respond:r=>response=r};
}
test("unauthorized owners, invalid ids and revisions never reach the database",async()=>{
 const m=mock(),s=storiesPilotStore(m.db,owner);
 assert.equal(await s.get(id,other),null);
 assert.equal(await s.reserve({id,ownerId:other,reference:{},seconds:[7,8]}),null);
 assert.equal(await s.compareAndSwap(id,other,0,{...state,revision:1}),false);
 assert.equal(await s.compareAndSwap(id,owner,0,{...state,revision:2}),false);
 assert.equal(await s.get("bad",owner),null);assert.deepEqual(m.calls,[]);
});
test("reservation uses trusted owner and passes only reference metadata and durations",async()=>{
 const m=mock(),s=storiesPilotStore(m.db,owner),reference={characterId:"amara",version:id,sha256:"a".repeat(64)};
 assert.equal(await s.reserve({id,ownerId:owner,reference,seconds:[7,8]}),state);
 assert.deepEqual(m.calls,[["stories_pilot_reserve",{p_id:id,p_owner:owner,p_reference:reference,p_first:7,p_second:8}]]);
});
test("get filters both job and owner and rejects a mismatched response",async()=>{
 const m=mock(),s=storiesPilotStore(m.db,owner);
 m.respond({data:{state},error:null});assert.equal(await s.get(id,owner),state);
 assert.deepEqual(m.calls,[["from","stories_pilot_jobs"],["select","state"],["eq","id",id],["eq","owner_id",owner]]);
 m.respond({data:{state:{...state,ownerId:other}},error:null});assert.equal(await s.get(id,owner),null);
});
test("only literal successful CAS is accepted; missing migration and database errors fail closed",async()=>{
 const m=mock(),s=storiesPilotStore(m.db,owner),next={...state,revision:1};
 m.respond({data:true,error:null});assert.equal(await s.compareAndSwap(id,owner,0,next),true);
 assert.deepEqual(m.calls[0],["stories_pilot_cas",{p_id:id,p_owner:owner,p_revision:0,p_next:next}]);
 for(const r of [{data:false,error:null},{data:"true",error:null},{data:true,error:{code:"42501"}},{data:null,error:{code:"42883"}}]){
 m.respond(r);assert.equal(await s.compareAndSwap(id,owner,0,next),false);
 }
 m.respond({data:null,error:{code:"42883"}});assert.equal(await s.reserve({id,ownerId:owner,reference:{},seconds:[7,8]}),null);
});
