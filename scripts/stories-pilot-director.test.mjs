import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createStoriesVisualDirector} from '../lib/server/stories-pilot-director.mjs';
const ownerId='11111111-1111-1111-1111-111111111111',sessionKey='home-session';
const event=(overrides={})=>({ownerId,sessionKey,turn:1,sequence:1,phase:'interim',exposure:'public',visualAllowed:true,kind:'still',semanticKey:'cat',sceneKey:'scene1',role:'base',previewKey:'cat',...overrides});
const director=()=>createStoriesVisualDirector({verifiedOwnerId:ownerId,sessionKey});
test('incremental cat to jungle transformation does not dispatch paid generation',()=>{
 const d=director(),cat=d.advance(event());assert.equal(cat.action,'preview');
 const same=d.advance(event({sequence:2}));assert.equal(cat.lease.intentKey,same.lease.intentKey);
 const transform=d.advance(event({sequence:3,kind:'atlas-video',semanticKey:'cat-turns-into-jungle',previewKey:'cat'}));
 assert.equal(transform.action,'prepare');assert.equal(d.isCurrent(cat.lease),false);
 const refined=d.advance(event({sequence:4,kind:'atlas-video',semanticKey:'cat-jumping-into-jungle',previewKey:'jungle'}));
 assert.equal(refined.action,'prepare');assert.equal(d.isCurrent(transform.lease),false);
 const final=d.advance(event({sequence:5,phase:'settled',kind:'atlas-video',semanticKey:'cat-jumping-into-jungle',previewKey:'jungle'}));
 assert.equal(final.action,'await-authorization');assert.equal(final.lease.intentKey,refined.lease.intentKey);
 assert.equal(d.advance(event({sequence:6})).accepted,false);
 assert.equal(d.advance(event({turn:2,sequence:0})).action,'preview');assert.equal(d.isCurrent(final.lease),false);
});
test('old turn, stale sequence, wrong owner or session cannot replace active visual',()=>{
 const d=director(),a=d.advance(event({turn:2,sequence:4}));
 for(const p of [event({turn:1,sequence:99}),event({turn:2,sequence:3}),event({turn:3,ownerId:'other'}),event({turn:3,sessionKey:'other'})])assert.equal(d.advance(p).accepted,false);
 assert.equal(d.isCurrent(a.lease),true);
});
test('privacy, opt-out, invalid route, cancellation and disposal revoke visual leases',()=>{
 for(const patch of [{exposure:'private'},{exposure:'unknown'},{visualAllowed:false},{kind:'voice'},{semanticKey:'raw private transcript'},{phase:'cancel'}]){
  const d=director(),a=d.advance(event());assert.equal(d.advance(event({sequence:2,...patch})).action,'voice');assert.equal(d.isCurrent(a.lease),false);
 }
 const d=director(),a=d.advance(event());d.dispose();assert.equal(d.isCurrent(a.lease),false);assert.equal(d.advance(event({turn:2})).accepted,false);
});
test('shop, reader, map and existing video are routes, not Atlas jobs',()=>{
 for(const kind of ['shop','scripture','map','approved-video']){
  const d=director();assert.equal(d.advance(event({kind})).action,'preview-route');
  assert.equal(d.advance(event({sequence:2,phase:'settled',kind})).action,'route');
 }
 const d=director();assert.equal(d.advance(event({kind:'atlas-image'})).action,'prepare');
 assert.equal(d.advance(event({sequence:2,phase:'settled',kind:'atlas-image'})).action,'await-authorization');
});
function fixture(){
 const d=director(),jobId='22222222-2222-2222-2222-222222222222',assetId='a'.repeat(64),sha256=createHash('sha256').update(new Uint8Array(32)).digest('hex');
 const lease=d.advance(event({phase:'settled',kind:'atlas-video',semanticKey:'cat-jumping-into-jungle'})).lease;
 const request={...lease,jobId,revision:4,shot:0,assetId,sha256};
 const job={id:jobId,ownerId,revision:4,cancelled:false,reference:{characterId:'synthetic',version:'33333333-3333-3333-3333-333333333333',sha256:'c'.repeat(64)},shots:[{assetId,assetSha256:sha256,seconds:5,attempt:{phase:'completed'}}]};
 const f={d,request,job,reads:0,consented:true,approved:true,durable:true};
 const read={kind:'read',private:true,ownerId,jobId,assetId,sha256,seconds:5,mediaType:'video/mp4',bytes:new Uint8Array(32)};
 f.deps={verifiedOwnerId:ownerId,store:{get:async()=>job},media:{readShot:async()=>{f.reads++;return read}},authorize:async()=>f.consented,approve:async()=>f.approved,isCurrent:async()=>f.durable};
 f.read=read;return f;
}
test('actual approved-shot reader composes semantic lease with durable authority',async()=>{
 const f=fixture();assert.equal((await f.d.readCurrentShot(f.deps,f.request)).kind,'approved-presentation-shot');assert.equal(f.reads,1);
 for(const gate of ['consented','approved','durable']){const x=fixture();x[gate]=false;assert.equal((await x.d.readCurrentShot(x.deps,x.request)).kind,'unavailable');assert.equal(x.reads,0);}
});
test('new speech during private storage read discards the old clip',async()=>{
 const f=fixture();f.deps.media.readShot=async()=>{f.d.advance(event({turn:2,sequence:0,semanticKey:'cheetah'}));return f.read};
 assert.equal((await f.d.readCurrentShot(f.deps,f.request)).kind,'unavailable');
});
test('interim and wrong-role leases cannot read a generated clip',async()=>{
 const f=fixture();assert.equal((await f.d.readCurrentShot(f.deps,{...f.request,role:'foreground'})).kind,'unavailable');
 assert.equal(f.reads,0);const g=fixture();g.d.advance(event({turn:2,sequence:0,kind:'atlas-video'}));
 assert.equal((await g.d.readCurrentShot(g.deps,g.request)).kind,'unavailable');assert.equal(g.reads,0);
});

