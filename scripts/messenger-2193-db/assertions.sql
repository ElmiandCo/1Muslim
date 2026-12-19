-- Execute only after the fixture and all four candidate migrations.
\set ON_ERROR_STOP on
\set a '00000000-0000-0000-0000-000000000001'
\set b '00000000-0000-0000-0000-000000000002'
\set c '00000000-0000-0000-0000-000000000003'
\set t '10000000-0000-0000-0000-000000000001'
set role authenticated;
select set_config('request.jwt.claim.sub', :'a', false);
select public.messenger_set_inbox_state('direct',:'t','pin');
select public.messenger_set_inbox_state('direct',:'t','mute');
select public.messenger_set_inbox_state('direct',:'t','mark_unread');
select public.fixture_assert((select pinned and muted and manual_unread from public.messenger_my_inbox_state() where thread_kind='direct'),'persistent direct settings');
select public.fixture_assert((select unread_count=1 from public.messenger_my_group_activity()),'group unread baseline');
select public.messenger_set_inbox_state('group',:'t','mark_read');
select public.fixture_assert((select unread_count=0 from public.messenger_my_group_activity()),'group mark read');
select public.fixture_assert((select not pinned and not muted from public.messenger_my_inbox_state() where thread_kind='group'),'direct/group same UUID isolated');
select public.messenger_set_inbox_state('direct',:'t','delete');
select public.fixture_assert((select count(*)=0 from public.dm_messages),'A recovering direct history hidden');
select public.fixture_assert((select count(*)=0 from public.notifications where type='message' and entity_type='dm_message'),'A recovering direct notification hidden');
select public.fixture_assert((select count(*)=0 from storage.objects where bucket_id='dm-attachments'),'A recovering direct attachments hidden');
select set_config('request.jwt.claim.sub', :'b', false);
select public.fixture_assert((select count(*)=1 from public.dm_messages),'B history available during A recovery');
select public.fixture_assert((select count(*)=1 from public.notifications where type='message' and entity_type='dm_message'),'B direct notification remains visible');
select set_config('request.jwt.claim.sub', :'a', false);
select recover_until as first_deadline from public.messenger_my_inbox_state() where thread_kind='direct' \gset
select public.messenger_set_inbox_state('direct',:'t','delete');
select public.fixture_assert((select recover_until=:'first_deadline'::timestamptz from public.messenger_my_inbox_state() where thread_kind='direct'),'retry deadline unchanged');
select public.messenger_set_inbox_state('direct',:'t','restore');
select public.fixture_assert((select recover_until is null and history_hidden_before is null from public.messenger_my_inbox_state() where thread_kind='direct'),'restore before deadline');
select public.fixture_assert((select count(*)=1 from public.dm_messages),'A restored direct history visible');
select public.fixture_assert((select count(*)=1 from public.notifications where type='message' and entity_type='dm_message'),'A restored notification visible');
select public.fixture_assert((select count(*)=1 from storage.objects where bucket_id='dm-attachments'),'A restored attachment visible');
select public.messenger_set_inbox_state('direct',:'t','delete');
select public.messenger_set_inbox_state('direct',:'t','delete_forever');
select public.fixture_assert((select count(*)=0 from public.dm_messages),'A direct old history hidden');
select public.fixture_assert((select count(*)=0 from public.notifications where type='message' and entity_type='dm_message'),'A permanently hidden direct notification');
select public.fixture_assert((select count(*)=1 from public.dm_group_messages),'A group history unaffected');
select public.fixture_assert((select count(*)=0 from storage.objects where bucket_id='dm-attachments'),'A old direct attachment hidden');
select public.fixture_assert((select count(*)=1 from storage.objects where bucket_id='unrelated'),'unrelated storage unaffected');
select public.messenger_set_inbox_state('group',:'t','delete');
select public.fixture_assert((select count(*)=0 from public.dm_group_messages),'A recovering group history hidden');
select public.fixture_assert((select count(*)=0 from public.notifications where type='message' and entity_type='dm_group_message'),'A recovering group notification hidden');
select public.fixture_assert((select count(*)=0 from public.dm_group_message_reactions),'A recovering group reactions hidden');
select public.fixture_assert((select count(*)=0 from storage.objects where bucket_id='dm-group-attachments'),'A recovering group attachment hidden');
reset role;
-- Simulate an exact 24h boundary using the privileged synthetic fixture only.
update public.messenger_inbox_state set deleted_at=statement_timestamp()-interval '24 hours', recover_until=statement_timestamp() where user_id=:'a' and thread_kind='group';
set role authenticated;
select public.fixture_assert((select recover_until is null and history_hidden_before is not null from public.messenger_my_inbox_state() where thread_kind='group'),'expiry effective at boundary');
do $$ begin
 begin perform public.messenger_set_inbox_state('group','10000000-0000-0000-0000-000000000001','restore'); raise exception 'expired restore unexpectedly succeeded';
 exception when sqlstate '22023' then null; end;
