import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {atlasUploadedUrl,atlasPromptAllowed,atlasPolicy,atlasReferenceDimensionsAllowed,atlasSubmitBody,atlasQuoteAllowed,atlasAccepted,atlasStatus,atlasBalanceVerified,probeAtlas,startAtlasPilot,pollAtlasPilot,inspectAtlasErasureAttempt} from '../lib/server/stories-pilot-atlas.mjs';
const uploadFixture={begin:async()=>true,record:async()=>true};
const MODEL="alibaba/wan-2.7/reference-to-video";
const policy={"provider":"atlascloud","providerApproved":true,"enabled":true,"syntheticOnly":true,"referenceConsent":true,"temporaryProviderMediaConsent":true,"pilotSpendApproved":true,"tariffCentsPerSecond":10,"maxAuthorizedCents":500};
const options={"model":"alibaba/wan-v2.7-r2v","prompt":"character1 walking","duration":7};
const job={"id":"j","ownerId":"o","revision":2,"shots":[{"attempt":{"phase":"running","id":"a","operation":"pred1"}}]};
const ctx={"jobId":"j","ownerId":"o","revision":2,"shot":0,"attemptId":"a","operation":"pred1"};
const result=(status,outputs=[])=>({code:0,data:{id:'pred1',model:MODEL,status,outputs}});
test('strict synthetic spend/consent gates and fixed tariff',()=>{
 assert.equal(atlasPolicy(policy),true);
 for(const k of ['enabled','providerApproved','syntheticOnly','referenceConsent','temporaryProviderMediaConsent','pilotSpendApproved'])assert.equal(atlasPolicy({...policy,[k]:false}),false);
 assert.equal(atlasPolicy({...policy,tariffCentsPerSecond:11}),false);
});
test('exact Atlas payload and validated image URL',()=>{
 assert.deepEqual(atlasSubmitBody(options,'https://media.example.com/ref.webp'),{model:MODEL,prompt:'character1 walking',images:['https://media.example.com/ref.webp'],resolution:'720P',ratio:'16:9',duration:7,prompt_extend:false});
 assert.equal(atlasSubmitBody(options,'http://example.com/ref.webp'),null);
 assert.equal(atlasSubmitBody({...options,prompt:'walking'},'https://media.example.com/ref.webp'),null);
 assert.equal(atlasAccepted(result('queued')),'pred1');
 assert.equal(atlasAccepted({code:0,data:{...result('queued').data,model:'other'}}),null);
});
test('polling binds owner, revision, operation and model; completion is ingestion only',()=>{
 assert.equal(atlasStatus(job,ctx,result('processing')).kind,'pending');
 assert.equal(atlasStatus(job,ctx,result('completed',['https://media.example.com/clip.mp4'])).kind,'ingest');
 assert.equal(atlasStatus(job,ctx,result('timeout')).kind,'failed');
 for(const c of [{...ctx,revision:1},{...ctx,ownerId:'other'}])assert.equal(atlasStatus(job,c,result('processing')).kind,'unknown');
 assert.equal(atlasStatus(job,ctx,{code:0,data:{...result('completed').data,id:'other'}}).kind,'unknown');
 assert.equal(atlasStatus(job,ctx,result('completed')).kind,'unknown');
 assert.equal(atlasStatus(job,ctx,result('completed',['http://media.example.com/clip.mp4'])).kind,'unknown');
 assert.equal(atlasStatus({...job,cancelled:true},ctx,result('processing')).kind,'unknown');
});
test('read-only auth probe never exposes body and uses fixed origin',async()=>{
 const calls=[];const fetchImpl=async(u,o)=>{calls.push([u,o]);return {ok:true,json:async()=>({object:'balance',scope:'account',account:{id:'acc_fixture'},available:{currency:'usd',value:'0.000000'}})}};
 assert.deepEqual(await probeAtlas({key:'apikey-fixture',fetchImpl}),{kind:'authenticated'});
 assert.equal(calls[0][0],'https://api.atlascloud.ai/public/v1/balance');
 assert.equal(calls[0][1].method,'GET');assert.equal(calls[0][1].redirect,'error');
});
test('direct transport uploads exact reference and submits only after consent; no retry after ambiguous response',async()=>{
 const data=Buffer.from('UklGRiQAAABXRUJQVlA4TBcAAAAv/8A/AAcQ/Y/+BwAU6f9/iuh/6n//AQA=','base64').toString('base64');
 const ref={characterId:'amara',version:'v1',sha256:createHash('sha256').update(Buffer.from(data,'base64')).digest('hex')};
 const j={id:'j',ownerId:'o',reference:ref,reservedCents:230,committedCents:150,shots:[{seconds:7,attempt:{id:'a',phase:'submitting'}},{seconds:8,attempt:{id:'b',phase:'submitting'}}]};
 const prepared={ok:true,reference:ref,shots:[7,8].map(duration=>({...options,duration,resolution:'1280x720',aspectRatio:'16:9',n:1,generateAudio:false,inputReferences:[{data,mediaType:'image/webp'}]}))};
 const calls=[];
 const fetchImpl=async(u,o)=>{calls.push([u,o]);return {ok:true,json:async()=>u.endsWith('uploadMedia')?{url:'https://media.example.com/ref.webp'}:u.endsWith('/calculate')?{code:0,data:{price:0.7}}:result('queued')}};
 assert.deepEqual(await startAtlasPilot(j,0,prepared,{...policy,pilotSpendApproved:false},{key:'apikey-fixture',uploadJournal:uploadFixture,authorize:async()=>true,fetchImpl}),{kind:'blocked'});assert.equal(calls.length,0);
 assert.deepEqual(await startAtlasPilot(j,0,prepared,policy,{key:'apikey-fixture',uploadJournal:uploadFixture,authorize:async()=>true,fetchImpl}),{kind:'accepted',operation:'pred1'});
 assert.equal(calls.length,3);
 assert.deepEqual(Buffer.from(await calls[0][1].body.get('file').arrayBuffer()),Buffer.from(data,'base64'));
 assert.deepEqual(JSON.parse(calls[1][1].body),atlasSubmitBody(options,'https://media.example.com/ref.webp'));
 assert.equal(calls[1][0],'https://api.atlascloud.ai/api/v1/model/calculate');
 assert.equal(calls[1][1].body,calls[2][1].body);
 assert.equal(calls[2][1].headers['X-AtlasCloud-Object-Expiration-Hours'],'1');
 // An observed upload must be durably recorded before a quote or paid call.
 for(const [begin,record,expected] of [[false,true,0],[true,false,1]]){
  const visited=[];
  const f=async(u)=>{visited.push(u);return {ok:true,json:async()=>({url:'https://media.example.com/ref.webp'})};};
  const uploadJournal={begin:async()=>begin,record:async()=>record};
  assert.deepEqual(await startAtlasPilot(j,0,prepared,policy,{key:'apikey-fixture',authorize:async()=>true,fetchImpl:f,uploadJournal}),{kind:begin?'uncertain':'blocked'});
  assert.equal(visited.length,expected);
 }
 const receipt=[];
 assert.deepEqual(await startAtlasPilot(j,0,prepared,policy,{key:'apikey-fixture',authorize:async()=>true,fetchImpl:async()=>{throw Error('upload timeout')},uploadJournal:{begin:async()=>true,record:async(c,r)=>{receipt.push(r);return true}}}),{kind:'uncertain'});
 assert.deepEqual(receipt,[{kind:'uncertain'}]);
 let overpriced=[];
 assert.deepEqual(await startAtlasPilot(j,0,prepared,policy,{key:'apikey-fixture',uploadJournal:uploadFixture,authorize:async()=>true,fetchImpl:async(u)=>{overpriced.push(u);return {ok:true,json:async()=>u.endsWith('uploadMedia')?{url:'https://media.example.com/ref.webp'}:{code:0,data:{price:0.71}}}}}),{kind:'blocked'});
 assert.equal(overpriced.length,2);assert.ok(!overpriced.some(u=>u.endsWith('generateVideo')));
 let count=0;
 assert.deepEqual(await startAtlasPilot(j,0,prepared,policy,{key:'apikey-fixture',uploadJournal:uploadFixture,authorize:async()=>true,fetchImpl:async(u)=>{count++;if(u.endsWith('uploadMedia'))return {ok:true,json:async()=>({url:'https://media.example.com/ref.webp'})};if(u.endsWith('/calculate'))return {ok:true,json:async()=>({code:0,data:{price:0.7}})};throw Error('ambiguous')}}),{kind:'uncertain'});assert.equal(count,3);
});
test('poll never calls provider for stale or cancelled work',async()=>{
 let count=0;const fetchImpl=async()=>{count++;return {ok:true,json:async()=>result('processing')}};
 assert.deepEqual(await pollAtlasPilot(job,{...ctx,revision:1},{key:'apikey-fixture',fetchImpl}),{kind:'unknown'});assert.equal(count,0);
 assert.deepEqual(await pollAtlasPilot(job,ctx,{key:'apikey-fixture',fetchImpl}),{kind:'pending'});assert.equal(count,1);
});

