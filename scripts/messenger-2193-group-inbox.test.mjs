import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../app/messenger-design/MessengerDesignClient.tsx',import.meta.url),'utf8');
test('group activity comes from caller-scoped aggregate, not capped client scan',()=>{
 assert.match(src,/db\.rpc\("messenger_my_group_activity"\)/);
 assert.doesNotMatch(src,/\.from\("dm_group_messages"\)/);
 assert.match(src,/unread:ownedGroupActivity\[g\.id\]\?\.unread\?\?0/);
});
test('group rows and activity snapshots are scoped to the current viewer',()=>{
 assert.match(src,/groupSnapshot\.owner===viewerId\?groupSnapshot\.groups:\[\]/);
 assert.match(src,/groupActivity\.owner===viewerId\?groupActivity\.rows:\{\}/);
 assert.match(src,/user\?\.id!==viewerId/);
 assert.match(src,/if\(!alive\)return/);
});

test('group routes and cached messages are owner- and recovery-scoped',()=>{
 const group=readFileSync(new URL('../app/messages/groups/page.tsx',import.meta.url),'utf8');
 assert.ok(group.includes('useMessengerInboxState(uid||undefined)'));
 assert.ok(group.includes('inboxVisibility(inbox.rows[inboxKey("group",g.id)]'));
 assert.ok(group.includes('roomDataOwner===uid&&roomDataId===active'));
 assert.ok(group.includes('dateMs(m.created_at)>historyCutoff'));
 assert.ok(group.includes('accessRef.current.historyCutoff===scope.historyCutoff'));
 assert.ok(group.includes('db.auth.onAuthStateChange'));
 assert.ok(group.includes('p_kind:"group",p_thread:id,p_action:"mark_read"'));
 assert.ok(group.includes('!messages.some(m=>m.attachment_url===path)'));
});

test('group message notification links use message IDs and membership-scoped resolution',()=>{
 const helper=readFileSync(new URL('../app/lib/messenger-notification-link.ts',import.meta.url),'utf8');
 assert.ok(helper.includes('entityType === "dm_group_message" && isMessengerMessageId(entityId)'));
 assert.ok(helper.includes('"/messages/groups?message="'));
 for(const path of ['../app/notifications/page.tsx','../app/components/NotificationToaster.tsx','../app/components/ProfileNotificationsGallery.tsx']){
  const consumer=readFileSync(new URL(path,import.meta.url),'utf8');
  assert.ok(consumer.includes('groupMessageNotificationHref(n.entity_type,n.entity_id)'));
 }
 const group=readFileSync(new URL('../app/messages/groups/page.tsx',import.meta.url),'utf8');
 assert.ok(group.includes('db.from("dm_group_messages").select("group_id").eq("id",pendingMessage).maybeSingle()'));
 assert.ok(group.includes('groupSnapshot.owner!==uid||INBOX_STATE_ENABLED&&!inbox.ready'));
 assert.ok(group.includes('!groups.some(group=>group.id===data.group_id)'));
 assert.ok(group.includes('alive&&ownerRef.current===viewer&&!activeRoom.current'));
});