end $$;
select public.fixture_assert((select count(*)=0 from public.dm_group_messages),'A expired group history hidden');
select public.fixture_assert((select count(*)=0 from public.notifications where type='message' and entity_type='dm_group_message'),'A expired group notification hidden');
select public.fixture_assert((select count(*)=0 from public.dm_group_message_reactions),'A expired reactions hidden');
select public.fixture_assert((select count(*)=0 from storage.objects where bucket_id='dm-group-attachments'),'A expired group attachment hidden');
select set_config('request.jwt.claim.sub', :'b', false);
select public.fixture_assert((select count(*)=0 from public.messenger_my_inbox_state()),'B cannot see A settings');
select public.fixture_assert((select count(*)=1 from public.dm_messages),'B retains direct history');
select public.fixture_assert((select count(*)=1 from public.dm_group_messages),'B retains group history');
select public.fixture_assert((select count(*)=2 from public.notifications),'B retains both historical notifications');
select public.fixture_assert((select count(*)=1 from public.dm_group_message_reactions),'B retains reactions');
select public.fixture_assert((select count(*)=3 from storage.objects),'B retains both attachments');
select set_config('request.jwt.claim.sub', :'c', false);
select public.fixture_assert((select count(*)=0 from public.dm_messages),'nonmember direct denied');
select public.fixture_assert((select count(*)=0 from public.dm_group_messages),'nonmember group denied');
do $$ begin
 begin perform public.messenger_set_inbox_state('direct','10000000-0000-0000-0000-000000000001','pin'); raise exception 'nonmember mutation succeeded';
 exception when insufficient_privilege then null; end;
end $$;
select public.fixture_assert(not has_table_privilege('authenticated','public.messenger_inbox_state','SELECT'),'no direct state SELECT');
select public.fixture_assert(not has_function_privilege('anon','public.messenger_set_inbox_state(text,uuid,text)','EXECUTE'),'anonymous mutation denied');
reset role;
select public.fixture_assert(not has_function_privilege('authenticated','public.messenger_can_email_direct_message(uuid,uuid)','EXECUTE'),'authenticated cannot inspect another recipient email state');
select public.fixture_assert(not has_function_privilege('anon','public.messenger_can_email_direct_message(uuid,uuid)','EXECUTE'),'anonymous cannot inspect email state');
set role service_role;
select public.fixture_assert(not public.messenger_can_email_direct_message(:'a','20000000-0000-0000-0000-000000000001'),'queued A old email denied');
select public.fixture_assert(public.messenger_can_email_direct_message(:'b','20000000-0000-0000-0000-000000000001'),'B old email unaffected');
select public.fixture_assert(not public.messenger_can_email_direct_message(:'c','20000000-0000-0000-0000-000000000001'),'nonmember email denied');
select public.fixture_assert(not public.messenger_can_email_direct_message(:'a','20000000-0000-0000-0000-000000000099'),'missing message email denied');
reset role;
insert into public.dm_messages values ('20000000-0000-0000-0000-000000000002',:'t',:'b',clock_timestamp(),null);
insert into public.dm_group_messages values ('30000000-0000-0000-0000-000000000002',:'t',:'b',clock_timestamp(),null);
insert into public.notifications(recipient_id,type,entity_type,entity_id) values
 (:'a','message','dm_message','20000000-0000-0000-0000-000000000002'),
 (:'b','message','dm_message','20000000-0000-0000-0000-000000000002'),
 (:'a','message','dm_group_message','30000000-0000-0000-0000-000000000002'),
 (:'a','follow','profile',:'b');
select public.fixture_assert((select count(*)=7 from public.notifications),'only matching muted direct alert suppressed');
set role authenticated;
select set_config('request.jwt.claim.sub', :'a', false);
select public.fixture_assert((select count(*)=1 from public.dm_messages),'new direct history visible');
select public.fixture_assert((select count(*)=1 from public.dm_group_messages),'new group history visible');
select public.messenger_set_inbox_state('direct',:'t','unmute');
select public.messenger_set_inbox_state('group',:'t','mute');
reset role;
insert into public.notifications(recipient_id,type,entity_type,entity_id) values
 (:'a','message','dm_message','20000000-0000-0000-0000-000000000002'),
 (:'a','message','dm_group_message','30000000-0000-0000-0000-000000000002'),
 (:'b','message','dm_group_message','30000000-0000-0000-0000-000000000002');