test('effective quote is bounded by both per-shot tariff and authorized cap; estimates fail closed',()=>{
 const q=(price,extra={})=>({code:0,data:{price,...extra}});
 assert.equal(atlasQuoteAllowed(q('0.700000'),7,policy),true);
 for(const price of [0.70001,null,'','0x0',-1,Infinity])assert.equal(atlasQuoteAllowed(q(price),7,policy),false);
 assert.equal(atlasQuoteAllowed(q(.7,{estimated:true}),7,policy),false);
 assert.equal(atlasQuoteAllowed(q(.7,{estimated:null}),7,policy),false);
 assert.equal(atlasQuoteAllowed(q(.7),7,{...policy,maxAuthorizedCents:69}),false);
 assert.equal(atlasQuoteAllowed({code:400,data:{price:0}},7,policy),false);
});

test('documented submission and polling envelopes preserve operation binding without inventing missing metadata',()=>{
 for(const code of [0,200]){assert.equal(atlasAccepted({code,data:{id:'pred1',status:'processing'}}),'pred1');assert.equal(atlasAccepted({code,data:{id:'pred1',status:'processing',model:'other'}}),null);}
 assert.equal(atlasAccepted({code:400,data:{id:'pred1',status:'processing'}}),null);
 assert.equal(atlasAccepted({code:200,data:{id:'../escape',status:'processing'}}),null);
 for(const code of [undefined,0,200]){const envelope=code===undefined?{}:{code};const data={id:'pred1',status:'completed',outputs:['https://storage.atlascloud.ai/outputs/clip.mp4']};assert.equal(atlasStatus(job,ctx,{...envelope,data}).kind,'ingest');assert.equal(atlasStatus(job,ctx,{...envelope,data:{...data,model:'wrong'}}).kind,'unknown');assert.equal(atlasStatus(job,ctx,{...envelope,data:{...data,id:'wrong'}}).kind,'unknown');assert.equal(atlasStatus(job,ctx,{...envelope,data:{...data,status:'succeeded'}}).kind,'ingest');assert.equal(atlasStatus(job,ctx,{...envelope,data:{...data,outputs:[]}}).kind,'unknown');}
 assert.equal(atlasStatus(job,ctx,{code:400,data:{id:'pred1',status:'processing'}}).kind,'unknown');
});
test('auth probe requires documented balance response, not arbitrary HTTP 200',async()=>{
 const balance={object:'balance',scope:'account',account:{id:'acc_fixture'},available:{currency:'usd',value:'0.000000'}};
 assert.equal(atlasBalanceVerified(balance),true);
 for(const bad of [{},{...balance,object:'error'},{...balance,available:{currency:'usd',value:'NaN'}},{...balance,scope:'other'}])assert.equal(!!atlasBalanceVerified(bad),false);
 assert.deepEqual(await probeAtlas({key:'apikey-fixture',fetchImpl:async()=>({ok:true,json:async()=>({message:'unexpected'})})}),{kind:'unavailable'});
});

