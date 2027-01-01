import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {incomingMessageScopes,incomingMessageFilter,projectIncomingMessages,projectIncomingNotifications,eligibleIncomingNotifications,notificationDestination,decodeIncomingView,incomingAvatar} from "../app/lib/recents-incoming.mjs";
const owner="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",peer="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",blocked="cccccccc-cccc-cccc-cccc-cccccccccccc",cid="dddddddd-dddd-dddd-dddd-dddddddddddd",foreign="eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",id="ffffffff-ffff-ffff-ffff-ffffffffffff",at="2026-12-22T18:00:00.000Z",origin="https://example.supabase.co";
const memberships=[{conversation_id:cid,user_id:owner,last_read_at:"2026-12-22T17:00:00Z"},{conversation_id:foreign,user_id:foreign,last_read_at:null}],peers=[{conversation_id:cid,user_id:peer},{conversation_id:cid,user_id:blocked},{conversation_id:foreign,user_id:peer}],profiles=[{id:peer,display_name:"Sender",avatar_url:"/assets/avatars/Default.png"}];
const scopes=incomingMessageScopes(owner,memberships,[cid,foreign],peers,profiles);
const message={id,conversation_id:cid,sender_id:peer,body:"Real message",attachment_type:null,created_at:at,deleted_at:null};
test("scope excludes foreign, blocked/missing and own sender; safe exact unread filter",()=>{
 assert.deepEqual(scopes,[{id:cid,last:"2026-12-22T17:00:00.000000Z",senders:[peer]}]);
 assert.match(incomingMessageFilter(scopes,true),/created_at\.gt\.2026-12-22T17:00:00\.000000Z/);
 assert.doesNotMatch(incomingMessageFilter(scopes),new RegExp(blocked));
 assert.equal(incomingMessageFilter([{id:"x),or(",last:null,senders:[peer]}]),"");
});
test("messages retain only authorized active rows and truthful unread state",()=>{
 const rows=projectIncomingMessages([message,{...message,id:owner,conversation_id:foreign},{...message,id:peer,sender_id:blocked},{...message,id:cid,deleted_at:at},message],scopes,profiles,origin);
 assert.equal(rows.length,1);assert.equal(rows[0].unread,true);assert.equal(rows[0].href,"/messages?conversation="+cid+"&message="+id);
 assert.equal(projectIncomingMessages([{...message,created_at:"2026-12-22T16:00:00Z"}],scopes,profiles,origin)[0].unread,false);
});
test("notifications filter owner and hidden actors; safe reference link",()=>{
 const n={id,recipient_id:owner,actor_id:peer,type:"post_like",title:"New like",body:"Your post",entity_type:"post",entity_id:cid,read_at:null,created_at:at};
 const rows=projectIncomingNotifications([n,{...n,id:peer,recipient_id:foreign},{...n,id:cid,actor_id:blocked}],profiles,owner,origin);
 assert.equal(rows.length,1);assert.equal(rows[0].href,"/posts/story/"+cid);assert.equal(rows[0].unread,true);
 assert.equal(notificationDestination({...n,entity_id:"https://evil.test"}),"/notifications");
 assert.equal(incomingAvatar("https://tracker.test/avatar",origin),null);
 assert.equal(incomingAvatar(origin+"/storage/v1/object/public/avatars/abc.png",origin),origin+"/storage/v1/object/public/avatars/abc.png");
 assert.equal(incomingAvatar(origin+"/storage/v1/object/public/avatars/%2e%2e/abc.png",origin),null);
 assert.equal(incomingAvatar(origin+"/storage/v1/object/sign/private/abc.png?token=secret",origin),null);
});
test("client rejects a different owner, preserves unknown count and excludes empty groups",()=>{
 const rows=projectIncomingMessages([message],scopes,profiles,origin);
 const value={owner,groups:[{kind:"messages",rows,unread:null},{kind:"notifications",rows:[],unread:0}]};
 assert.equal(decodeIncomingView(value,foreign,origin),null);
 assert.equal(decodeIncomingView(value,owner,origin).length,1);
 assert.equal(decodeIncomingView(value,owner,origin)[0].unread,null);
 assert.equal(decodeIncomingView({owner,groups:[{kind:"messages",rows:[{...rows[0],href:"https://evil.test"}],unread:0}]},owner,origin).length,0);
});
test("mounted read-only owner-scoped API and private lifecycle",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const route=read("app/api/recents/incoming/route.ts"),ui=read("app/search/AccountIncomingRecents.tsx"),drawer=read("app/search/HomeAccountDrawer.tsx");
 assert.match(route,/user\.is_anonymous\|\|user\.id!==owner/);
 assert.match(route,/\.eq\("recipient_id",owner\)/);
 assert.match(route,/\.eq\("user_id",owner\)/);
 assert.match(route,/count:"exact",head:true/);
 assert.doesNotMatch(route,/\.(?:update|insert|upsert|delete)\(/);
 assert.match(route,/private, no-store/);
 assert.match(ui,/request\?\.abort\(\)/);
 assert.match(ui,/document\.hidden/);
 assert.match(ui,/15000/);
 assert.doesNotMatch(ui,/localStorage|sessionStorage/);
 assert.match(drawer,/\{privateScope&&<AccountIncomingRecents key=\{privateScope\}/);
});

test("DM notifications require live references, visible sender and accepted owner membership",()=>{
 const n={id,recipient_id:owner,actor_id:null,type:"dm_message",title:"New private message",body:"Stale private copy",entity_type:"dm_message",entity_id:id,read_at:null,created_at:at};
 const evidence={messages:[message],accepted:[cid],memberships:[{conversation_id:cid,user_id:owner}],senders:[{conversation_id:cid,user_id:peer}]};
 const eligible=(rows,visible=profiles,e=evidence)=>eligibleIncomingNotifications(rows,visible,owner,e);
 assert.equal(eligible([n]).length,1);
 const row=projectIncomingNotifications([n],profiles,owner,origin,evidence)[0];
 assert.equal(row.body,"Real message");assert.equal(row.avatar,profiles[0].avatar_url);
 assert.equal(row.href,"/messages?message="+id);
 assert.equal(eligible([n],[]).length,0);
 assert.equal(eligible([n],profiles,{...evidence,messages:[]}).length,0);
 assert.equal(eligible([n],profiles,{...evidence,messages:[{...message,deleted_at:at}]}).length,0);
 assert.equal(eligible([n],profiles,{...evidence,memberships:[]}).length,0);
 assert.equal(eligible([n],profiles,{...evidence,senders:[]}).length,0);
 assert.equal(eligible([n],profiles,{...evidence,accepted:[]}).length,0);
 assert.equal(eligible([{...n,actor_id:blocked}]).length,0);
 assert.equal(eligible([{...n,recipient_id:foreign}]).length,0);
 assert.equal(eligible([{...n,type:"dm_reply",entity_type:null}]).length,1);
 assert.equal(eligible([n,n]).length,1);
 assert.equal(projectIncomingNotifications([n],profiles,owner,origin).length,0);
 const newMessage={...message,id:peer,created_at:"2026-12-22T19:00:00Z"};
 const newNotice={...n,id:cid,entity_id:peer,created_at:newMessage.created_at};
 assert.equal(eligible([n,newNotice],profiles,{...evidence,messages:[{...message,deleted_at:at},newMessage]}).length,1);
});
test("notification preview and bounded exact unread count share validated eligibility",()=>{
 const route=readFileSync(new URL("../app/api/recents/incoming/route.ts",import.meta.url),"utf8");
 assert.match(route,/eligibleIncomingNotifications\(unreadRows,visible,owner,evidence\)/);
 assert.match(route,/projectIncomingNotifications\(raw,visible,owner,origin,evidence\)/);
 assert.match(route,/unread\.count===unreadRows\.length/);
 assert.match(route,/\.from\("dm_blocks"\)\.select\("blocked_id"\)\.eq\("blocker_id",owner\)/);
});

test("follow and friend previews open the actual member directory and preserve strict client link validation",()=>{
 const n={id,recipient_id:owner,actor_id:peer,type:"follow",title:"New follower",body:"Followed you",entity_type:"profile",entity_id:peer,read_at:null,created_at:at};
 const expected="/profile?section=muslimeen&member="+peer;
 assert.equal(notificationDestination(n),expected);
 assert.equal(notificationDestination({...n,type:"friend_request"}),expected);
 assert.equal(notificationDestination({...n,actor_id:"bad&next=/admin"}),"/notifications");
 const rows=projectIncomingNotifications([n],profiles,owner,origin);
 assert.equal(decodeIncomingView({owner,groups:[{kind:"notifications",rows,unread:1}]},owner,origin)[0].rows[0].href,expected);
 for(const href of ["/profile?member="+peer,expected+"&next=/admin",expected.replace("muslimeen","profile")]){
  assert.equal(decodeIncomingView({owner,groups:[{kind:"notifications",rows:[{...rows[0],href}],unread:0}]},owner,origin).length,0);
 }
});


test("unread preview and SQL filter preserve PostgreSQL microsecond precision",()=>{
 const last="2026-12-22T12:00:00.000123-05:00";
 const precise=incomingMessageScopes(owner,[{conversation_id:cid,user_id:owner,last_read_at:last}],[cid],peers,profiles);
 assert.equal(precise[0].last,"2026-12-22T17:00:00.000123Z");
 assert.match(incomingMessageFilter(precise,true),/created_at\.gt\.2026-12-22T17:00:00\.000123Z/);
 for(const [created_at,unread] of [["2026-12-22T17:00:00.000122Z",false],["2026-12-22T17:00:00.000123Z",false],["2026-12-22T17:00:00.000124Z",true],["2026-12-22T12:00:00.000124-05:00",true],["2026-12-22T17:00:00.001Z",true]]){
  assert.equal(projectIncomingMessages([{...message,created_at}],precise,profiles,origin)[0].unread,unread);
 }
 assert.equal(incomingMessageScopes(owner,[{conversation_id:cid,user_id:owner,last_read_at:"2026-12-22T17:00:00Z),or("}],[cid],peers,profiles).length,0);
});


test("legacy system DM copies require a verified live message reference for preview and badge",()=>{
 const n={id,recipient_id:owner,actor_id:peer,type:"system",title:"Legacy notice",body:"Unverified copy",entity_type:"dm",entity_id:null,read_at:null,created_at:at};
 const evidence={messages:[message],accepted:[cid],memberships:[{conversation_id:cid,user_id:owner}],senders:[{conversation_id:cid,user_id:peer}]};
 const eligible=(rows,e=evidence)=>eligibleIncomingNotifications(rows,profiles,owner,e);
 assert.equal(eligible([n]).length,0);
 assert.equal(projectIncomingNotifications([n],profiles,owner,origin,evidence).length,0);
 const referenced={...n,entity_id:id};
 assert.equal(eligible([referenced]).length,1);
 assert.equal(projectIncomingNotifications([referenced],profiles,owner,origin,evidence)[0].body,"Real message");
 assert.equal(eligible([referenced],{...evidence,messages:[{...message,deleted_at:at}]}).length,0);
 assert.equal(eligible([referenced],{...evidence,memberships:[]}).length,0);
 assert.equal(eligible([{...n,entity_type:"xp_level"}]).length,1);
});


// Exercise the exact effect logic with controlled Auth and response delivery.
async function probeIncomingAuthRecheck(source,mode){
 const start=source.indexOf("  const db=createClient();let disposed="),end=source.indexOf("\n },[ownerId]);",start);
 if(start<0||end<0)throw Error("effect source missing");
 const body=source.slice(start,end).replace("request:AbortController|null=null","request=null").replace("authTimer:number|undefined","authTimer");
 const users=[],responses=[],timers=[],handlers={},groups=[],live={current:0},deadlines=new Map();
 let nextDeadline=100;
 let authListener,interval;
 const pending=queue=>new Promise(resolve=>queue.push(resolve));
 const db={auth:{getUser:()=>pending(users),onAuthStateChange:cb=>{authListener=cb;return {data:{subscription:{unsubscribe(){}}}}}}};
 const win={addEventListener:(n,fn)=>{handlers[n]=fn},removeEventListener(){},setInterval:fn=>{interval=fn;return 1},clearInterval(){},setTimeout:(fn,ms)=>{if(ms===10000){const id=++nextDeadline;deadlines.set(id,fn);return id}timers.push(fn);return timers.length},clearTimeout(id){deadlines.delete(id)}};
 const doc={hidden:false,addEventListener(){},removeEventListener(){}};
 const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};
 const owned={data:{user:{id:"owner",is_anonymous:false}},error:null};
 const other={data:{user:{id:"other",is_anonymous:false}},error:null};
 const payload={owner:"owner",groups:[{kind:"messages",rows:[{title:"synthetic private row"}]}]};
 class FakeAbort {signal={aborted:false};abort(){this.signal.aborted=true}}
 const mount=new Function("createClient","window","document","fetch","decodeIncomingView","ownerId","live","setGroups","setUnavailable","process","AbortController",body);
 const cleanup=mount(()=>db,win,doc,()=>pending(responses),value=>value.groups,"owner",live,value=>groups.push(value),()=>{},{env:{}},FakeAbort);
 const delivered=()=>groups.filter(g=>g.length).length;
 try{
  users.shift()(owned);await flush();
  if(responses.length!==1)throw Error("initial request missing");
  if(mode==="focus-held"){
   handlers.focus();await flush();
   const beforeLate=delivered();
   responses.shift()({ok:true,json:async()=>payload});await flush();
   const late=delivered()-beforeLate;
   users.shift()(other);await flush();
   return {late,cleared:groups.at(-1)?.length===0};
  }
  responses.shift()({ok:true,json:async()=>payload});await flush();
  if(delivered()!==1)throw Error("initial private projection missing");
  if(["verify-503","verify-429","verify-401","verify-no-user"].includes(mode)){
   handlers.focus();await flush();
   users.shift()(mode==="verify-no-user"?{data:{user:null},error:null}:{data:{user:null},error:{status:Number(mode.slice(7))}});await flush();
   const cleared=groups.at(-1)?.length===0;
   interval();interval();await flush();
   const retryAuth=users.length,preAuthFetches=responses.length;
   while(users.length)users.shift()(owned);
   await flush();
   const retryFetch=responses.length;
   while(responses.length)responses.shift()({ok:true,json:async()=>payload});
   await flush();
   const restored=groups.at(-1)?.length===1;
   if(mode==="verify-401"||mode==="verify-no-user"){
    handlers.focus();interval();await flush();
    const staleAuth=users.length;
    while(users.length)users.shift()(owned);await flush();
    const staleFetch=responses.length;
    while(responses.length)responses.shift()({ok:true,json:async()=>payload});await flush();
    authListener("SIGNED_IN",{user:{id:"owner",is_anonymous:false}});
    while(timers.length)timers.shift()();await flush();
    const recoveryAuth=users.length;
    while(users.length)users.shift()(owned);await flush();
    const recoveryFetch=responses.length;
    while(responses.length)responses.shift()({ok:true,json:async()=>payload});await flush();
    return {cleared,retryAuth,preAuthFetches,retryFetch,restored,staleAuth,staleFetch,recoveryAuth,recoveryFetch,recovered:groups.at(-1)?.length===1};
   }
   return {cleared,retryAuth,preAuthFetches,retryFetch,restored};
  }
  if(mode==="pagehide"){
   // Keep document.hidden false deliberately: pagehide alone must revoke access.
   authListener("TOKEN_REFRESHED",{user:{id:"owner",is_anonymous:false}});
   handlers.pagehide();
   handlers.focus();
   authListener("TOKEN_REFRESHED",{user:{id:"owner",is_anonymous:false}});
   while(timers.length)timers.shift()();
   await flush();
   const suspendedAuthRequests=users.length;
   // Resolve any incorrectly started auth reads so a late fetch cannot hide the failure.
   while(users.length)users.shift()(owned);
   await flush();
   const suspendedFetches=responses.length;
   while(responses.length)responses.shift()({ok:true,json:async()=>payload});
   await flush();
   const privateWhileSuspended=groups.at(-1)?.length!==0;
   handlers.pageshow();await flush();
   const resumedAuthRequests=users.length;
   while(users.length)users.shift()(owned);
   await flush();
   const resumedFetches=responses.length;
   while(responses.length)responses.shift()({ok:true,json:async()=>payload});
   await flush();
   return {suspendedAuthRequests,suspendedFetches,privateWhileSuspended,resumedAuthRequests,resumedFetches,restored:groups.at(-1)?.length===1};
  }
  if(["http-401","http-403","foreign-user","anonymous-user"].includes(mode)){
   if(mode.startsWith("http-")){
    interval();await flush();
    responses.shift()({ok:false,status:Number(mode.slice(5))});await flush();
   }else{
    handlers.focus();await flush();
    users.shift()(mode==="foreign-user"?other:{data:{user:{id:"owner",is_anonymous:true}},error:null});await flush();
   }
   interval();handlers.focus();await flush();
   const staleAuth=users.length;
   while(users.length)users.shift()(owned);
   await flush();
   const staleFetch=responses.length;
   while(responses.length)responses.shift()({ok:true,json:async()=>payload});
   await flush();
   const privateAfterTransition=groups.at(-1)?.length!==0;
   authListener("SIGNED_IN",{user:{id:"owner",is_anonymous:false}});
   while(timers.length)timers.shift()();
   await flush();
   const recoveryAuth=users.length;
   while(users.length)users.shift()(owned);
   await flush();
   const recoveryFetch=responses.length;
   while(responses.length)responses.shift()({ok:true,json:async()=>payload});
   await flush();
   return {staleAuth,staleFetch,privateAfterTransition,recoveryAuth,recoveryFetch,recovered:groups.at(-1)?.length===1};
  }
  if(mode==="http-hang"||mode==="http-hang-denied"){
   interval();await flush();
   const old=responses.shift();
   const expiry=[...deadlines.entries()][0];
   if(!expiry)return {deadline:false,cleared:groups.at(-1)?.length===0};
   deadlines.delete(expiry[0]);expiry[1]();await flush();
   const cleared=groups.at(-1)?.length===0;
   interval();await flush();const retry=responses.length;
   responses.shift()?.({ok:true,json:async()=>payload});await flush();
   const beforeLate=delivered();
   old(mode==="http-hang-denied"?{ok:false,status:401}:{ok:true,json:async()=>payload});
   await flush();
   const late=delivered()-beforeLate;
   const restored=groups.at(-1)?.length===1;
   interval();await flush();const nextPoll=responses.length;
   responses.shift()?.({ok:true,json:async()=>payload});await flush();
   return {deadline:true,cleared,retry,late,restored,nextPoll};
  }
  if(mode==="http-503"){
   interval();await flush();responses.shift()({ok:false,status:503});await flush();
   const cleared=groups.at(-1)?.length===0;
   interval();await flush();const retry=responses.length;
   responses.shift()({ok:true,json:async()=>payload});await flush();
   return {cleared,retry,restored:groups.at(-1)?.length===1};
  }
  if(mode==="signout-queued"||mode==="switch-suspended"){
   authListener("TOKEN_REFRESHED",{user:{id:"owner",is_anonymous:false}});
   if(mode==="switch-suspended")handlers.pagehide();
   authListener(mode==="signout-queued"?"SIGNED_OUT":"SIGNED_IN",mode==="signout-queued"?null:{user:{id:"other",is_anonymous:false}});
   if(mode==="switch-suspended")handlers.pageshow();
   handlers.focus();
   while(timers.length)timers.shift()();
   await flush();
   const staleAuth=users.length;
   while(users.length)users.shift()(owned);
   await flush();
   const staleFetch=responses.length;
   while(responses.length)responses.shift()({ok:true,json:async()=>payload});
   await flush();
   const privateAfterTransition=groups.at(-1)?.length!==0;
   authListener("SIGNED_IN",{user:{id:"owner",is_anonymous:false}});
   while(timers.length)timers.shift()();
   await flush();
   const recoveryAuth=users.length;
   while(users.length)users.shift()(owned);
   await flush();
   const recoveryFetch=responses.length;
   while(responses.length)responses.shift()({ok:true,json:async()=>payload});
   await flush();
   return {staleAuth,staleFetch,privateAfterTransition,recoveryAuth,recoveryFetch,recovered:groups.at(-1)?.length===1};
  }
  authListener("TOKEN_REFRESHED",{user:{id:"owner",is_anonymous:false}});
  const clearedImmediately=groups.at(-1)?.length===0;
  timers.shift()();await flush();
  users.shift()(owned);await flush();
  const refreshed=responses.length===1;
  responses.shift()?.({ok:true,json:async()=>payload});await flush();
  return {clearedImmediately,refreshed,restored:groups.at(-1)?.length===1};
 }finally{cleanup()}
}