select public.fixture_assert((select count(*)=9 from public.notifications),'unmute and group mute scoped to A');
delete from public.dm_group_members where group_id=:'t' and user_id=:'a';
select public.fixture_assert((select count(*)=0 from public.messenger_inbox_state where user_id=:'a' and thread_kind='group'),'membership deletion cascades state');
set role service_role;
select public.fixture_assert(public.messenger_can_email_direct_message(:'a','20000000-0000-0000-0000-000000000002'),'unmuted A new direct email allowed');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', :'a', false);
select public.messenger_set_inbox_state('direct',:'t','delete');
reset role;
set role service_role;
select public.fixture_assert(not public.messenger_can_email_direct_message(:'a','20000000-0000-0000-0000-000000000002'),'A queued email denied during recovery');
select public.fixture_assert(public.messenger_can_email_direct_message(:'b','20000000-0000-0000-0000-000000000002'),'B email unaffected during A recovery');
reset role;
set role authenticated;
select public.messenger_set_inbox_state('direct',:'t','restore');
select public.messenger_set_inbox_state('direct',:'t','mute');
reset role;
set role service_role;
select public.fixture_assert(not public.messenger_can_email_direct_message(:'a','20000000-0000-0000-0000-000000000002'),'A queued email denied after mute');
reset role;
set role authenticated;
select public.messenger_set_inbox_state('direct',:'t','unmute');
reset role;
set role service_role;
select public.fixture_assert(public.messenger_can_email_direct_message(:'a','20000000-0000-0000-0000-000000000002'),'A restored and unmuted email allowed');
reset role;
-- Reproduce the upload-before-message sequence used by both actual clients.
-- Non-upsert upload needs INSERT, not SELECT; this fixture deliberately adds
-- only the existing membership/owner upload constraints, not a read exception.
-- This is PostgreSQL policy coverage, not an HTTP Storage API test.
begin;
grant insert on storage.objects to authenticated;
create policy fixture_storage_upload on storage.objects for insert to authenticated
 with check (split_part(name,'/',2)=auth.uid()::text and
  case when bucket_id='dm-attachments' then
    exists(select 1 from public.dm_participants p where p.conversation_id=split_part(name,'/',1)::uuid and p.user_id=auth.uid())
  when bucket_id='dm-group-attachments' then
    exists(select 1 from public.dm_group_members p where p.group_id=split_part(name,'/',1)::uuid and p.user_id=auth.uid())
  else false end);
set role authenticated;
select set_config('request.jwt.claim.sub', :'a', false);
insert into storage.objects values ('dm-attachments',:'t'||'/'||:'a'||'/new-direct');
select public.fixture_assert((select count(*)=0 from storage.objects where bucket_id='dm-attachments'),'direct upload allowed before link without reopening hidden history');
do $fixture_upload$ begin
 begin
  insert into storage.objects values ('dm-attachments','10000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002/spoofed');
  raise exception 'foreign owner upload unexpectedly succeeded';
 exception when insufficient_privilege then null; end;
end $fixture_upload$;
select set_config('request.jwt.claim.sub', :'b', false);
select public.messenger_set_inbox_state('group',:'t','delete');
select public.messenger_set_inbox_state('group',:'t','delete_forever');
insert into storage.objects values ('dm-group-attachments',:'t'||'/'||:'b'||'/new-group');
select public.fixture_assert((select count(*)=0 from storage.objects where bucket_id='dm-group-attachments'),'group upload allowed before link without reopening hidden history');
reset role;
-- Fixture owner links the two new objects to new messages; actual send
-- authorization remains covered by the deployed membership INSERT policies.
insert into public.dm_messages values ('20000000-0000-0000-0000-000000000003',:'t',:'a',clock_timestamp(),:'t'||'/'||:'a'||'/new-direct');
insert into public.dm_group_messages values ('30000000-0000-0000-0000-000000000003',:'t',:'b',clock_timestamp(),:'t'||'/'||:'b'||'/new-group');
set role authenticated;
select set_config('request.jwt.claim.sub', :'a', false);
select public.fixture_assert((select count(*)=1 from storage.objects where bucket_id='dm-attachments' and name=:'t'||'/'||:'a'||'/new-direct'),'new direct attachment visible after message link');
select public.fixture_assert((select count(*)=0 from storage.objects where bucket_id='dm-attachments' and name=:'t'||'/old-direct'),'old direct attachment remains hidden after new upload');
select public.fixture_assert((select count(*)=0 from storage.objects where bucket_id='dm-group-attachments'),'former group member cannot read new group upload');
select set_config('request.jwt.claim.sub', :'b', false);
select public.fixture_assert((select count(*)=2 from storage.objects where bucket_id='dm-attachments'),'other direct participant retains old and new attachments');
select public.fixture_assert((select count(*)=1 from storage.objects where bucket_id='dm-group-attachments' and name=:'t'||'/'||:'b'||'/new-group'),'new group attachment visible after message link');
select public.fixture_assert((select count(*)=0 from storage.objects where bucket_id='dm-group-attachments' and name=:'t'||'/old-group'),'old group attachment remains hidden after new upload');
select set_config('request.jwt.claim.sub', :'c', false);
select public.fixture_assert((select count(*)=0 from storage.objects where bucket_id in ('dm-attachments','dm-group-attachments')),'nonmember cannot read new or old attachments');
reset role;
rollback;