test('fresh authorization is required before upload, quote and paid generation',async()=>{
 const bytes=Buffer.from('UklGRiQAAABXRUJQVlA4TBcAAAAv/8A/AAcQ/Y/+BwAU6f9/iuh/6n//AQA=','base64'),data=bytes.toString('base64');
 const ref={characterId:'amara',version:'v1',sha256:createHash('sha256').update(bytes).digest('hex')};
 const j={id:'j',ownerId:'o',reference:ref,reservedCents:230,committedCents:70,shots:[{seconds:7,attempt:{id:'a',phase:'submitting'}}]};
 const prepared={ok:true,reference:ref,shots:[{...options,duration:7,resolution:'1280x720',aspectRatio:'16:9',n:1,generateAudio:false,inputReferences:[{data,mediaType:'image/webp'}]}]};
 for(const failAt of [1,2,3,4]){
  let checks=0;const calls=[];
  const authorize=async c=>{assert.equal(c.ownerId,'o');assert.equal(c.attemptId,'a');assert.deepEqual(c.reference,ref);return ++checks!==failAt};
  const fetchImpl=async u=>{calls.push(u);return {ok:true,json:async()=>u.endsWith('uploadMedia')?{url:'https://media.example.com/ref.webp'}:{code:0,data:{price:0.7}}}};
  assert.deepEqual(await startAtlasPilot(j,0,prepared,policy,{key:'apikey-fixture',uploadJournal:uploadFixture,authorize,fetchImpl}),{kind:'blocked'});
  assert.equal(calls.length,Math.max(0,failAt-2));assert.ok(!calls.some(u=>u.endsWith('generateVideo')));
 }
 // Revocation during the durable upload-ticket RPC must prevent even input
 // exposure. Keep the ticket conservative; never fabricate an upload receipt.
 let granted=true;
 const events=[];
 assert.deepEqual(await startAtlasPilot(j,0,prepared,policy,{key:'apikey-fixture',authorize:async()=>{events.push('authorize');return granted},uploadJournal:{begin:async()=>{events.push('ticket');granted=false;return true},record:async()=>{events.push('receipt');return true}},fetchImpl:async()=>{events.push('transport');throw Error('unexpected transport')}}),{kind:'blocked'});
 assert.deepEqual(events,['authorize','ticket','authorize']);
 let calls=0;const fetchImpl=async()=>{calls++;throw Error('unexpected transport')};
 for(const authorize of [undefined,async()=>1,async()=>{throw Error('offline')}])assert.deepEqual(await startAtlasPilot(j,0,prepared,policy,{key:'apikey-fixture',uploadJournal:uploadFixture,authorize,fetchImpl}),{kind:'blocked'});
 assert.equal(calls,0);
});

