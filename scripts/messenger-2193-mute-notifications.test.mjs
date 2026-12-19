import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../supabase/migrations/20261218043300_messenger_mute_notifications.sql',import.meta.url),'utf8');
test('only message notifications with explicit kind and matching message IDs are guarded',()=>{
 assert.match(sql,/new\.type in \('message','dm_message','dm_reply'\) and new\.entity_type='dm_message'/);
 assert.match(sql,/new\.type in \('message','dm_group_message','dm_group_reply'\) and new\.entity_type='dm_group_message'/);
 assert.match(sql,/s\.thread_kind='direct' and s\.thread_id=m\.conversation_id/);
 assert.match(sql,/s\.thread_kind='group' and s\.thread_id=m\.group_id/);
 assert.equal((sql.match(/m\.id=new\.entity_id and s\.user_id=new\.recipient_id and s\.muted/g)||[]).length,2);
});
test('before-insert guard prevents notifications but leaves messages and unrelated alerts alone',()=>{
 assert.match(sql,/before insert on public\.notifications for each row/);
 assert.equal((sql.match(/then return null; end if;/g)||[]).length,2);
 assert.match(sql,/return new;/);
 assert.match(sql,/security definer set search_path=''/);
 assert.match(sql,/revoke all on function public\.messenger_skip_muted_notification\(\) from public,anon,authenticated/);
 assert.doesNotMatch(sql,/\b(?:insert into|update|delete from)\s+public\.dm_(?:group_)?messages\b/i);
});

test('queued direct email is rechecked as the persisted recipient and fails closed',()=>{
 const route=readFileSync(new URL('../app/api/notifications/email-webhook/route.ts',import.meta.url),'utf8');
 assert.match(sql,/grant execute on function public\.messenger_can_email_direct_message\(uuid,uuid\) to service_role/);
 assert.match(sql,/revoke all on function public\.messenger_can_email_direct_message\(uuid,uuid\) from public,anon,authenticated/);
 assert.match(route,/p_recipient:notification\.recipient_id,p_message:notification\.entity_id/);
 assert.match(route,/if\(allowed!==true\)return NextResponse\.json\(\{ignored:true\}\)/);
 assert.ok(route.indexOf('admin.rpc("messenger_can_email_direct_message"')<route.indexOf('fetch("https://api.resend.com/emails"'));
 assert.match(route,/if\(guardError\)return NextResponse\.json\(\{error:"Message notification check unavailable"\},\{status:503\}\)/);
});
