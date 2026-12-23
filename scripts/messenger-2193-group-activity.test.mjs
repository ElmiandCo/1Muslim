import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../supabase/migrations/20261218032500_messenger_group_activity.sql',import.meta.url),'utf8');
test('group summaries use caller membership and existing message RLS',()=>{
 assert.match(sql,/security invoker set search_path='' /);
 assert.match(sql,/gm\.user_id=\(select auth\.uid\(\)\)/);
 assert.match(sql,/m\.group_id=gm\.group_id/);
 assert.match(sql,/s\.thread_kind='group' and s\.thread_id=gm\.group_id/);
 assert.match(sql,/revoke all on function public\.messenger_my_group_activity\(\) from public,anon,authenticated/);
});
test('exact per-group count excludes own messages, pre-join and previously read or deleted history',()=>{
 assert.match(sql,/max\(m\.created_at\)/);
 assert.match(sql,/m\.sender_id<>\(select auth\.uid\(\)\)/);
 assert.match(sql,/greatest\(gm\.joined_at,/);
 assert.match(sql,/coalesce\(s\.read_at,/);
 assert.match(sql,/coalesce\(s\.history_hidden_before,/);
 assert.doesNotMatch(sql,/\blimit\b/i);
});