test('Atlas reference header preflight rejects malformed, undersized, or too-wide images',()=>{
 const good=Buffer.from('UklGRiQAAABXRUJQVlA4TBcAAAAv/8A/AAcQ/Y/+BwAU6f9/iuh/6n//AQA=','base64');
 const small=Buffer.from('UklGRiQAAABXRUJQVlA4TBcAAAAv7sA/AAcQ/Y/+BwAU6f9/iuh/6v//AAA=','base64');
 const wide=Buffer.from('UklGRjoAAABXRUJQVlA4TC0AAAAvX8k7AAcQ/Y/+BwQkSf//kxH9z/jPf/7zn//85z//+c9//vOf//znP//5/1MA','base64');
 assert.equal(atlasReferenceDimensionsAllowed(good),true);
 for(const bad of [small,wide,good.subarray(0,-1),Buffer.from('not WebP')])assert.equal(atlasReferenceDimensionsAllowed(bad),false);
});
test('matching digest alone cannot authorize invalid reference upload',async()=>{
 const bytes=Buffer.from('not WebP'),data=bytes.toString('base64');
 const ref={characterId:'amara',version:'v1',sha256:createHash('sha256').update(bytes).digest('hex')};
 const j={id:'j',ownerId:'o',reference:ref,reservedCents:230,committedCents:70,shots:[{seconds:7,attempt:{id:'a',phase:'submitting'}}]};
 const prepared={ok:true,reference:ref,shots:[{...options,duration:7,resolution:'1280x720',aspectRatio:'16:9',n:1,generateAudio:false,inputReferences:[{data,mediaType:'image/webp'}]}]};
 let calls=0;
 assert.deepEqual(await startAtlasPilot(j,0,prepared,policy,{key:'apikey-fixture',uploadJournal:uploadFixture,authorize:async()=>true,fetchImpl:async()=>{calls++;throw Error('unexpected upload')}}),{kind:'blocked'});
 assert.equal(calls,0);
});

test('direct Atlas transport independently enforces the pilot ceiling and rejects malformed quotes',async()=>{
 for(const maxAuthorizedCents of [undefined,null,0,-1,500.5,501,10000,Infinity,'500']){
  const p={...policy,maxAuthorizedCents};
  assert.equal(atlasPolicy(p),false);
  assert.equal(atlasQuoteAllowed({code:0,data:{price:0}},7,p),false);
  let calls=0;
  assert.deepEqual(await startAtlasPilot(null,0,null,p,{key:'apikey-fixture',uploadJournal:uploadFixture,authorize:async()=>true,fetchImpl:async()=>{calls++;throw Error('unexpected network')}}),{kind:'blocked'});
  assert.equal(calls,0);
 }
 for(const data of [null,undefined,1,true,'bad',[],{price:0,estimated:true}])assert.equal(atlasQuoteAllowed({code:0,data},7,policy),false);
 assert.equal(atlasQuoteAllowed({code:0,error:'provider error',data:{price:0}},7,policy),false);
 assert.equal(atlasPolicy(policy),true);
 assert.equal(atlasQuoteAllowed({code:0,data:{price:'0.70'}},7,policy),true);
});