test("incoming authorization recheck retires late responses and clears old private rows",async()=>{
 const source=readFileSync(new URL("../app/search/AccountIncomingRecents.tsx",import.meta.url),"utf8");
 assert.deepEqual(await probeIncomingAuthRecheck(source,"focus-held"),{late:0,cleared:true});
 assert.deepEqual(await probeIncomingAuthRecheck(source,"auth"),{clearedImmediately:true,refreshed:true,restored:true});
 assert.deepEqual(await probeIncomingAuthRecheck(source,"pagehide"),{suspendedAuthRequests:0,suspendedFetches:0,privateWhileSuspended:false,resumedAuthRequests:1,resumedFetches:1,restored:true});
});

test("incoming activity stays closed after sign-out and account switch during suspension",async()=>{
 const source=readFileSync(new URL("../app/search/AccountIncomingRecents.tsx",import.meta.url),"utf8");
 const expected={staleAuth:0,staleFetch:0,privateAfterTransition:false,recoveryAuth:1,recoveryFetch:1,recovered:true};
 assert.deepEqual(await probeIncomingAuthRecheck(source,"signout-queued"),expected);
 assert.deepEqual(await probeIncomingAuthRecheck(source,"switch-suspended"),expected);
});

test("definitive server or Auth denial revokes the incoming lease until matching sign-in; transient errors recover",async()=>{
 const source=readFileSync(new URL("../app/search/AccountIncomingRecents.tsx",import.meta.url),"utf8");
 const expected={staleAuth:0,staleFetch:0,privateAfterTransition:false,recoveryAuth:1,recoveryFetch:1,recovered:true};
 for(const mode of ["http-401","http-403","foreign-user","anonymous-user"]){
  assert.deepEqual(await probeIncomingAuthRecheck(source,mode),expected);
 }
 assert.deepEqual(await probeIncomingAuthRecheck(source,"http-503"),{cleared:true,retry:1,restored:true});
});