test('final durable authority failure or supersession after admission fails closed',async()=>{
 const f=fixture();let calls=0;
 f.deps.isCurrent=async()=>{if(++calls===6)throw Error('authority unavailable');return true;};
 assert.equal((await f.d.readCurrentShot(f.deps,f.request)).kind,'unavailable');
 assert.equal(calls,6);assert.equal(f.reads,1);
 const g=fixture();calls=0;
 g.deps.isCurrent=async()=>{if(++calls===6)Promise.resolve().then(()=>Promise.resolve().then(()=>g.d.advance(event({turn:2,sequence:0,semanticKey:'new-topic'}))));return true;};
 assert.equal((await g.d.readCurrentShot(g.deps,g.request)).kind,'unavailable');
 assert.equal(calls,6);assert.equal(g.reads,1);
});

test('newer privacy or visual opt-out revokes even a finalized turn without reopening it',()=>{
 for(const patch of [{visualAllowed:false},{exposure:'private'},{exposure:'unknown'}]){
  const d=director(),a=d.advance(event({phase:'settled',kind:'atlas-video'}));
  assert.equal(d.advance(event({sequence:1,...patch})).accepted,false);
  assert.equal(d.advance(event({sequence:2,sessionKey:'other',...patch})).accepted,false);
  assert.equal(d.isCurrent(a.lease),true);
  const revoked=d.advance(event({sequence:2,...patch}));
  assert.equal(revoked.accepted,true);assert.equal(revoked.action,'voice');
  assert.equal(d.isCurrent(a.lease),false);
  assert.equal(d.advance(event({sequence:3,phase:'settled',kind:'atlas-video'})).accepted,false);
  assert.equal(d.advance(event({turn:2,sequence:0})).action,'preview');
 }
});
test('same-turn privacy revocation during admitted storage read discards the clip',async()=>{
 const f=fixture();f.deps.media.readShot=async()=>{f.d.advance(event({sequence:2,exposure:'private'}));return f.read};
 assert.equal((await f.d.readCurrentShot(f.deps,f.request)).kind,'unavailable');
 assert.equal(f.d.snapshot().action,'voice');
});