test('only exact character1 conditioning is permitted and error envelopes never accept a paid job',()=>{
 for(const prompt of ['character1 walking','(character1) reading','character1, character1']){
  assert.equal(atlasPromptAllowed(prompt),true);
  assert.ok(atlasSubmitBody({...options,prompt},'https://media.example.com/ref.webp'));
 }
 for(const prompt of ['character10 walking','notcharacter1','character1_suffix','character1 and character2','character1 and CHARACTER2','character1 and character01','walking',null]){
  assert.equal(atlasPromptAllowed(prompt),false);
  assert.equal(atlasSubmitBody({...options,prompt},'https://media.example.com/ref.webp'),null);
 }
 const data={id:'pred1',status:'queued'};
 assert.equal(atlasAccepted({code:200,data}),'pred1');
 assert.equal(atlasAccepted({code:200,data,error:'provider error'}),null);
 for(const malformed of [null,0,1,'bad',true,[],{code:400,data},{data:{...data,id:'other'}}])assert.equal(atlasStatus(job,ctx,malformed).kind,'unknown');
 assert.equal(atlasStatus(job,ctx,{data}).kind,'pending');
});
test('unbound character prompt cannot upload a valid approved reference',async()=>{
 const bytes=Buffer.from('UklGRiQAAABXRUJQVlA4TBcAAAAv/8A/AAcQ/Y/+BwAU6f9/iuh/6n//AQA=','base64');
 const ref={characterId:'amara',version:'v1',sha256:createHash('sha256').update(bytes).digest('hex')};
 const j={id:'j',ownerId:'o',reference:ref,reservedCents:230,committedCents:70,shots:[{seconds:7,attempt:{id:'a',phase:'submitting'}}]};
 const prepared={ok:true,reference:ref,shots:[{...options,prompt:'character10 walking',duration:7,resolution:'1280x720',aspectRatio:'16:9',n:1,generateAudio:false,inputReferences:[{data:bytes.toString('base64'),mediaType:'image/webp'}]}]};
 let calls=0;
 assert.deepEqual(await startAtlasPilot(j,0,prepared,policy,{key:'apikey-fixture',uploadJournal:uploadFixture,authorize:async()=>true,fetchImpl:async()=>{calls++;throw Error('unexpected upload')}}),{kind:'blocked'});
 assert.equal(calls,0);
});

test('token-billing indicators cannot authorize a fixed-price pilot',()=>{
 const q=extra=>({code:0,data:{price:'0.70',...extra}});
 for(const estimated_tokens of [0,1500,null,'1500']){
  assert.equal(atlasQuoteAllowed(q({estimated_tokens}),7,policy),false);
  assert.equal(atlasQuoteAllowed(q({estimated:false,estimated_tokens}),7,policy),false);
 }
 assert.equal(atlasQuoteAllowed(q({estimated:false,origin_price:'0.80',discount:87.5}),7,policy),true);
 assert.equal(atlasQuoteAllowed(q({}),7,policy),true);
});

test('nested provider errors cannot attest accepted, pending or completed operations',()=>{
 for(const status of ['created','queued','processing','completed','succeeded']){
  const data={...result(status,['https://media.example.com/clip.mp4']).data,error:'provider reported failure'};
  assert.equal(atlasAccepted({code:0,data}),null);
  assert.equal(atlasStatus(job,ctx,{code:0,data}).kind,'unknown');
 }
 for(const status of ['failed','timeout']){
  const data={...result(status).data,error:'provider reported failure'};
  assert.equal(atlasStatus(job,ctx,{code:0,data}).kind,'failed');
 }
 const data={...result('completed',['https://media.example.com/clip.mp4']).data,error:''};
 assert.equal(atlasAccepted({code:0,data}),'pred1');
 assert.equal(atlasStatus(job,ctx,{code:0,data}).kind,'ingest');
});

test('contradictory upload and quote envelopes never authorize a paid generation',()=>{
 const url='https://media.example.com/ref.webp';
 assert.equal(atlasUploadedUrl({url}),url);
 for(const code of [0,200])assert.equal(atlasUploadedUrl({code,url}),url);
 for(const response of [null,[],{url:'http://media.example.com/ref.webp'},{url,code:400},{url,error:'upload failed'},{url,data:{error:'upload failed'}}])assert.equal(atlasUploadedUrl(response),null);
 for(const error of ['quote failed',{message:'quote failed'},true])assert.equal(atlasQuoteAllowed({code:0,data:{price:0,error}},7,policy),false);
 assert.equal(atlasQuoteAllowed({code:0,data:{price:0.7,error:''}},7,policy),true);
});

test('documented Atlas upload envelopes are accepted only when unambiguous',()=>{
 const url='https://media.example.com/ref.webp',other='https://media.example.com/other.webp';
 for(const response of [{data:{download_url:url}},{code:0,data:{download_url:url,filename:'reference.webp',size:123}},{code:200,url,data:{download_url:url}}])assert.equal(atlasUploadedUrl(response),url);
 for(const response of [{url,data:{download_url:other}},{url,data:{download_url:null}},{url:null,data:{download_url:url}},{url,data:[{download_url:url}]},{data:{download_url:url,error_code:1}},{code:400,data:{download_url:url}},{data:{code:400,download_url:url}},{data:{download_url:'http://media.example.com/ref.webp'}},{data:{url}}])assert.equal(atlasUploadedUrl(response),null);
});

