import {advanceHudHudPresentationJob,cancelHudHudPresentationJob} from './hudhud-presentation-job.mjs';
// Pure transaction contract, NOT a running worker. A future store must read the
// row FOR UPDATE, obtain current database time after acquiring the lock,
// apply this transition and persist it atomically. Never use browser time or
// an application timestamp sampled before an asynchronous write.
const LEASE_MS=90000, MAX_ATTEMPTS=3;
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const time=n=>Number.isSafeInteger(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER-LEASE_MS;
const active=s=>s==='rendering'||s==='verifying';
const fail=reason=>({ok:false,reason});
export function transitionHudHudPresentationLease(job,event,actor,dbNowMs){
 if(!job||!event||!time(dbNowMs)||!uuid(job.id)||!uuid(job.ownerId)||job.id!==event.jobId||job.ownerId!==event.ownerId||!Number.isSafeInteger(job.revision)||job.revision<0||job.revision>=Number.MAX_SAFE_INTEGER||job.revision!==event.expectedRevision)return fail('stale-or-unauthorized');
 const history=job.attemptHistory??[];
 if(!Array.isArray(history)||history.length>MAX_ATTEMPTS||history.some(x=>!uuid(x))||new Set(history).size!==history.length)return fail('invalid-lease');
 if(actor==='owner'){
  if(event.kind!=='cancel')return fail('forbidden');
  const r=cancelHudHudPresentationJob(job,event);
  return r.ok?{ok:true,job:{...r.job,leaseExpiresAtMs:null,leaseIssuedAtMs:null}}:r;
 }
 if(actor!=='worker')return fail('forbidden');
 if(!active(job.stage)&&job.stage!=='queued')return fail('terminal-job');
 const queued=job.stage==='queued';
 if(queued&&(job.attemptId!==null||history.length!==0||job.leaseExpiresAtMs!=null||job.leaseIssuedAtMs!=null))return fail('invalid-lease');
 if(!queued&&(!history.length||history.at(-1)!==job.attemptId||!time(job.leaseIssuedAtMs)||!Number.isSafeInteger(job.leaseExpiresAtMs)||job.leaseExpiresAtMs!==job.leaseIssuedAtMs+LEASE_MS||dbNowMs<job.leaseIssuedAtMs))return fail('invalid-lease');
 const expired=!queued&&dbNowMs>=job.leaseExpiresAtMs;
 if(event.kind==='claim'){
  if(!queued&&!expired)return fail('lease-active');
  if(history.length>=MAX_ATTEMPTS)return fail('attempt-limit');
  if(!uuid(event.attemptId)||history.includes(event.attemptId))return fail('invalid-attempt');
  // An expired verifying attempt is NOT reused: the old private output must
  // remain unattached and be reconciled/garbage-collected separately.
  const fresh={...job,stage:'queued',attemptId:null,artifact:null};
  delete fresh.outputSha256;
  const r=advanceHudHudPresentationJob(fresh,event);
  if(!r.ok)return r;
  return {ok:true,job:{...r.job,attemptHistory:[...history,event.attemptId],leaseIssuedAtMs:dbNowMs,leaseExpiresAtMs:dbNowMs+LEASE_MS}};
 }
 if(queued)return fail('not-claimed');
 if(event.kind==='expire'){
  if(!expired||history.length<MAX_ATTEMPTS)return fail('not-exhausted');
  return {ok:true,job:{...job,revision:job.revision+1,stage:'failed',artifact:null,leaseExpiresAtMs:null,leaseIssuedAtMs:null}};
 }
 if(expired||event.attemptId!==job.attemptId)return fail('stale-attempt');
 if(event.kind==='renew'){
  // Revision increments fence in-flight work; the trusted worker refreshes
  // its revision after a renewal. The lease never exceeds 90s from DB now.
  return {ok:true,job:{...job,revision:job.revision+1,leaseIssuedAtMs:dbNowMs,leaseExpiresAtMs:dbNowMs+LEASE_MS}};
 }
 const r=advanceHudHudPresentationJob(job,event);
 if(!r.ok)return r;
 return active(r.job.stage)?r:{ok:true,job:{...r.job,leaseExpiresAtMs:null,leaseIssuedAtMs:null}};
}