-- Exercise hosted-style reaction write policy with a member of two groups.
begin;
insert into public.dm_group_members(group_id,user_id,joined_at) values ('10000000-0000-0000-0000-000000000002',:'b',now());
set role authenticated;
select set_config('request.jwt.claim.sub', :'b', false);
insert into public.dm_group_message_reactions(message_id,group_id,user_id)
 values ('30000000-0000-0000-0000-000000000002',:'t',:'b');
do $reaction_check$ begin
 begin
  insert into public.dm_group_message_reactions(message_id,group_id,user_id)
   values ('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002',auth.uid());
  raise exception 'cross-group reaction unexpectedly succeeded';
 exception when insufficient_privilege then null; end;
end $reaction_check$;
select public.messenger_set_inbox_state('group',:'t','delete');
do $reaction_check$ begin
 begin
  insert into public.dm_group_message_reactions(message_id,group_id,user_id)
   values ('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001',auth.uid());
  raise exception 'reaction to recovering history unexpectedly succeeded';
 exception when insufficient_privilege then null; end;
end $reaction_check$;
select public.messenger_set_inbox_state('group',:'t','restore');
insert into public.dm_group_message_reactions(message_id,group_id,user_id)
 values ('30000000-0000-0000-0000-000000000002',:'t',:'b');
reset role;
rollback;

-- Verify corrected direct reply authorization without altering shared history.
begin;
insert into public.dm_conversations values (:'t','accepted'),('10000000-0000-0000-0000-000000000002','accepted'),('10000000-0000-0000-0000-000000000003','pending');
insert into public.dm_participants(conversation_id,user_id) values ('10000000-0000-0000-0000-000000000002',:'b'),('10000000-0000-0000-0000-000000000003',:'b');
insert into public.dm_messages(id,conversation_id,sender_id,created_at,deleted_at) values
 ('20000000-0000-0000-0000-000000000010',:'t',:'a',now(),null),
 ('20000000-0000-0000-0000-000000000011','10000000-0000-0000-0000-000000000002',:'b',now(),null),
 ('20000000-0000-0000-0000-000000000012',:'t',:'a',now(),now());
select public.fixture_assert(not has_function_privilege('anon','public.messenger_can_reply_to_direct_message(uuid,uuid)','EXECUTE'),'anonymous reply predicate denied');
set role authenticated;
select set_config('request.jwt.claim.sub', :'c', false);
select public.fixture_assert(not public.messenger_can_reply_to_direct_message(:'t','20000000-0000-0000-0000-000000000010'),'nonmember cannot probe reply target');
select set_config('request.jwt.claim.sub', :'b', false);
select public.fixture_assert(public.messenger_can_reply_to_direct_message(:'t','20000000-0000-0000-0000-000000000010'),'member can reply to visible target');
insert into public.dm_messages(id,conversation_id,sender_id,created_at,reply_to_id) values
 ('20000000-0000-0000-0000-000000000013',:'t',:'b',clock_timestamp(),'20000000-0000-0000-0000-000000000010');
do $reply$ declare target uuid; begin
 foreach target in array array['20000000-0000-0000-0000-000000000011'::uuid,'20000000-0000-0000-0000-000000000012'::uuid,'20000000-0000-0000-0000-000000000099'::uuid] loop
 begin
 insert into public.dm_messages(id,conversation_id,sender_id,created_at,reply_to_id) values ('20000000-0000-0000-0000-000000000014','10000000-0000-0000-0000-000000000001',auth.uid(),clock_timestamp(),target);
 raise exception 'invalid reply succeeded: %',target;
 exception when insufficient_privilege then null; end;
 end loop;
