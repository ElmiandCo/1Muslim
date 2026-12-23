import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {incomingMessageScopes,incomingMessageFilter,projectIncomingMessages,projectIncomingNotifications,notificationDestination,decodeIncomingView,incomingAvatar} from "../app/lib/recents-incoming.mjs";
const owner="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",peer="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",blocked="cccccccc-cccc-cccc-cccc-cccccccccccc",cid="dddddddd-dddd-dddd-dddd-dddddddddddd",foreign="eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",id="ffffffff-ffff-ffff-ffff-ffffffffffff",at="2026-12-22T18:00:00.000Z",origin="https://example.supabase.co";
const memberships=[{conversation_id:cid,user_id:owner,last_read_at:"2026-12-22T17:00:00Z"},{conversation_id:foreign,user_id:foreign,last_read_at:null}],peers=[{conversation_id:cid,user_id:peer},{conversation_id:cid,user_id:blocked},{conversation_id:foreign,user_id:peer}],profiles=[{id:peer,display_name:"Sender",avatar_url:"/assets/avatars/Default.png"}];
const scopes=incomingMessageScopes(owner,memberships,[cid,foreign],peers,profiles);
const message={id,conversation_id:cid,sender_id:peer,body:"Real message",attachment_type:null,created_at:at,deleted_at:null};
test("scope excludes foreign, blocked/missing and own sender; safe exact unread filter",()=>{
 assert.deepEqual(scopes,[{id:cid,last:"2026-12-22T17:00:00.000Z",senders:[peer]}]);
 assert.match(incomingMessageFilter(scopes,true),/created_at\.gt\.2026-12-22T17:00:00\.000Z/);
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