async function probeIncomingRouteAuthorization(source,authResult){
 const start=source.indexOf("export async function GET(request:Request)");
 if(start<0)throw Error("GET source missing");
 const body=source.slice(start).replace("export async function GET(request:Request)","async function GET(request)");
 let reads=0;
 const db={auth:{getUser:async()=>authResult}};
 const noRead=async()=>{reads++;return null};
 const GET=new Function("validIncomingId","createClient","reply","notifications","messages",body+"\nreturn GET;")(valid=>valid===owner,async()=>db,(value,status=200)=>({value,status}),noRead,noRead);
 const result=await GET({headers:{get:()=>owner}});
 return {status:result.status,reads};
}

test("temporary Auth service failures permit verified retry without reading any private data",async()=>{
 const source=readFileSync(new URL("../app/api/recents/incoming/route.ts",import.meta.url),"utf8");
 for(const error of [{name:"AuthRetryableFetchError",status:0},{status:408},{status:429},{status:502},{status:503}]){
  assert.deepEqual(await probeIncomingRouteAuthorization(source,{data:{user:null},error}),{status:503,reads:0});
 }
 for(const auth of [{data:{user:null},error:{status:401}},{data:{user:null},error:{status:403}},{data:{user:null},error:null},{data:{user:{id:foreign}},error:null},{data:{user:{id:owner,is_anonymous:true}},error:null}]){
  assert.deepEqual(await probeIncomingRouteAuthorization(source,auth),{status:401,reads:0});
 }
});


