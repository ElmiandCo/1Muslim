import {test} from "node:test";
import assert from "node:assert/strict";
import {newPilotJob,advancePilotJob,pilotExportAssets,claimPilotShot} from "../lib/server/stories-pilot-job.mjs";
const check=(v,m)=>assert.ok(v,m);
const ref={characterId:"amara",version:"v1",sha256:"a".repeat(64)};
const make=()=>newPilotJob({id:"job1",ownerId:"owner",reference:ref,seconds:[7,8],capCents:230});
const ev=(j,kind,extra={})=>({ownerId:"owner",expectedRevision:j.revision,kind,shot:0,attemptId:"a1",sha256:(extra.shot===1?"c":"b").repeat(64),...extra});
const step=(j,kind,extra={})=>{const r=advancePilotJob(j,ev(j,kind,extra));check(r.ok,r.reason);return r.job;};
const initial=()=>{let j=make();j=step(j,"claim");j=step(j,"accepted",{operation:"op1"});j=step(j,"stored",{operation:"op1",assetId:"clip1"});j=step(j,"claim",{shot:1,attemptId:"a2"});j=step(j,"accepted",{shot:1,attemptId:"a2",operation:"op2"});return step(j,"stored",{shot:1,attemptId:"a2",operation:"op2",assetId:"clip2"});};
test("initial claims and replacement reserve at most 230 cents; preserve old output",function(){let j=initial();check(j.committedCents===150);check(pilotExportAssets(j).join()==="clip1,clip2");j=step(j,"claim",{shot:1,attemptId:"a3"});check(j.committedCents===230);check(j.shots[1].assetId==="clip2");check(pilotExportAssets(j)===null);j=step(j,"accepted",{shot:1,attemptId:"a3",operation:"op3"});j=step(j,"stored",{shot:1,attemptId:"a3",operation:"op3",assetId:"clip3",sha256:"d".repeat(64)});check(pilotExportAssets(j).join()==="clip1,clip3");check(!advancePilotJob(j,ev(j,"claim",{attemptId:"a4"})).ok);});
test("uncertain submission cannot be resubmitted; reconcile original operation",function(){let j=step(make(),"claim");j=step(j,"uncertain");check(!advancePilotJob(j,ev(j,"claim",{attemptId:"a2"})).ok);check(j.committedCents===70);j=step(j,"reconciled",{operation:"op1"});j=step(j,"stored",{operation:"op1",assetId:"clip1"});check(j.committedCents===70);});
test("stale revisions, other owners, attempt IDs and operation IDs fail closed",function(){let j=step(make(),"claim");check(!advancePilotJob(j,ev(j,"accepted",{ownerId:"other",operation:"op1"})).ok);check(!advancePilotJob(j,ev(j,"accepted",{expectedRevision:0,operation:"op1"})).ok);check(!advancePilotJob(j,ev(j,"accepted",{attemptId:"wrong",operation:"op1"})).ok);j=step(j,"accepted",{operation:"op1"});check(!advancePilotJob(j,ev(j,"stored",{operation:"op2",assetId:"clip1"})).ok);check(!advancePilotJob(j,ev(j,"stored",{operation:"op1",assetId:"https://public.example"})).ok);});
test("failed replacement retains old clip and consumes the one retry",function(){let j=initial();j=step(j,"claim",{attemptId:"a3"});j=step(j,"accepted",{attemptId:"a3",operation:"op3"});j=step(j,"provider-failed",{attemptId:"a3",operation:"op3"});check(pilotExportAssets(j).join()==="clip1,clip2");check(j.committedCents===220);check(!advancePilotJob(j,ev(j,"claim",{attemptId:"a4"})).ok);});
test("cancellation never promises a provider refund or completed export",function(){let j=step(make(),"claim");j=step(j,"cancel");check(j.committedCents===70);check(pilotExportAssets(j)===null);check(!advancePilotJob(j,ev(j,"accepted",{operation:"op1"})).ok);});
test("concurrent submit claims have only one winner",async function(){let j=make();const store={async get(){return JSON.parse(JSON.stringify(j))},async compareAndSwap(id,owner,rev,next){if(j.revision!==rev)return false;j=next;return true}};const results=await Promise.all([claimPilotShot(store,{...ev(j,"claim"),jobId:j.id}),claimPilotShot(store,{...ev(j,"claim",{attemptId:"a2"}),jobId:j.id})]);check(results.filter(r=>r.ok).length===1);check(j.committedCents===70);});

test("only attested digests become exportable and failed replacement retains prior digest",()=>{let j=step(make(),"claim");j=step(j,"accepted",{operation:"op1"});check(!advancePilotJob(j,ev(j,"stored",{operation:"op1",assetId:"clip1",sha256:null})).ok);j=initial();check(j.shots[0].assetSha256==="b".repeat(64));j=step(j,"claim",{attemptId:"a3"});j=step(j,"accepted",{attemptId:"a3",operation:"op3"});j=step(j,"provider-failed",{attemptId:"a3",operation:"op3"});check(j.shots[0].assetSha256==="b".repeat(64));j.shots[0].assetSha256=null;check(pilotExportAssets(j)===null);});

