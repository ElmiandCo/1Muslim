import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../supabase/migrations/20261217234500_messenger_history_cutoff.sql',import.meta.url),'utf8');
test('effective cutoff is caller-scoped and evaluated at expiry without a client clock',()=>{
 assert.match(sql,/s\.user_id=\(select auth\.uid\(\)\)/);
 assert.match(sql,/s\.recover_until<=statement_timestamp\(\)/);
 assert.match(sql,/greatest\(s\.history_hidden_before/);
 assert.match(sql,/revoke all on function public\.messenger_my_history_cutoff\(text,uuid\) from public,anon,authenticated/);
});
test('existing membership restrictions remain in place for direct and group reads',()=>{
 assert.match(sql,/on public\.dm_messages\s+as restrictive for select to authenticated/);
 assert.match(sql,/on public\.dm_group_messages\s+as restrictive for select to authenticated/);
 assert.match(sql,/on public\.dm_group_message_reactions\s+as restrictive for select to authenticated/);
 assert.match(sql,/m\.id=dm_group_message_reactions\.message_id and m\.group_id=dm_group_message_reactions\.group_id/);
 assert.doesNotMatch(sql,/drop policy|delete from|truncate/i);
});
test('attachment access follows message visibility, other buckets unaffected',()=>{
 assert.match(sql,/on storage\.objects\s+as restrictive for select to authenticated/);
 assert.match(sql,/m\.attachment_path=objects\.name/);
 assert.match(sql,/m\.attachment_url=objects\.name/);
 assert.match(sql,/else true end\);/);
});

test('recoverable history cannot be read via ordinary routes until restoration or expiration',()=>{
 assert.match(sql,/case when s\.recover_until>statement_timestamp\(\) then 'infinity'::timestamptz/);
 assert.match(sql,/else greatest\(s\.history_hidden_before/);
});

test('group reaction writes must reference a visible message in the declared group',()=>{
 assert.match(sql,/create policy messenger_group_reaction_insert_visible_message on public\.dm_group_message_reactions\s+as restrictive for insert to authenticated\s+with check \(exists\(select 1 from public\.dm_group_messages m\s+where m\.id=dm_group_message_reactions\.message_id and m\.group_id=dm_group_message_reactions\.group_id\)\)/);
});

test('reply check avoids recursive RLS and preserves explicit caller membership and cutoff',()=>{
 assert.match(sql,/language sql stable security definer set search_path='' set row_security=off as \$reply_guard\$/);
 assert.match(sql,/and public\.dm_is_participant\(p_thread\)/);
 assert.match(sql,/original\.id=p_original and original\.conversation_id=p_thread/);
 assert.match(sql,/original\.deleted_at is null/);
 assert.match(sql,/original\.created_at > coalesce\(public\.messenger_my_history_cutoff\('direct',p_thread\)/);
 assert.match(sql,/revoke all on function public\.messenger_can_reply_to_direct_message\(uuid,uuid\) from public,anon,authenticated/);
 assert.match(sql,/and \(reply_to_id is null or public\.messenger_can_reply_to_direct_message\(conversation_id,reply_to_id\)\)/);
});
