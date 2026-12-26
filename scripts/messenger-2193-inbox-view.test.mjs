import test from 'node:test';
import assert from 'node:assert/strict';
import {inboxVisibility,inboxUnread,recoveryLabel,inboxKey,RECOVERY_MS} from '../app/lib/messenger-inbox-state.ts';
const deleted=Date.parse('2026-12-17T01:00:00Z'),until=deleted+RECOVERY_MS;
const iso=n=>new Date(n).toISOString();
const row={thread_kind:'direct',thread_id:'test',pinned:false,muted:false,manual_unread:false,read_at:null,recover_until:iso(until),history_hidden_before:null,server_now:iso(deleted)};
test('recoverable rows never enter ordinary inbox; exact expiry hides old history even with stale snapshot',()=>{
 assert.equal(inboxVisibility(row,iso(until+1),until-1).visible,false);
 assert.deepEqual(inboxVisibility(row,iso(deleted),until),{recovering:false,cutoff:deleted,visible:false});
 assert.equal(inboxVisibility(row,iso(deleted+1),until).visible,true);
});
test('previous irreversible cutoff survives restore; group and direct keys do not collide',()=>{
 assert.equal(inboxVisibility({...row,recover_until:null,history_hidden_before:iso(deleted)},undefined,until).visible,false);
 assert.notEqual(inboxKey('direct','same'),inboxKey('group','same'));
});
test('manual unread, read timestamp and recovery countdown',()=>{
 assert.equal(inboxUnread({...row,manual_unread:true},undefined,0,0),true);
 assert.equal(inboxUnread({...row,read_at:iso(deleted)},iso(deleted),3,0),false);
 assert.equal(recoveryLabel(iso(until),until-1),'1m remaining');
 assert.equal(recoveryLabel(iso(until),until),'Recovery ended');
});

import {readFileSync} from 'node:fs';
test('direct conversation entry and cached history use the recovery state rather than only the inbox row',()=>{
 const page=readFileSync(new URL('../app/messages/page.tsx',import.meta.url),'utf8');
 assert.ok(page.includes('!threadState.ready||!threadView.visible'));
 assert.ok(page.includes('threadView.recovering)setSelected(null)'));
 assert.ok(page.includes('m.conversation_id===selected&&(!historyCutoff||dateMs(m.created_at)>historyCutoff)'));
 assert.ok(page.includes('dateMs(loadedReply.created_at)>historyCutoff'));
 assert.ok(page.includes('epoch===loadEpoch'));
 assert.ok(page.includes('window.setInterval(revalidate,15000)'));
 assert.ok(page.includes('p_kind:"direct",p_thread:selected,p_action:"mark_read"'));
 assert.ok(page.includes('createSignedUrls(paths,INBOX_STATE_ENABLED?120:3600)'));
});

test('embedded Messenger applies the same caller-scoped recovery boundary and clears account caches',()=>{
 const page=readFileSync(new URL('../app/components/HomeMessagesChooser.tsx',import.meta.url),'utf8');
 assert.ok(page.includes('key={uid??"guest"}'));
 assert.ok(page.includes('db.auth.onAuthStateChange'));
 assert.ok(page.includes('useMessengerInboxState(uid??undefined)'));
 assert.ok(page.includes('inbox.ready&&threadView(id).visible'));
 assert.ok(page.includes('threadAllowed(t.conversation_id)'));
 assert.ok(page.includes('m.conversation_id===selected&&(!historyCutoff||dateMs(m.created_at)>historyCutoff)'));
 assert.ok(page.includes('if(authError||user?.id!==uid||!valid())return'));
 assert.ok(page.includes('setMessages([]);setPhotoUrls({})'));
 assert.ok(page.includes('p_kind:"direct",p_thread:id,p_action:"mark_read"'));
 assert.ok(page.includes('createSignedUrl(p,INBOX_STATE_ENABLED?120:3600)'));
 assert.ok(page.includes('disabled={!selectedAllowed||!draft.trim()||busy}'));
});

test('direct viewer cache is remounted on account changes and every alternate thread list uses recovery state',()=>{
 const page=readFileSync(new URL('../app/messages/page.tsx',import.meta.url),'utf8');
 assert.ok(page.includes('client.auth.onAuthStateChange'));
 assert.ok(page.includes('key={uid??"guest"} uid={uid}'));
 assert.ok(page.includes('subscription.unsubscribe()'));
 assert.ok(page.includes('useMessengerInboxState(uid??undefined)'));
 assert.ok(page.includes('threadState.ready&&inboxVisibility(threadState.rows[inboxKey("direct",id)],threadActivity[id],threadState.now).visible'));
 assert.ok(page.includes('className="omMobileThreadStrip" aria-label="Switch conversations">{ordinaryThreadIds.map'));
 assert.ok(page.includes('ordinaryThreadIds.slice(0,7).map'));
 assert.ok(page.includes(':ordinaryThreadIds.filter(cid=>'));
 assert.ok(page.includes('p.user_id!==uid&&own.has(p.conversation_id)'));
});

