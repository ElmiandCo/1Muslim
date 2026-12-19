import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../supabase/migrations/20261217233000_messenger_inbox_state.sql',import.meta.url),'utf8');
test('membership-bound state; clients cannot mutate table or choose identity',()=>{
 assert.match(sql,/foreign key \(direct_id,user_id\) references public\.dm_participants/);
 assert.match(sql,/foreign key \(group_id,user_id\) references public\.dm_group_members/);
 assert.match(sql,/enable row level security/);
 assert.match(sql,/revoke all on public\.messenger_inbox_state from public,anon,authenticated/);
 assert.match(sql,/me uuid:=auth\.uid\(\)/);
 assert.match(sql,/s\.user_id=\(select auth\.uid\(\)\)/);
});
test('server clock, nonextending retry, irreversible cutoff and no shared deletes',()=>{
 assert.match(sql,/t:=clock_timestamp\(\)/);
 assert.match(sql,/recover_until<=t/);
 assert.match(sql,/if s\.deleted_at is null then s\.deleted_at:=t; s\.recover_until:=t\+interval '24 hours'/);
 assert.match(sql,/if s\.recover_until is null then raise exception 'Recovery window ended'/);
 assert.match(sql,/greatest\(s\.history_hidden_before,s\.deleted_at\)/);
 assert.doesNotMatch(sql,/delete\s+from\s+public\.dm_/i);
});

test('deletion pause is database-owner controlled and fails closed',()=>{
 assert.match(sql,/create table public\.messenger_deletion_control/);
 assert.match(sql,/revoke all on public\.messenger_deletion_control from public,anon,authenticated,service_role/);
 assert.match(sql,/\(select frozen from public\.messenger_deletion_control where singleton\),true\)/);
 assert.doesNotMatch(sql,/current_setting\('messenger\.freeze_deletion'/);
});