end $reply$;
select public.messenger_set_inbox_state('direct',:'t','delete');
do $reply_hidden$ begin
 begin
 insert into public.dm_messages(id,conversation_id,sender_id,created_at,reply_to_id) values ('20000000-0000-0000-0000-000000000014','10000000-0000-0000-0000-000000000001',auth.uid(),clock_timestamp(),'20000000-0000-0000-0000-000000000010');
 raise exception 'reply to hidden history succeeded';
 exception when insufficient_privilege then null; end;
end $reply_hidden$;
select public.messenger_set_inbox_state('direct',:'t','restore');
insert into public.dm_messages(id,conversation_id,sender_id,created_at,reply_to_id) values ('20000000-0000-0000-0000-000000000014',:'t',:'b',clock_timestamp(),'20000000-0000-0000-0000-000000000010');
reset role;
insert into public.fixture_contact_blocks values (:'b',:'a');
set role authenticated;
do $send_guard$ begin
 begin
 insert into public.dm_messages(id,conversation_id,sender_id,created_at) values ('20000000-0000-0000-0000-000000000015','10000000-0000-0000-0000-000000000001',auth.uid(),clock_timestamp());
 raise exception 'blocked peer send succeeded';
 exception when insufficient_privilege then null; end;
 begin
 insert into public.dm_messages(id,conversation_id,sender_id,created_at) values ('20000000-0000-0000-0000-000000000015','10000000-0000-0000-0000-000000000003',auth.uid(),clock_timestamp());
 raise exception 'pending conversation send succeeded';
 exception when insufficient_privilege then null; end;
end $send_guard$;
reset role;
rollback;

-- Rehearse a non-destructive emergency pause without turning off history
-- barriers, existing recovery, or read state. All changes are disposable.
begin;
set role authenticated;
select set_config('request.jwt.claim.sub', :'b', false);
select public.messenger_set_inbox_state('direct',:'t','delete');
reset role;
update public.messenger_deletion_control set frozen=true where singleton;
set role authenticated;
select set_config('request.jwt.claim.sub', :'a', false);
-- A caller cannot modify the control row through direct table privileges.
select public.fixture_assert(not has_table_privilege('authenticated','public.messenger_deletion_control','UPDATE'),'authenticated cannot update pause');
select public.fixture_assert(not has_table_privilege('anon','public.messenger_deletion_control','SELECT'),'anonymous cannot read pause');
select public.fixture_assert(not has_table_privilege('service_role','public.messenger_deletion_control','UPDATE'),'service role cannot update pause');
do $control$ begin
 begin
  update public.messenger_deletion_control set frozen=false where singleton;
  raise exception 'authenticated changed deletion control';
 exception when insufficient_privilege then null; end;
end $control$;
do $freeze$ declare action text; begin
 foreach action in array array['delete','delete_forever'] loop
  begin
   perform public.messenger_set_inbox_state('direct','10000000-0000-0000-0000-000000000001',action);
   raise exception 'destructive action succeeded during emergency pause: %',action;
  exception when sqlstate '55000' then null; end;
 end loop;
end $freeze$;
select public.fixture_assert((select count(*)=0 from public.dm_messages where id='20000000-0000-0000-0000-000000000001'),'pause preserves A permanent history cutoff');
select public.fixture_assert((select count(*)=0 from storage.objects where bucket_id='dm-attachments'),'pause preserves A old attachment cutoff');
select public.fixture_assert((select count(*)=1 from public.dm_messages where id='20000000-0000-0000-0000-000000000002'),'pause retains A newer history');
select public.messenger_set_inbox_state('direct',:'t','mark_read');
select set_config('request.jwt.claim.sub', :'b', false);
select public.fixture_assert((select recover_until is not null from public.messenger_my_inbox_state() where thread_kind='direct'),'pause retains existing recovery deadline');
select public.messenger_set_inbox_state('direct',:'t','restore');
select public.fixture_assert((select count(*)=2 from public.dm_messages),'B can restore during emergency pause');
reset role;
-- Missing control must deny destructive calls, too.
delete from public.messenger_deletion_control where singleton;
set role authenticated;
do $missing$ begin
 begin
  perform public.messenger_set_inbox_state('direct','10000000-0000-0000-0000-000000000001','delete');
  raise exception 'missing control row allowed deletion';
 exception when sqlstate '55000' then null; end;
end $missing$;
reset role;
insert into public.messenger_deletion_control(singleton,frozen) values(true,false);
set role authenticated;
select public.messenger_set_inbox_state('direct',:'t','delete');
select public.fixture_assert((select recover_until is not null from public.messenger_my_inbox_state() where thread_kind='direct'),'deletion resumes after operator unfreezes');
reset role;
rollback;

select 'Messenger synthetic PostgreSQL runtime assertions passed' as result;