test('explicit interim withdrawal remains terminal until a new trusted turn',()=>{
 for(const patch of [{visualAllowed:false},{exposure:'private'}]){
  const d=director(),a=d.advance(event({kind:'atlas-video'}));
  assert.equal(d.advance(event({sequence:2,...patch})).action,'voice');
  assert.equal(d.isCurrent(a.lease),false);
  assert.equal(d.advance(event({sequence:3,kind:'atlas-video'})).accepted,false);
  assert.equal(d.advance(event({sequence:4,phase:'settled',kind:'atlas-video'})).accepted,false);
  assert.equal(d.snapshot().action,'voice');
  assert.equal(d.advance(event({turn:2,sequence:0})).action,'preview');
 }
});
test('provisional unknown exposure never prepares media but can become verified public',()=>{
 const d=director();assert.equal(d.advance(event({exposure:'unknown',kind:'atlas-video'})).action,'voice');
 assert.equal(d.advance(event({sequence:2,kind:'atlas-video'})).action,'prepare');
});

const sceneSpec=(patch={})=>({reference:{ownerId,characterId:'synthetic',version:'33333333-3333-3333-3333-333333333333',sha256:'a'.repeat(64)},sceneKey:'scene1',sceneRevision:1,seconds:4,canon:'Blue coat',action:'Walk to door',setting:'Library',camera:'Slow wide dolly',style:'Soft dusk',continuity:'Same position',locked:'Keep dialogue unchanged',avoid:'Identity drift',requiredBeats:['Open door'],...patch});
test('short structured scene drafts are no-provider and confirmation requires settled speech',()=>{
 const d=director(),a=d.advance(event({kind:'atlas-video'}));
 const draft=d.prepareSceneDraft(a.lease,sceneSpec());
 assert.equal(draft.kind,'storyboard-draft');assert.equal(draft.seconds,4);
 assert.match(draft.prompt,/character1/);assert.match(draft.prompt,/Slow wide dolly/);
 assert.equal(draft.providerDispatch,false);assert.ok(Object.isFrozen(draft.reference));
 assert.equal(d.confirmSceneDraft(a.lease,draft,'accept').kind,'unavailable');
 const b=d.advance(event({kind:'atlas-video',sequence:2,phase:'settled'}));
 assert.equal(d.prepareSceneDraft(b.lease,sceneSpec()),draft);
 assert.deepEqual(d.confirmSceneDraft(b.lease,draft,'accept'),{kind:'creative-confirmed',sceneRevision:1,providerDispatch:false});
 assert.equal(d.confirmSceneDraft(b.lease,draft,'accept').kind,'unavailable');
 assert.equal(d.prepareSceneDraft(b.lease,sceneSpec()).kind,'unavailable');
});
test('revisions, ambiguous changes, wrong owner, rejection and speech cancellation fail closed',()=>{
 const d=director(),a=d.advance(event({kind:'atlas-video',phase:'settled'}));
 const old=d.prepareSceneDraft(a.lease,sceneSpec());
 assert.equal(d.prepareSceneDraft(a.lease,sceneSpec({camera:'Close-up'})).kind,'unavailable');
 const next=d.prepareSceneDraft(a.lease,sceneSpec({sceneRevision:2,camera:'Close-up'}));
 assert.match(next.prompt,/Close-up/);assert.match(next.prompt,/Blue coat/);
 assert.equal(d.confirmSceneDraft(a.lease,old,'accept').kind,'unavailable');
 assert.equal(d.prepareSceneDraft(a.lease,sceneSpec()).kind,'unavailable');
 assert.equal(d.confirmSceneDraft({...a.lease,ownerId:'foreign'},next,'accept').kind,'unavailable');
 assert.equal(d.confirmSceneDraft(a.lease,next,'reject').kind,'creative-rejected');
 assert.equal(d.prepareSceneDraft(a.lease,sceneSpec({sceneRevision:2,camera:'Close-up'})).kind,'unavailable');
 const newer=d.prepareSceneDraft(a.lease,sceneSpec({sceneRevision:3}));
 d.advance(event({turn:2,sequence:0,phase:'cancel'}));
 assert.equal(d.confirmSceneDraft(a.lease,newer,'accept').kind,'unavailable');
});
test('invalid scene drafts cannot become creative approvals or paid calls',()=>{
 for(const patch of [{seconds:11},{seconds:1},{camera:''},{requiredBeats:[]},{action:'character2 appears'},{reference:{...sceneSpec().reference,ownerId:'foreign'}},{sceneRevision:0}]){
  const d=director(),a=d.advance(event({kind:'atlas-video',phase:'settled'}));
  assert.equal(d.prepareSceneDraft(a.lease,sceneSpec(patch)).kind,'unavailable');
 }
});