import {directSendFailure,preserveDirectSendUncertainty} from '../app/lib/messenger-send-attempt.ts';
test('direct send rejection is generic and only definitive SQL permission denial falls away',()=>{
 for(const message of ['Member interaction unavailable','new row violates row-level security policy','Permission denied'])assert.equal(directSendFailure({code:'42501',message}),'rejected');
 for(const error of [null,undefined,new Error('network'),{code:'PGRST301'},{code:'23505'},{code:'',message:'blocked'},'42501'])assert.equal(directSendFailure(error),'unconfirmed');
});
test('attempted direct send is local, scope checked, and never retried or shown as a delivery receipt',()=>{
 const page=readFileSync(new URL('../app/messages/page.tsx',import.meta.url),'utf8');
 const send=page.slice(page.indexOf(' async function send(e:React.FormEvent)'),page.indexOf(' useEffect(()=>{if(!selected||!uid||!peerId',page.indexOf(' async function send(e:React.FormEvent)')));
 assert.ok(send.indexOf('beginDirectAttempt(thread,body)')<send.indexOf('client.from("dm_messages").insert'));
 assert.equal((send.match(/\.insert\(/g)||[]).length,1);
 assert.match(send,/if\(!currentDirectAttempt\(id,thread\)\)return/);
 assert.match(send,/if\(error\)\{[\s\S]*?failDirectAttempt\(id,thread,body,phase\)[\s\S]*?return;[\s\S]*?committed=true/);
 assert.match(send,/if\(phase==="rejected"\)\{setDraft\(v=>v===original\?"":v\)/);
 assert.match(send,/catch\{if\(!committed\)failDirectAttempt\(id,thread,body,"unconfirmed"\)\}/);
 assert.match(page,/localSend\?\.thread===selected\?localSend:null/);
 assert.match(page,/sendEpoch\.current\+\+;clearTimer\(\);setLocalSend\(null\)/);
 assert.match(page,/visibleLocalSend\.phase==="rejected"\?"Message rejected\."/);
 assert.match(page,/role="status" aria-live="polite" aria-atomic="true"/);
 const css=readFileSync(new URL('../app/messages/messenger-send-attempt.css',import.meta.url),'utf8');
 assert.match(css,/omLocalSendFallAway/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});

test("interrupted direct send keeps a body-free uncertainty warning only for the original thread",()=>{
 const first={id:1,thread:"A",body:"private attempted text",phase:"pending"};
 const a=preserveDirectSendUncertainty({},first);
 assert.deepEqual(a,{A:{id:1,thread:"A",body:"",phase:"unconfirmed"}});
 assert.equal(a.B,undefined);
 const b=preserveDirectSendUncertainty(a,{id:2,thread:"B"});
 assert.equal(b.A,a.A);assert.equal(b.B.thread,"B");assert.equal(b.B.body,"");
 assert.equal(preserveDirectSendUncertainty(b,null),b);
 assert.equal(a.B,undefined);
 const page=readFileSync(new URL("../app/messages/page.tsx",import.meta.url),"utf8");
 assert.match(page,/pendingSend\.current=\{id,thread\}/);
 assert.match(page,/const pending=pendingSend\.current;pendingSend\.current=null;/);
 assert.match(page,/if\(pending\)setUncertainByThread\(v=>preserveDirectSendUncertainty\(v,pending\)\)/);
 assert.match(page,/selected\?uncertainByThread\[selected\]/);
 assert.match(page,/committed=true;pendingSend\.current=null/);
 assert.match(page,/if\(!currentDirectAttempt\(id,thread\)\)return;\s*pendingSend\.current=null/);
});

// Every direct message list, including the attachment-send reload, must respect soft deletion.
test("direct message reads exclude deleted rows before ordering and limiting",()=>{
 const page=readFileSync(new URL("../app/messages/page.tsx",import.meta.url),"utf8");
 const queries=page.match(/client\.from\("dm_messages"\)\.select\([^)]*\)[^;\n]*?\.limit\(\d+\)/g)||[];
 assert.equal(queries.length,5);
 for(const query of queries){
  const filter=query.indexOf('.is("deleted_at",null)');
  assert.ok(filter>=0&&filter<query.indexOf(".order("),query);
 }
});

test("bounded direct message reloads select newest rows with a stable tie-break, then render oldest first",()=>{
 const page=readFileSync(new URL("../app/messages/page.tsx",import.meta.url),"utf8");
 const queries=page.match(/client\.from\("dm_messages"\)\.select\([^)]*\)[^;\n]*?\.limit\(200\)/g)||[];
 assert.equal(queries.length,3);
 for(const query of queries)assert.ok(query.endsWith('.is("deleted_at",null).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(200)'),query);
 assert.ok(page.includes('setMessages(ordered);void markRead(ordered.at(-1)?.id??"empty")'));
 assert.ok(page.includes('if(!reloadError)setMessages((data??[]).slice().reverse());'));
 assert.ok(page.includes('setMessages(ordered);const latest=ordered.at(-1);if(latest)setNewMessageId(latest.id)'));
 const rows=Array.from({length:205},(_,i)=>({id:String(i+1).padStart(3,"0"),created_at:Math.floor(i/2)}));
 const newest=rows.slice().sort((a,b)=>b.created_at-a.created_at||b.id.localeCompare(a.id)).slice(0,200).reverse();
 assert.equal(newest.length,200);
 assert.equal(newest[0].id,"006");
 assert.equal(newest.at(-1).id,"205");
 assert.deepEqual(newest.map(m=>m.id),rows.slice(5).map(m=>m.id));
});

test("attachment upload and completion stay within original live thread and viewer",()=>{
 const page=readFileSync(new URL("../app/messages/page.tsx",import.meta.url),"utf8");
 const upload=page.slice(page.indexOf(" async function upload(file:File)"),page.indexOf(" async function toggleRecord()"));
 for(const guard of ["sendInFlight.current!==null||document.hidden","const thread=selected,owner=uid,replyId=replyTo?.id??null","const valid=()=>currentDirectAttempt(id,thread)","if(!valid())return;\n  if(upErr)","client.auth.getUser();\n  if(!valid())return;\n  if(authError||user?.id!==owner)","pendingSend.current={id,thread};inserting=true;\n  const {error:msgErr}=await client.from(\"dm_messages\").insert({conversation_id:thread,sender_id:owner","if(!valid())return;\n  pendingSend.current=null;","limit(200);\n  if(!valid())return;\n  if(!reloadError)setMessages","if(valid()&&url)setMediaUrls","finally{if(sendInFlight.current===id){sendInFlight.current=null;setBusy(false)}}"])assert.ok(upload.includes(guard),guard);
 assert.equal((upload.match(/\.insert\(/g)||[]).length,1);
});

import {homePhotoLink,homePhotoUrl,homePhotoNeedsRenewal} from '../app/lib/home-messenger-photo-link.ts';
test('Home photo links renew before conservative expiry without extending server TTL or crossing scope',()=>{
 const link=homePhotoLink('https://example.invalid/signed','A:0',1000,120);
 assert.equal(link.expiresAt,116000);
 assert.equal(homePhotoNeedsRenewal(link,'A:0',100999),false);
 assert.equal(homePhotoNeedsRenewal(link,'A:0',101000),true);
 assert.equal(homePhotoUrl(link,'A:0',115999),link.url);
 assert.equal(homePhotoUrl(link,'A:0',116000),undefined);
 assert.equal(homePhotoUrl(link,'B:0',1000),undefined);
 assert.equal(homePhotoUrl(link,'A:1',1000),undefined);
 assert.equal(homePhotoNeedsRenewal(undefined,'A:0',1000),true);
 const renewed=homePhotoLink('https://example.invalid/new','A:0',101000,120);
 assert.equal(homePhotoNeedsRenewal(renewed,'A:0',116000),false);
 assert.equal(homePhotoUrl(renewed,'A:0',116000),renewed.url);
});
test('Home photo renewal is scoped, bounded and rechecks expiry before opening a link',()=>{
 const page=readFileSync(new URL('../app/components/HomeMessagesChooser.tsx',import.meta.url),'utf8');
 for(const guard of ['const photoPathsKey=JSON.stringify','if(!valid()||document.hidden||inFlight)return','user?.id!==uid||!valid()','if(!valid())return;','homePhotoNeedsRenewal(cache[path],photoScope,now)','window.setInterval(()=>void refresh(),5000)','alive=false;window.clearInterval(timer)','homePhotoUrl(photoUrls[m.attachment_path??""],photoScope,Date.now())','e.preventDefault();setPhotoUrls(v=>({...v}))'])assert.ok(page.includes(guard),guard);
 assert.ok(page.includes('createSignedUrl(p,INBOX_STATE_ENABLED?120:3600)'));
});