test('explicit provider error codes cannot attest successful operations',()=>{
 for(const status of ['created','queued','processing','completed','succeeded']){
  for(const error_code of [1039,1,-1,'1039',true,{}]){
   const data={...result(status,['https://media.example.com/clip.mp4']).data,error_code};
   assert.equal(atlasAccepted({code:0,data}),null);
   assert.equal(atlasStatus(job,ctx,{code:0,data}).kind,'unknown');
  }
 }
 for(const error_code of [0,null,undefined]){
  const data={...result('completed',['https://media.example.com/clip.mp4']).data,error_code};
  assert.equal(atlasAccepted({code:0,data}),'pred1');
  assert.equal(atlasStatus(job,ctx,{code:0,data}).kind,'ingest');
 }
 for(const status of ['failed','timeout']){
  const data={...result(status).data,error_code:1039};
  assert.equal(atlasStatus(job,ctx,{code:0,data}).kind,'failed');
 }
});

test('nonzero or malformed provider error codes block upload and exact price quote',()=>{
 const url='https://media.example.com/ref.webp';
 for(const error_code of [1039,1,-1,'0','1039',false,true,{}]){
  assert.equal(atlasUploadedUrl({url,error_code}),null);
  assert.equal(atlasUploadedUrl({url,data:{error_code}}),null);
  assert.equal(atlasQuoteAllowed({code:0,error_code,data:{price:0.7}},7,policy),false);
  assert.equal(atlasQuoteAllowed({code:0,data:{price:0.7,error_code}},7,policy),false);
 }
 for(const error_code of [0,null,undefined]){
  assert.equal(atlasUploadedUrl({url,error_code,data:{error_code}}),url);
  assert.equal(atlasQuoteAllowed({code:0,error_code,data:{price:0.7,error_code}},7,policy),true);
 }
});

test('top-level provider error codes cannot attest acceptance, polling or terminal failure',()=>{
 for(const error_code of [1039,1,-1,'0','1039',false,true,{}]){
  for(const status of ['created','queued','processing','completed','succeeded']){
   const response={...result(status,['https://media.example.com/clip.mp4']),error_code};
   assert.equal(atlasAccepted(response),null);
   assert.equal(atlasStatus(job,ctx,response).kind,'unknown');
  }
  for(const status of ['failed','timeout']){
   assert.equal(atlasStatus(job,ctx,{...result(status),error_code}).kind,'unknown');
  }
 }
 for(const error_code of [0,null,undefined]){
  const response={...result('completed',['https://media.example.com/clip.mp4']),error_code};
  assert.equal(atlasAccepted(response),'pred1');
  assert.equal(atlasStatus(job,ctx,response).kind,'ingest');
  assert.equal(atlasStatus(job,ctx,{...result('failed'),error_code}).kind,'failed');
 }
});

test('terminal failure with contradictory outputs retains exposure',()=>{
 for(const status of ['failed','timeout']){
  for(const outputs of [['https://media.example.com/clip.mp4'],[''],[null],null,{},'https://media.example.com/clip.mp4']){
   const data={...result(status).data,outputs,error_code:1039};
   assert.equal(atlasStatus(job,ctx,{code:0,data}).kind,'unknown');
  }
  for(const outputs of [undefined,[]]){
   const data={...result(status).data,outputs,error_code:1039};
   assert.equal(atlasStatus(job,ctx,{code:0,data}).kind,'failed');
  }
 }
 assert.equal(atlasStatus(job,ctx,result('completed',['https://media.example.com/clip.mp4'])).kind,'ingest');
});