test('confirmed scene revision must match the durable clip and its approved reference',async()=>{
 const f=fixture(),lease=f.request,spec=sceneSpec({seconds:5,reference:{ownerId,...f.job.reference}});
 const draft=f.d.prepareSceneDraft(lease,spec);
 assert.equal(draft.sceneKey,'scene1');
 assert.equal((await f.d.readCurrentShot(f.deps,{...lease,sceneRevision:1})).kind,'unavailable');
 assert.equal(f.reads,0);
 assert.equal(f.d.confirmSceneDraft(lease,draft,'accept').kind,'creative-confirmed');
 assert.equal((await f.d.readCurrentShot(f.deps,{...lease,sceneRevision:1})).kind,'unavailable');
 let approvals=0;
 f.deps.approveSceneDraft=async(binding,confirmed)=>{approvals++;return binding.jobId===f.job.id&&confirmed===draft};
 assert.equal((await f.d.readCurrentShot(f.deps,{...lease,sceneRevision:2})).kind,'unavailable');
 assert.equal(f.reads,0);
 assert.equal((await f.d.readCurrentShot(f.deps,{...lease,sceneRevision:1})).kind,'approved-presentation-shot');
 assert.ok(approvals>=2);
 const replacement=f.d.prepareSceneDraft(lease,{...spec,sceneRevision:2,camera:'Close-up'});
 assert.equal(replacement.kind,'storyboard-draft');
 assert.equal((await f.d.readCurrentShot(f.deps,{...lease,sceneRevision:1})).kind,'unavailable');
 f.d.confirmSceneDraft(lease,replacement,'reject');
 assert.equal((await f.d.readCurrentShot(f.deps,{...lease,sceneRevision:2})).kind,'unavailable');
});
test('same-turn scene change while media is read prevents late clip publication',async()=>{
 const f=fixture(),spec=sceneSpec({seconds:5,reference:{ownerId,...f.job.reference}});
 const draft=f.d.prepareSceneDraft(f.request,spec);
 f.d.confirmSceneDraft(f.request,draft,'accept');
 f.deps.approveSceneDraft=async()=>true;
 f.deps.media.readShot=async()=>{f.d.prepareSceneDraft(f.request,{...spec,sceneRevision:2,style:'Night'});return f.read};
 assert.equal((await f.d.readCurrentShot(f.deps,{...f.request,sceneRevision:1})).kind,'unavailable');
});
test('foreign scene, wrong reference, and missing durable approval deny playback',async()=>{
 const f=fixture(),spec=sceneSpec({seconds:5,reference:{ownerId,...f.job.reference}});
 assert.equal(f.d.prepareSceneDraft(f.request,{...spec,sceneKey:'other'}).kind,'unavailable');
 const wrong=f.d.prepareSceneDraft(f.request,{...spec,reference:{...spec.reference,sha256:'e'.repeat(64)}});
 f.d.confirmSceneDraft(f.request,wrong,'accept');
 f.deps.approveSceneDraft=async()=>true;
 assert.equal((await f.d.readCurrentShot(f.deps,{...f.request,sceneRevision:1})).kind,'unavailable');
 assert.equal(f.reads,0);
 const next=f.d.prepareSceneDraft(f.request,{...spec,sceneRevision:2});
 f.d.confirmSceneDraft(f.request,next,'accept');
 f.deps.approveSceneDraft=async()=>false;
 assert.equal((await f.d.readCurrentShot(f.deps,{...f.request,sceneRevision:2})).kind,'unavailable');
 assert.equal(f.reads,0);
});

