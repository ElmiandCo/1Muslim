import {test} from 'node:test';
import assert from 'node:assert/strict';
import {storiesPilotSubmissionAuthorizer} from '../lib/server/stories-pilot-authorization.mjs';
const owner='12345678-1234-1234-1234-123456789abc',job='87654321-4321-4321-4321-cba987654321';
const c={ownerId:owner,jobId:job,shot:0,attemptId:'a1',reference:{characterId:'fictional-1',version:job,sha256:'a'.repeat(64)},committedCents:70};
test('strict fresh RPC arguments, no caching, grant revocation observed',async()=>{
 const calls=[];let allowed=true;
 const fn=storiesPilotSubmissionAuthorizer({rpc:async(...a)=>{calls.push(a);return {data:allowed,error:null}}},owner);
 assert.equal(await fn(c),true);allowed=false;assert.equal(await fn(c),false);
 assert.equal(calls.length,2);
 assert.deepEqual(calls[0],['stories_pilot_authorize_submission',{p_owner:owner,p_id:job,p_shot:0,p_attempt:'a1',p_reference:c.reference,p_committed:70}]);
});
test('bad owner, job, shot, attempt, reference or exposure rejected locally',async()=>{
 let calls=0;const fn=storiesPilotSubmissionAuthorizer({rpc:async()=>{calls++;return {data:true}}},owner);
 for(const bad of [null,{...c,ownerId:job},{...c,jobId:'bad'},{...c,shot:'0'},{...c,shot:2},{...c,attemptId:'a/b'},{...c,reference:null},{...c,reference:{...c.reference,characterId:'self'}},{...c,reference:{...c.reference,version:'bad'}},{...c,reference:{...c.reference,sha256:'bad'}},{...c,committedCents:0},{...c,committedCents:251},{...c,committedCents:70.1}])assert.equal(await fn(bad),false);
 assert.equal(calls,0);
});
test('missing or nonboolean RPC response and exceptions fail closed',async()=>{
 for(const rpc of [async()=>({data:1}),async()=>({data:'true'}),async()=>({data:true,error:{message:'denied'}}),async()=>null,async()=>{throw Error('offline')}])assert.equal(await storiesPilotSubmissionAuthorizer({rpc},owner)(c),false);
});
test('invalid factory refuses initialization',()=>{assert.throws(()=>storiesPilotSubmissionAuthorizer({},owner));assert.throws(()=>storiesPilotSubmissionAuthorizer({rpc:()=>{}},'bad'));});