test('pre-claim balance probe rejects insufficient funds, contradictory errors and fractional-cent rounding',async()=>{
 const money=value=>({currency:'usd',value});
 const zero=money('0');
 const balance=(value,cash=value)=>({object:'balance',scope:'account',account:{id:'acc_fixture'},available:money(value),cash:money(cash),bonus:zero,subscription_bonus:zero,frozen:zero,credit_grant:{remaining_overdraft:zero,overdrawn:zero}});
 const probe=(body,minimumCents=70)=>probeAtlas({key:'apikey-fixture',minimumCents,fetchImpl:async()=>({ok:true,json:async()=>body})});
 for(const value of ['0','-1.000000','0.69','0.699999'])assert.deepEqual(await probe(balance(value)),{kind:'insufficient-balance'});
 for(const value of ['0.700000','0.700001','10'])assert.deepEqual(await probe(balance(value)),{kind:'authenticated'});
 for(const value of ['0.6999999','NaN','1e3'])assert.deepEqual(await probe(balance(value)),{kind:'unavailable'});
 for(const extra of [{error_code:1039},{error:'denied'},{code:403}])assert.deepEqual(await probe({...balance('10'),...extra}),{kind:'unavailable'});
 for(const minimum of [0,-1,501,1.5])assert.deepEqual(await probe(balance('10'),minimum),{kind:'unavailable'});
 for(const body of [
  {...balance('10','0.70'),frozen:money('0.01')},
  {...balance('10','0'),credit_grant:{remaining_overdraft:money('10'),overdrawn:zero}},
  {...balance('10'),credit_grant:{remaining_overdraft:zero,overdrawn:money('0.01')}},
  balance('10','0.60')
 ])assert.deepEqual(await probe(body),{kind:'insufficient-balance'});
 assert.deepEqual(await probe({...balance('0.70','0.20'),bonus:money('0.20'),subscription_bonus:money('0.30')}),{kind:'authenticated'});
 for(const body of [
  {...balance('0.70'),cash:undefined},
  {...balance('0.70'),credit_grant:{remaining_overdraft:money('NaN'),overdrawn:zero}},
  {...balance('0.70'),bonus:{currency:'eur',value:'0'}},
  {...balance('0.70'),credit_grant:undefined}
 ])assert.deepEqual(await probe(body),{kind:'unavailable'});
});

const erasureOwner='11111111-1111-1111-1111-111111111111';
const erasureAttempt={jobId:'22222222-2222-2222-2222-222222222222',shot:1,attemptId:'historical-attempt',phase:'accepted',operation:'historical-prediction'};
function erasureFixture(){
 const f={rows:[{...erasureAttempt}],dbCalls:0,fetchCalls:0,afterFetch:null,status:200,body:{code:0,data:{id:erasureAttempt.operation,model:MODEL,status:'completed',outputs:['https://media.example.com/private.mp4']}}};
 f.db={rpc:async(name,args)=>{assert.deepEqual(args,{p_owner:erasureOwner});f.dbCalls++;if(name==='stories_pilot_erasure_provider_inventory')return {data:f.rows,error:null};assert.equal(name,'stories_pilot_erasure_upload_inventory');return {data:f.uploads!==undefined?f.uploads:Array.isArray(f.rows)?f.rows.map(({jobId,shot,attemptId})=>({jobId,shot,attemptId,phase:'untracked',digest:null})):null,error:null};}};
 f.fetchImpl=async(url,init)=>{f.fetchCalls++;assert.equal(url,'https://api.atlascloud.ai/api/v1/model/prediction/'+erasureAttempt.operation);assert.equal(init.method,'GET');assert.equal(init.redirect,'error');if(f.afterFetch)f.afterFetch();return {ok:f.status===200,status:f.status,json:async()=>f.body};};
 f.run=(patch={})=>inspectAtlasErasureAttempt({db:f.db,verifiedOwnerId:erasureOwner,attempt:{...erasureAttempt},key:'apikey-fixture',fetchImpl:f.fetchImpl,...patch});
 return f;
}
test('quarantined historical accepted operation reports terminal state only, not media or deletion',async()=>{
 const f=erasureFixture();assert.deepEqual(await f.run(),{kind:'provider-terminal-success'});assert.equal(f.dbCalls,4);assert.equal(f.fetchCalls,1);
 f.body.data.status='failed';f.body.data.outputs=[];f.body.data.error_code=12;assert.deepEqual(await f.run(),{kind:'provider-terminal-failure'});
 delete f.body.data.error_code;f.body.data.status='processing';assert.deepEqual(await f.run(),{kind:'provider-pending'});
});
test('erasure inspection never polls missing, ambiguous, duplicate or foreign inventory entries',async()=>{
 for(const rows of [null,[],[{...erasureAttempt,jobId:'33333333-3333-3333-3333-333333333333'}],[{...erasureAttempt,operation:'other'}],[erasureAttempt,erasureAttempt],Array(65).fill(erasureAttempt)]){
  const f=erasureFixture();f.rows=rows;assert.deepEqual(await f.run(),{kind:'unresolved'});assert.equal(f.fetchCalls,0);
 }
 const f=erasureFixture();for(const attempt of [{...erasureAttempt,phase:'uncertain',operation:null},{...erasureAttempt,operation:'../bad'}])assert.deepEqual(await f.run({attempt}),{kind:'unresolved'});
 assert.equal(f.dbCalls,0);assert.equal(f.fetchCalls,0);
});
test('expired or malformed prediction and inconsistent terminal output are never erasure evidence',async()=>{
 const f=erasureFixture();f.status=404;assert.deepEqual(await f.run(),{kind:'unresolved'});f.status=200;
 const good={...f.body.data};
 for(const data of [{...good,id:'wrong'},{...good,model:'wrong'},{...good,status:'failed'},{...good,outputs:[]},{...good,outputs:['http://wrong']},{...good,status:'processing'}]){
  f.body={code:0,data};assert.deepEqual(await f.run(),{kind:'unresolved'});
 }
 f.body={code:400,data:good};assert.deepEqual(await f.run(),{kind:'unresolved'});
});
test('late inventory change or unavailable authorization invalidates an otherwise valid terminal response',async()=>{
 const f=erasureFixture();f.afterFetch=()=>{f.rows=null;};assert.deepEqual(await f.run(),{kind:'unresolved'});assert.equal(f.dbCalls,4);
 const g=erasureFixture();g.db.rpc=async()=>{throw Error('unavailable');};assert.deepEqual(await g.run(),{kind:'unresolved'});assert.equal(g.fetchCalls,0);
});