test('conflicting same-revision proposals revoke preview without replay; older revisions do not',()=>{
 const d=director(),lease=d.advance(event({kind:'atlas-video',phase:'settled'})).lease;
 const spec=sceneSpec({sceneRevision:2}),draft=d.prepareSceneDraft(lease,spec);
 assert.equal(d.prepareSceneDraft(lease,spec),draft);
 assert.equal(d.prepareSceneDraft(lease,sceneSpec()).kind,'unavailable');
 assert.equal(d.prepareSceneDraft(lease,spec),draft);
 assert.equal(d.prepareSceneDraft(lease,{...spec,camera:'Close-up'}).kind,'unavailable');
 assert.equal(d.confirmSceneDraft(lease,draft,'accept').kind,'unavailable');
 assert.equal(d.prepareSceneDraft(lease,spec).kind,'unavailable');
 assert.equal(d.prepareSceneDraft(lease,{...spec,camera:'Close-up'}).kind,'unavailable');
 const next=d.prepareSceneDraft(lease,{...spec,sceneRevision:3,camera:'Close-up'});
 assert.equal(next.kind,'storyboard-draft');
 assert.equal(d.confirmSceneDraft(lease,next,'accept').kind,'creative-confirmed');
});
test('conflict during read revokes confirmation while identical retransmit does not',async()=>{
 for(const conflict of [false,true]){
  const f=fixture(),spec=sceneSpec({seconds:5,reference:{ownerId,...f.job.reference}});
  const draft=f.d.prepareSceneDraft(f.request,spec);
  assert.equal(f.d.confirmSceneDraft(f.request,draft,'accept').kind,'creative-confirmed');
  f.deps.approveSceneDraft=async()=>true;
  f.deps.media.readShot=async()=>{
   assert.equal(f.d.prepareSceneDraft(f.request,conflict?{...spec,camera:'Close-up'}:spec).kind,'unavailable');
   return f.read;
  };
  assert.equal((await f.d.readCurrentShot(f.deps,{...f.request,sceneRevision:1})).kind,conflict?'unavailable':'approved-presentation-shot');
  if(conflict){
   assert.equal(f.d.prepareSceneDraft(f.request,spec).kind,'unavailable');
   assert.equal((await f.d.readCurrentShot(f.deps,{...f.request,sceneRevision:1})).kind,'unavailable');
   assert.equal(f.d.prepareSceneDraft(f.request,{...spec,sceneRevision:2}).kind,'storyboard-draft');
  }
 }
});

test('malformed older scene revision cannot revoke a newer preview or confirmed clip',async()=>{
 const f=fixture(),spec=sceneSpec({sceneRevision:2,seconds:5,reference:{ownerId,...f.job.reference}});
 const draft=f.d.prepareSceneDraft(f.request,spec);
 assert.equal(f.d.prepareSceneDraft(f.request,{...spec,sceneRevision:1,camera:''}).kind,'unavailable');
 assert.equal(f.d.prepareSceneDraft(f.request,spec),draft);
 assert.equal(f.d.confirmSceneDraft(f.request,draft,'accept').kind,'creative-confirmed');
 f.deps.approveSceneDraft=async()=>true;
 f.deps.media.readShot=async()=>{
  assert.equal(f.d.prepareSceneDraft(f.request,{...spec,sceneRevision:1,seconds:99}).kind,'unavailable');
  return f.read;
 };
 assert.equal((await f.d.readCurrentShot(f.deps,{...f.request,sceneRevision:2})).kind,'approved-presentation-shot');
});
test('invalid newer scene consumes its revision and rejects delayed valid replays',async()=>{
 const f=fixture(),spec=sceneSpec({seconds:5,reference:{ownerId,...f.job.reference}});
 const draft=f.d.prepareSceneDraft(f.request,spec);
 assert.equal(f.d.confirmSceneDraft(f.request,draft,'accept').kind,'creative-confirmed');
 f.deps.approveSceneDraft=async()=>true;
 f.deps.media.readShot=async()=>{
  assert.equal(f.d.prepareSceneDraft(f.request,{...spec,sceneRevision:4,camera:''}).kind,'unavailable');
  return f.read;
 };
 assert.equal((await f.d.readCurrentShot(f.deps,{...f.request,sceneRevision:1})).kind,'unavailable');
 for(const sceneRevision of [1,2,3,4])assert.equal(f.d.prepareSceneDraft(f.request,{...spec,sceneRevision}).kind,'unavailable');
 const next=f.d.prepareSceneDraft(f.request,{...spec,sceneRevision:5});
 assert.equal(next.kind,'storyboard-draft');
 assert.equal(f.d.confirmSceneDraft(f.request,next,'accept').kind,'creative-confirmed');
});
test('scene revision is bounded to the existing trusted counter range',()=>{
 const d=director(),lease=d.advance(event({kind:'atlas-video',phase:'settled'})).lease;
 assert.equal(d.prepareSceneDraft(lease,sceneSpec({sceneRevision:2147483648})).kind,'unavailable');
 assert.equal(d.prepareSceneDraft(lease,sceneSpec({sceneRevision:2147483647})).kind,'storyboard-draft');
});

