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