test("two shots cannot share a provider operation, including recovered receipts",()=>{
 let j=step(make(),"claim");
 j=step(j,"accepted",{operation:"op1"});
 j=step(j,"claim",{shot:1,attemptId:"a2"});
 check(!advancePilotJob(j,ev(j,"accepted",{shot:1,attemptId:"a2",operation:"op1"})).ok);
 j=step(j,"uncertain",{shot:1,attemptId:"a2"});
 check(!advancePilotJob(j,ev(j,"reconciled",{shot:1,attemptId:"a2",operation:"op1"})).ok);
 j=step(j,"reconciled",{shot:1,attemptId:"a2",operation:"op2"});
 check(j.shots[1].attempt.operation==="op2");
});
test("duplicate stored asset or corrupt duplicate operation cannot become a two-shot export",()=>{
 let j=step(make(),"claim");
 j=step(j,"accepted",{operation:"op1"});
 j=step(j,"stored",{operation:"op1",assetId:"clip1"});
 j=step(j,"claim",{shot:1,attemptId:"a2"});
 j=step(j,"accepted",{shot:1,attemptId:"a2",operation:"op2"});
 check(!advancePilotJob(j,ev(j,"stored",{shot:1,attemptId:"a2",operation:"op2",assetId:"clip1"})).ok);
 j=step(j,"stored",{shot:1,attemptId:"a2",operation:"op2",assetId:"clip2"});
 check(pilotExportAssets(j).join()==="clip1,clip2");
 j.shots[1].assetId="clip1";
 check(pilotExportAssets(j)===null);
 j.shots[1].assetId="clip2";
 j.shots[1].attempt.operation="op1";
 check(pilotExportAssets(j)===null);
});

test("readiness rejects identical bytes, malformed timelines and unattested terminal phases",()=>{
 let j=initial();j.shots[1].assetSha256=j.shots[0].assetSha256;check(pilotExportAssets(j)===null);
 j=initial();j.shots[1].attempt=null;check(pilotExportAssets(j)===null);
 j=initial();j.shots[1].attempt.phase="unexpected";check(pilotExportAssets(j)===null);
 j=initial();j.shots[1].seconds=7;check(pilotExportAssets(j)===null);
 j=initial();j.shots.push(j.shots[0]);check(pilotExportAssets(j)===null);
 check(pilotExportAssets(null)===null);
});


test("duplicate bytes cannot complete a distinct shot; bounded rejection retains prior output",()=>{let j=initial();j=step(j,"claim",{shot:1,attemptId:"a3"});j=step(j,"accepted",{shot:1,attemptId:"a3",operation:"op3"});check(!advancePilotJob(j,ev(j,"stored",{shot:1,attemptId:"a3",operation:"op3",assetId:"clip3",sha256:j.shots[0].assetSha256})).ok);j=step(j,"media-rejected",{shot:1,attemptId:"a3",operation:"op3"});check(pilotExportAssets(j).join()==="clip1,clip2");check(j.committedCents===230);check(!advancePilotJob(j,ev(j,"claim",{shot:1,attemptId:"a4"})).ok);});

test("a replacement with the same approved bytes is not a new render",()=>{let j=initial();j=step(j,"claim",{shot:1,attemptId:"a3"});j=step(j,"accepted",{shot:1,attemptId:"a3",operation:"op3"});check(!advancePilotJob(j,ev(j,"stored",{shot:1,attemptId:"a3",operation:"op3",assetId:"clip3",sha256:j.shots[1].assetSha256})).ok);j=step(j,"media-rejected",{shot:1,attemptId:"a3",operation:"op3"});check(pilotExportAssets(j).join()==="clip1,clip2");check(j.committedCents===230);check(!advancePilotJob(j,ev(j,"claim",{shot:1,attemptId:"a4"})).ok);});

test("different-shot claim waits until first submission has a durable receipt",()=>{
 let j=step(make(),"claim");
 const before=JSON.stringify(j);
 const blocked=advancePilotJob(j,ev(j,"claim",{shot:1,attemptId:"a2"}));
 check(!blocked.ok&&blocked.reason==="submission-in-progress");
 check(JSON.stringify(j)===before&&j.committedCents===70);
 j=step(j,"accepted",{operation:"op1"});
 j=step(j,"claim",{shot:1,attemptId:"a2"});
 check(j.committedCents===150&&j.shots[0].attempt.operation==="op1");
});
test("same serialization applies when second shot starts first",()=>{
 let j=step(make(),"claim",{shot:1,attemptId:"a2"});
 check(!advancePilotJob(j,ev(j,"claim")).ok);
 j=step(j,"uncertain",{shot:1,attemptId:"a2"});
 j=step(j,"claim");
 check(j.committedCents===150&&j.shots[1].attempt.phase==="unknown");
});
