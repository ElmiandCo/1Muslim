import {test} from 'node:test';
import assert from 'node:assert/strict';
import {storiesPilotJournal} from '../lib/server/stories-pilot-journal.mjs';
const run=async function run(assert,make){
 const owner='11111111-1111-4111-8111-111111111111',job='22222222-2222-4222-8222-222222222222';
 const calls=[];let response={data:true,error:null},throws=false;
 const db={async rpc(name,args){calls.push([name,args]);if(throws)throw Error('network');return response;}};
 const s=make(db,owner),c={ownerId:owner,jobId:job,shot:1,attemptId:'shot-2-attempt-1'};
 const a={p_job:job,p_owner:owner,p_shot:1,p_attempt:c.attemptId};
 assert.equal(await s.begin(c),true);
 assert.deepEqual(calls[0],['stories_pilot_journal_begin',a]);
 assert.equal(await s.record(c,{kind:'accepted',operation:'opaque-123',secret:'must-not-pass'}),true);
 assert.deepEqual(calls[1],['stories_pilot_journal_record',{...a,p_operation:'opaque-123'}]);
 assert.equal(await s.record(c,{kind:'uncertain'}),true);
 assert.deepEqual(calls[2],['stories_pilot_journal_record',{...a,p_operation:null}]);
 for(const invalid of [{...c,ownerId:job},{...c,jobId:'not-uuid'},{...c,shot:2},{...c,attemptId:'https://bad'}]){
  assert.equal(await s.begin(invalid),false);
  assert.equal(await s.record(invalid,{kind:'accepted',operation:'valid'}),false);
 }
 for(const invalid of [{kind:'accepted',operation:'https://bad'},{kind:'accepted'},{kind:'uncertain',operation:'unexpected'},{kind:'blocked'}])assert.equal(await s.record(c,invalid),false);
 assert.equal(calls.length,3);
 for(const x of [{data:'true',error:null},{data:false,error:null},{data:true,error:{code:'42501'}},{data:null,error:{code:'42883'}}]){
  response=x;assert.equal(await s.begin(c),false);assert.equal(await s.record(c,{kind:'uncertain'}),false);
 }
 throws=true;assert.equal(await s.begin(c),false);assert.equal(await s.record(c,{kind:'accepted',operation:'valid'}),false);
};
test('journal binds owner and attempt, passes only opaque receipts, and fails closed',()=>run(assert,storiesPilotJournal));

test('upload journal accepts only exact owner/attempt and private digest, never URL',async()=>{
 const owner='11111111-1111-4111-8111-111111111111',job='22222222-2222-4222-8222-222222222222';
 const calls=[],s=storiesPilotJournal({rpc:async(name,args)=>{calls.push([name,args]);return {data:true}}},owner);
 const c={ownerId:owner,jobId:job,shot:1,attemptId:'a'},a={p_job:job,p_owner:owner,p_shot:1,p_attempt:'a'};
 assert.equal(await s.beginUpload(c),true);
 assert.equal(await s.recordUpload(c,{kind:'uploaded',digest:'a'.repeat(64),url:'https://private.invalid/media'}),true);
 assert.equal(await s.recordUpload(c,{kind:'uncertain'}),true);
 assert.equal(await s.beginUpload({...c,ownerId:job}),false);
 assert.equal(await s.recordUpload(c,{kind:'uploaded',digest:'https://private.invalid/media'}),false);
 assert.equal(await s.recordUpload(c,{kind:'uncertain',digest:'a'.repeat(64)}),false);
 assert.deepEqual(calls,[['stories_pilot_upload_begin',a],['stories_pilot_upload_record',{...a,p_digest:'a'.repeat(64)}],['stories_pilot_upload_record',{...a,p_digest:null}]]);
});
