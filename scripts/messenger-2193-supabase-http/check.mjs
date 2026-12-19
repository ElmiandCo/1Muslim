// Runs only against the ephemeral loopback Supabase stack, never hosted projects.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
const cfg=JSON.parse(readFileSync(process.argv[2],'utf8'));
const api=cfg.API_URL;
assert.match(api,/^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
const anon=cfg.ANON_KEY, service=cfg.SERVICE_ROLE_KEY;
assert.ok(anon&&service,'local API keys missing');
async function request(path, token, method='GET', body, options={}) {
  const headers={apikey:token===service?service:anon,Authorization:'Bearer '+token,...options};
  let payload=body;
  if(body!==undefined && typeof body!=='string'){
    headers['Content-Type']='application/json';payload=JSON.stringify(body);
  }
  const response=await fetch(api+path,{method,headers,body:payload});
  const raw=await response.text();
  let data;try{data=JSON.parse(raw)}catch{data=raw}
  return {ok:response.ok,status:response.status,data};
}
function pass(r,label){assert.ok(r.ok,label+' HTTP '+r.status+' '+JSON.stringify(r.data));return r.data}
function denied(r,label){assert.ok(!r.ok,label+' unexpectedly succeeded')}
async function user(label) {
  const email=label+'@example.test',password=randomUUID()+'Aa1!';
  const made=pass(await request('/auth/v1/admin/users',service,'POST',{email,password,email_confirm:true}),'create local user');
  const session=pass(await request('/auth/v1/token?grant_type=password',anon,'POST',{email,password}),'sign in local user');
  assert.equal(session.user.id,made.id);return {id:made.id,token:session.access_token};
}
const a=await user('member-a'),b=await user('member-b'),c=await user('nonmember');
// Public JWTs and service-role REST cannot change the owner-only control.
for(const token of [a.token,c.token,service]){
  denied(await request('/rest/v1/messenger_deletion_control?singleton=eq.true',token,'PATCH',{frozen:false}),'control update denied');
  denied(await request('/rest/v1/messenger_deletion_control?select=frozen',token),'control read denied');
}
const thread=randomUUID();
async function insert(table,body){return pass(await request('/rest/v1/'+table,service,'POST',body,{Prefer:'return=minimal'}),'seed '+table)}
await insert('dm_participants',[a,b].map(x=>({conversation_id:thread,user_id:x.id})));
await insert('dm_group_members',[a,b].map(x=>({group_id:thread,user_id:x.id,joined_at:new Date(Date.now()-86400000).toISOString()})));
async function rpc(name,user,args){return request('/rest/v1/rpc/'+name,user.token,'POST',args)}
async function action(user,kind,act){return rpc('messenger_set_inbox_state',user,{p_kind:kind,p_thread:thread,p_action:act})}
async function upload(bucket,key,user){return request('/storage/v1/object/'+bucket+'/'+key,user.token,'POST','local fixture bytes',{'Content-Type':'text/plain','x-upsert':'false'})}
async function sign(bucket,key,user){return request('/storage/v1/object/sign/'+bucket+'/'+key,user.token,'POST',{expiresIn:60})}
async function visible(table,user){return pass(await request('/rest/v1/'+table+'?select=id',user.token),'select messages')}
for(const kind of ['direct','group']){
  const bucket=kind==='direct'?'dm-attachments':'dm-group-attachments';
  const table=kind==='direct'?'dm_messages':'dm_group_messages';
  const threadCol=kind==='direct'?'conversation_id':'group_id';
  const attachmentCol=kind==='direct'?'attachment_path':'attachment_url';
  pass(await request('/storage/v1/bucket',service,'POST',{id:bucket,name:bucket,public:false}),'create private local bucket');
  const old=thread+'/'+b.id+'/old.txt',oldId=randomUUID();
  pass(await upload(bucket,old,b),'member upload old '+kind);
  await insert(table,{id:oldId,[threadCol]:thread,sender_id:b.id,created_at:new Date(Date.now()-3600000).toISOString(),[attachmentCol]:old});
  assert.equal((await visible(table,a)).length,1);
  pass(await sign(bucket,old,a),'member signs old '+kind);
  denied(await sign(bucket,old,c),'nonmember signs old '+kind);
  denied(await action(c,kind,'delete'),'nonmember mutation '+kind);
  pass(await action(a,kind,'delete'),'soft delete '+kind);
  assert.equal((await visible(table,a)).length,0);
  denied(await sign(bucket,old,a),'recovering member signs old '+kind);
  pass(await sign(bucket,old,b),'other member retains old '+kind);
  pass(await action(a,kind,'restore'),'restore '+kind);
  pass(await sign(bucket,old,a),'restored member signs old '+kind);
  pass(await action(a,kind,'delete'),'soft delete again '+kind);
  pass(await action(a,kind,'delete_forever'),'permanent cutoff '+kind);
  denied(await action(a,kind,'restore'),'restore after permanent cutoff '+kind);
  denied(await sign(bucket,old,a),'permanently hidden signed URL '+kind);
  denied(await upload(bucket,thread+'/'+b.id+'/spoofed.txt',a),'spoofed owner upload '+kind);
  const fresh=thread+'/'+a.id+'/new.txt',freshId=randomUUID();
  pass(await upload(bucket,fresh,a),'fresh attachment upload after cutoff '+kind);
  denied(await sign(bucket,fresh,a),'unlinked fresh attachment '+kind);
  await insert(table,{id:freshId,[threadCol]:thread,sender_id:a.id,created_at:new Date(Date.now()+1000).toISOString(),[attachmentCol]:fresh});
  pass(await sign(bucket,fresh,a),'newly linked attachment '+kind);
  pass(await sign(bucket,old,b),'other participant old attachment '+kind);
  denied(await sign(bucket,old,a),'old attachment remains hidden '+kind);
  denied(await sign(bucket,fresh,c),'nonmember new attachment '+kind);
  assert.deepEqual(await visible(table,a),[{id:freshId}]);
  assert.equal((await visible(table,b)).length,2);
  assert.equal((await visible(table,c)).length,0);
  const state=pass(await rpc('messenger_my_inbox_state',a,{}),'read own state');
  assert.ok(state.some(x=>x.thread_kind===kind&&x.thread_id===thread&&x.history_hidden_before));
  assert.equal(pass(await rpc('messenger_my_inbox_state',c,{}),'nonmember own state').length,0);
  // New notification rows via the actual REST endpoint (not external email dispatch).
  const entityType=kind==='direct'?'dm_message':'dm_group_message';
  const type='message';
  pass(await action(a,kind,'mute'),'mute '+kind);
  await insert('notifications',[a,b].map(x=>({recipient_id:x.id,type,entity_type:entityType,entity_id:freshId})));
  const readAlerts=async x=>pass(await request('/rest/v1/notifications?select=entity_id&entity_id=eq.'+freshId,x.token),'read alerts');
  assert.equal((await readAlerts(a)).length,0);
  assert.equal((await readAlerts(b)).length,1);
  assert.equal((await readAlerts(c)).length,0);
  pass(await action(a,kind,'unmute'),'unmute '+kind);
  await insert('notifications',{recipient_id:a.id,type,entity_type:entityType,entity_id:freshId});
  assert.equal((await readAlerts(a)).length,1);
  console.log('PASS real local Auth, REST, Storage signed URL and notification-row isolation: '+kind);
}