test("temporary client Auth rechecks recover on polling but absent or denied sessions stay closed",async()=>{
 const source=readFileSync(new URL("../app/search/AccountIncomingRecents.tsx",import.meta.url),"utf8");
 for(const mode of ["verify-503","verify-429"])assert.deepEqual(await probeIncomingAuthRecheck(source,mode),{cleared:true,retryAuth:1,preAuthFetches:0,retryFetch:1,restored:true});
 for(const mode of ["verify-401","verify-no-user"])assert.deepEqual(await probeIncomingAuthRecheck(source,mode),{cleared:true,retryAuth:0,preAuthFetches:0,retryFetch:0,restored:false,staleAuth:0,staleFetch:0,recoveryAuth:1,recoveryFetch:1,recovered:true});
});


// Controlled query fixture: even if profile visibility is temporarily stale,
// both the message preview and the exact badge must exclude outgoing blocks.
async function probeMessageBlockProjection(source,blockMode){
 const start=source.indexOf("async function messages(db:DB,owner:string):Promise<Group|null>"),end=source.indexOf("export async function GET",start);
 if(start<0||end<0)throw Error("messages source missing");
 const body=source.slice(start,end).replace("async function messages(db:DB,owner:string):Promise<Group|null>","async function messages(db,owner)");
 const queries=[];
 const fakeRows=[message,{...message,id:blocked,sender_id:blocked,body:"Synthetic blocked message"}];
 const db={from(table){
  const q={table};queries.push(q);
  const chain={
   select(fields,opts){q.fields=fields;q.opts=opts;return chain},
   eq(field,value){q[field]=value;return chain},
   neq(){return chain},in(field,value){q[field]=value;return chain},
   order(){return chain},limit(){return chain},is(){return chain},
   or(filter){q.filter=filter;return chain},
   then(resolve){
    let result;
    if(table==="dm_participants")result=q.user_id===owner?{data:[memberships[0]],count:1,error:null}:{data:peers.slice(0,2),count:2,error:null};
    else if(table==="dm_conversations")result={data:[{id:cid}],error:null};
    else if(table==="profiles"){
     const afterMessages=queries.some(q=>q.table==="dm_messages");
     result=afterMessages&&blockMode==="final-error"?{data:null,error:{message:"Unavailable"}}:{data:[...profiles,...(afterMessages&&blockMode==="reverse-late"?[]:[{id:blocked,display_name:"Synthetic blocked sender"}])].filter(row=>q.id.includes(row.id)),error:null};
    }
    else if(table==="dm_blocks")result=blockMode==="error"?{data:null,error:{message:"Unavailable"}}:{data:(blockMode==="blocked"||(blockMode==="outgoing-late"&&queries.some(q=>q.table==="dm_messages")))?[{blocked_id:blocked}]:[],error:null};
    else if(table==="dm_messages"){
     const rows=fakeRows.filter(row=>q.filter.includes(row.sender_id));
     result={data:q.opts?.head?null:rows,count:rows.length,error:null};
    }else throw Error("Unexpected table");
    return Promise.resolve(resolve(result));
   }
  };return chain;
 }};
 const run=new Function("list","validIncomingId","profileFields","incomingMessageScopes","incomingMessageFilter","projectIncomingMessages","origin",body+"\nreturn messages;")(v=>Array.isArray(v)?v:[],v=>typeof v==="string"&&/^[0-9a-f-]{36}$/.test(v),"id,display_name,avatar_url",incomingMessageScopes,incomingMessageFilter,projectIncomingMessages,origin);
 const result=await run(db,owner),blockQuery=queries.find(q=>q.table==="dm_blocks");
 return {result,blockQuery,reads:queries.filter(q=>q.table==="dm_messages").length};
}
test("outgoing blocks independently suppress both message preview and exact count; lookup failure fails closed",async()=>{
 const source=readFileSync(new URL("../app/api/recents/incoming/route.ts",import.meta.url),"utf8");
 const denied=await probeMessageBlockProjection(source,"blocked");
 assert.equal(denied.result.unread,1);
 assert.deepEqual(denied.result.rows.map(row=>row.id),[id]);
 assert.equal(denied.blockQuery.blocker_id,owner);
 assert.deepEqual(denied.blockQuery.blocked_id,[peer,blocked]);
 const allowed=await probeMessageBlockProjection(source,"allowed");
 assert.equal(allowed.result.unread,2);
 assert.equal(allowed.result.rows.length,2);
 const failed=await probeMessageBlockProjection(source,"error");
 assert.equal(failed.result,null);
 assert.equal(failed.reads,0);
});