test('whole journal snapshot rejects unrelated late receipts and permits stable reordering',async()=>{
 const other={...erasureAttempt,shot:0,attemptId:'other-attempt',phase:'begun',operation:null};
 const f=erasureFixture();f.rows.push(other);f.afterFetch=()=>{f.rows[1]={...other,phase:'accepted',operation:'late-prediction'}};
 assert.deepEqual(await f.run(),{kind:'unresolved'});
 const g=erasureFixture();g.afterFetch=()=>g.rows.push(other);assert.deepEqual(await g.run(),{kind:'unresolved'});
 const h=erasureFixture();h.rows.push(other);h.afterFetch=()=>h.rows.reverse();assert.deepEqual(await h.run(),{kind:'provider-terminal-success'});
});
test('entire journal rejects malformed rows, duplicate attempt identities and reused operations before polling',async()=>{
 for(const row of [
  {...erasureAttempt,shot:0},
  {...erasureAttempt,attemptId:'other-attempt'},
  {...erasureAttempt,attemptId:'other-attempt',phase:'uncertain'},
  {...erasureAttempt,attemptId:'other-attempt',phase:'begun',operation:null,extra:true},
  {...erasureAttempt,attemptId:'other-attempt',phase:'bad',operation:null}
 ]){
  const f=erasureFixture();f.rows.push(row);assert.deepEqual(await f.run(),{kind:'unresolved'});assert.equal(f.fetchCalls,0);
 }
});


test('nonterminal Atlas receipts must not advertise output descriptors',()=>{
 for(const status of ['created','queued','processing']){
  const {outputs,...data}=result(status).data;
  assert.equal(atlasStatus(job,ctx,{data}).kind,'pending');
  assert.equal(atlasStatus(job,ctx,{data:{...data,outputs:[]}}).kind,'pending');
  for(const invalid of [null,{},'https://media.example.com/clip.mp4',['https://media.example.com/clip.mp4']])assert.equal(atlasStatus(job,ctx,{data:{...data,outputs:invalid}}).kind,'unknown');
 }
});

test('historical prediction observation binds late input receipts and exact upload inventory identities',async()=>{
 const {jobId,shot,attemptId}=erasureAttempt;
 const begun={jobId,shot,attemptId,phase:'begun',digest:null};
 const uploaded={...begun,phase:'uploaded',digest:'a'.repeat(64)};
 const f=erasureFixture();f.uploads=[begun];f.afterFetch=()=>{f.uploads=[uploaded]};
 assert.deepEqual(await f.run(),{kind:'unresolved'});
 assert.equal(f.fetchCalls,1);
 const stable=erasureFixture();stable.uploads=[uploaded];assert.deepEqual(await stable.run(),{kind:'provider-terminal-success'});
 for(const uploads of [null,[],[begun,begun],[{...begun,jobId:'33333333-3333-3333-3333-333333333333'}],[{...begun,shot:0}],[{...begun,phase:'uploaded'}],[{...begun,digest:'a'.repeat(64)}],[{...uploaded,digest:'https://private.example.com/ref.webp'}],[{...begun,extra:true}]]){
  const bad=erasureFixture();bad.uploads=uploads;
  assert.deepEqual(await bad.run(),{kind:'unresolved'});assert.equal(bad.fetchCalls,0);
 }
});