test('late interim compilation cannot replace a settled scene preview or confirmation',async()=>{
 const d=director(),interim=d.advance(event({kind:'atlas-video'})).lease;
 const spec=sceneSpec(),draft=d.prepareSceneDraft(interim,spec);
 const settled=d.advance(event({kind:'atlas-video',sequence:2,phase:'settled'})).lease;
 assert.equal(d.prepareSceneDraft(interim,{...spec,sceneRevision:2,camera:'Close-up'}).kind,'unavailable');
 assert.equal(d.prepareSceneDraft(settled,spec),draft);
 assert.equal(d.confirmSceneDraft(settled,draft,'accept').kind,'creative-confirmed');
 assert.equal(d.prepareSceneDraft(interim,{...spec,sceneRevision:3,camera:''}).kind,'unavailable');
 const replacement=d.prepareSceneDraft(settled,{...spec,sceneRevision:2,camera:'Close-up'});
 assert.equal(replacement.kind,'storyboard-draft');
 assert.equal(d.confirmSceneDraft(settled,replacement,'accept').kind,'creative-confirmed');
});
test('unrelated scene compilation cannot revoke the current preview or in-flight approved shot',async()=>{
 const f=fixture(),spec=sceneSpec({seconds:5,reference:{ownerId,...f.job.reference}});
 const draft=f.d.prepareSceneDraft(f.request,spec);
 assert.equal(f.d.prepareSceneDraft(f.request,{...spec,sceneKey:'scene2',sceneRevision:99}).kind,'unavailable');
 assert.equal(f.d.prepareSceneDraft(f.request,spec),draft);
 assert.equal(f.d.confirmSceneDraft(f.request,draft,'accept').kind,'creative-confirmed');
 f.deps.approveSceneDraft=async()=>true;
 f.deps.media.readShot=async()=>{
  assert.equal(f.d.prepareSceneDraft(f.request,{...spec,sceneKey:'scene2',sceneRevision:100,camera:''}).kind,'unavailable');
  return f.read;
 };
 assert.equal((await f.d.readCurrentShot(f.deps,{...f.request,sceneRevision:1})).kind,'approved-presentation-shot');
 assert.equal(f.d.prepareSceneDraft(f.request,{...spec,sceneRevision:2,camera:'Close-up'}).kind,'storyboard-draft');
});

test('delayed interim lease cannot retrieve a settled shot with the same intent key',async()=>{
 const f=fixture(),d=director();
 const interim=d.advance(event({kind:'atlas-video',semanticKey:'cat-jumping-into-jungle'})).lease;
 const settled=d.advance(event({sequence:2,phase:'settled',kind:'atlas-video',semanticKey:'cat-jumping-into-jungle'})).lease;
 assert.equal(interim.intentKey,settled.intentKey);
 assert.equal((await d.readCurrentShot(f.deps,{...f.request,...interim})).kind,'unavailable');
 assert.equal(f.reads,0);
 assert.equal((await d.readCurrentShot(f.deps,{...f.request,...settled,phase:undefined})).kind,'unavailable');
 assert.equal(f.reads,0);
 assert.equal((await d.readCurrentShot(f.deps,{...f.request,...settled})).kind,'approved-presentation-shot');
});
test('explicit revision cannot bypass creative confirmation via the legacy approved-shot path',async()=>{
 const f=fixture();f.deps.approveSceneDraft=async()=>true;
 for(const sceneRevision of [1,0,undefined,null]){
  assert.equal((await f.d.readCurrentShot(f.deps,{...f.request,sceneRevision})).kind,'unavailable');
  assert.equal(f.reads,0);
 }
 assert.equal((await f.d.readCurrentShot(f.deps,f.request)).kind,'approved-presentation-shot');
 const spec=sceneSpec({seconds:5,reference:{ownerId,...f.job.reference}});
 const draft=f.d.prepareSceneDraft(f.request,spec);
 assert.equal((await f.d.readCurrentShot(f.deps,{...f.request,sceneRevision:1})).kind,'unavailable');
 assert.equal(f.d.confirmSceneDraft(f.request,draft,'accept').kind,'creative-confirmed');
 assert.equal((await f.d.readCurrentShot(f.deps,{...f.request,sceneRevision:1})).kind,'approved-presentation-shot');
});
