import {test} from 'node:test';
import assert from 'node:assert/strict';
import {storiesPilotMediaAuthorizer} from '../lib/server/stories-pilot-media-authorizer.mjs';
const owner='11111111-1111-1111-1111-111111111111',jobId='22222222-2222-2222-2222-222222222222';
const reference={characterId:'fictional-1',version:jobId,sha256:'a'.repeat(64)};
const context={ownerId:owner,jobId,revision:5,reference};
test('binds exact owner and reference, rechecks every call without caching',async()=>{
 let allowed=true,calls=0;
 const authorize=storiesPilotMediaAuthorizer({async rpc(name,args){calls++;assert.equal(name,'stories_pilot_authorize_media');assert.deepEqual(args,{p_owner:owner,p_id:jobId,p_revision:5,p_reference:reference});return {data:allowed}}},owner);
 assert.equal(await authorize(context),true);allowed=false;assert.equal(await authorize(context),false);assert.equal(calls,2);
});
test('wrong owner, malformed ids, self or invalid portrait never query DB',async()=>{
 const authorize=storiesPilotMediaAuthorizer({rpc(){assert.fail('unexpected RPC')}},owner);
 for(const c of [{...context,ownerId:jobId},{...context,jobId:'bad'},{...context,revision:undefined},{...context,revision:-1},{...context,revision:1.5},{...context,revision:2147483648},{...context,reference:{...reference,characterId:'self'}},{...context,reference:{...reference,version:'bad'}},{...context,reference:{...reference,sha256:'bad'}},null])assert.equal(await authorize(c),false);
});
test('only literal true with no error permits processing',async()=>{
 for(const response of [{data:'true'},{data:1},{data:true,error:'denied'},null,{data:null}])assert.equal(await storiesPilotMediaAuthorizer({async rpc(){return response}},owner)(context),false);
 assert.equal(await storiesPilotMediaAuthorizer({async rpc(){throw Error('offline')}},owner)(context),false);
 assert.throws(()=>storiesPilotMediaAuthorizer({},owner));
});

test('stale revision is rejected by the authoritative RPC',async()=>{
 const authorize=storiesPilotMediaAuthorizer({async rpc(name,args){return {data:args.p_revision===6}}},owner);
 assert.equal(await authorize(context),false);assert.equal(await authorize({...context,revision:6}),true);
});