test("late block during message reads suppresses both private preview and badge; final lookup failure fails closed",async()=>{
 const source=readFileSync(new URL("../app/api/recents/incoming/route.ts",import.meta.url),"utf8");
 for(const mode of ["reverse-late","outgoing-late","final-error"]){
  const probe=await probeMessageBlockProjection(source,mode);
  assert.equal(probe.reads,2);
  assert.equal(probe.result,null);
 }
});


// Exercise the actual notification route with a referenced DM unsent after
// the initial read. No hosted data or paid provider is used by this fixture.
async function probeNotificationUnsend(source,mode){
 const start=source.indexOf("async function notifications(db:DB,owner:string):Promise<Group|null>"),end=source.indexOf("async function messages",start);
 if(start<0||end<0)throw Error("notifications source missing");
 const body=source.slice(start,end).replace("async function notifications(db:DB,owner:string):Promise<Group|null>","async function notifications(db,owner)");
 const n={id,recipient_id:owner,actor_id:null,type:"dm_message",title:"New private message",body:"Stale private copy",entity_type:"dm_message",entity_id:id,read_at:null,created_at:at};
 let messageReads=0;
 const db={from(table){
  const q={};
  const chain={
   select(fields,opts){q.opts=opts;return chain},
   eq(field,value){q[field]=value;return chain},
   in(){return chain},order(){return chain},limit(){return chain},is(){return chain},
   then(resolve){
    let result;
    if(table==="notifications")result={data:[n],count:1,error:null};
    else if(table==="dm_messages"){
     messageReads++;
     result=messageReads>1&&mode==="error"?{data:null,error:{message:"Unavailable"}}:
      {data:messageReads>1&&mode==="unsent"?[]:[messageReads>1&&mode==="identity-change"?{...message,sender_id:blocked}:message],error:null};
    }else if(table==="profiles")result=messageReads>1&&mode==="final-profile-error"?{data:null,error:{message:"Unavailable"}}:{data:messageReads>1&&mode==="reverse-late"?[]:profiles,error:null};
    else if(table==="dm_blocks")result=messageReads>1&&mode==="final-block-error"?{data:null,error:{message:"Unavailable"}}:{data:messageReads>1&&mode==="outgoing-late"?[{blocked_id:peer}]:[],error:null};
    else if(table==="dm_conversations")result={data:[{id:cid}],error:null};
    else if(table==="dm_participants")result=q.user_id===owner?{data:[memberships[0]],error:null}:{data:[peers[0]],count:1,error:null};
    else throw Error("Unexpected table");
    return Promise.resolve(resolve(result));
   }
  };return chain;
 }};
 const run=new Function("list","validIncomingId","isIncomingDmNotification","profileFields","projectIncomingNotifications","eligibleIncomingNotifications","origin",body+"\nreturn notifications;")(v=>Array.isArray(v)?v:[],v=>typeof v==="string"&&/^[0-9a-f-]{36}$/.test(v),row=>["dm","dm_message","message"].includes(row.entity_type)||["dm_message","dm_reply"].includes(row.type),"id,display_name,avatar_url",projectIncomingNotifications,eligibleIncomingNotifications,origin);
 return {result:await run(db,owner),messageReads};
}
test("late unsend or changed reference suppresses notification preview and unread; failed recheck fails closed",async()=>{
 const source=readFileSync(new URL("../app/api/recents/incoming/route.ts",import.meta.url),"utf8");
 const allowed=await probeNotificationUnsend(source,"allowed");
 assert.equal(allowed.messageReads,2);
 assert.equal(allowed.result.rows[0].body,"Real message");
 assert.equal(allowed.result.unread,1);
 for(const mode of ["unsent","identity-change"]){
  const probe=await probeNotificationUnsend(source,mode);
  assert.equal(probe.messageReads,2);
  assert.deepEqual(probe.result.rows,[]);
  assert.equal(probe.result.unread,0);
 }
 const failed=await probeNotificationUnsend(source,"error");
 assert.equal(failed.messageReads,2);
 assert.equal(failed.result,null);
});

test("late block after notification reference recheck suppresses private preview and badge",async()=>{
 const source=readFileSync(new URL("../app/api/recents/incoming/route.ts",import.meta.url),"utf8");
 for(const mode of ["reverse-late","outgoing-late"]){
  const probe=await probeNotificationUnsend(source,mode);
  assert.equal(probe.messageReads,2);
  assert.deepEqual(probe.result.rows,[]);
  assert.equal(probe.result.unread,0);
 }
 for(const mode of ["final-profile-error","final-block-error"]){
  const probe=await probeNotificationUnsend(source,mode);
  assert.equal(probe.messageReads,2);
  assert.equal(probe.result,null);
 }
});


test("stalled incoming request expires, clears private rows, retries and ignores late success or denial",async()=>{
 const source=readFileSync(new URL("../app/search/AccountIncomingRecents.tsx",import.meta.url),"utf8");
 for(const mode of ["http-hang","http-hang-denied"])assert.deepEqual(await probeIncomingAuthRecheck(source,mode),{deadline:true,cleared:true,retry:1,late:0,restored:true,nextPoll:1});
});
