-- #2193: per-user history visibility, layered on top of existing membership RLS.
-- Draft migration. Requires isolated runtime, attachment and privileged-path review.
begin;

-- SECURITY DEFINER is necessary because the private state table deliberately
-- grants no client access. The caller can obtain only their own effective cutoff.
create function public.messenger_my_history_cutoff(p_kind text,p_thread uuid)
returns timestamptz
language sql stable security definer set search_path='' as $$
 -- While recovering, block ordinary message/history reads (including deep links).
 -- The recovery-state RPC remains independently available; restore removes this
 -- temporary barrier without changing any previous permanent cutoff.
 select case when s.recover_until>statement_timestamp() then 'infinity'::timestamptz
 else greatest(s.history_hidden_before,
   case when s.deleted_at is not null
      and (s.recover_until is null or s.recover_until<=statement_timestamp())
     then s.deleted_at end) end
 from public.messenger_inbox_state s
 where s.user_id=(select auth.uid()) and s.thread_kind=p_kind and s.thread_id=p_thread
$$;
revoke all on function public.messenger_my_history_cutoff(text,uuid) from public,anon,authenticated;
grant execute on function public.messenger_my_history_cutoff(text,uuid) to authenticated;

-- Restrictive policies are ANDed with the existing permissive membership
-- policies, never an additional grant of access to a conversation.
create policy messenger_direct_own_history_cutoff on public.dm_messages
 as restrictive for select to authenticated
 using (created_at > coalesce(public.messenger_my_history_cutoff('direct',conversation_id),'-infinity'::timestamptz));
create policy messenger_group_own_history_cutoff on public.dm_group_messages
 as restrictive for select to authenticated
 using (created_at > coalesce(public.messenger_my_history_cutoff('group',group_id),'-infinity'::timestamptz));

-- Direct reactions already join dm_messages in their read policy. Group
-- reactions previously checked membership alone; require a visible message.
create policy messenger_group_reaction_visible_message on public.dm_group_message_reactions
 as restrictive for select to authenticated
 using (exists(select 1 from public.dm_group_messages m
   where m.id=dm_group_message_reactions.message_id and m.group_id=dm_group_message_reactions.group_id));

-- Hosted INSERT policy checks membership but its inner group comparison is
-- tautological. Require the referenced message to belong to the declared group
-- and to be visible under the caller's existing message RLS (including cutoff).
-- Existing membership and own-user INSERT constraints remain mandatory.
create policy messenger_group_reaction_insert_visible_message on public.dm_group_message_reactions
 as restrictive for insert to authenticated
 with check (exists(select 1 from public.dm_group_messages m
   where m.id=dm_group_message_reactions.message_id and m.group_id=dm_group_message_reactions.group_id));

-- Correct the hosted reply policy's uncorrelated original.id=original.reply_to_id.
-- Preserve all current sender, accepted conversation, contact and path checks.
-- A self-referencing subquery in an INSERT RLS policy recursively expands
-- dm_messages RLS. The hosted SELECT policy requires dm_is_participant;
-- explicitly enforce that same caller membership and the effective cutoff in
-- a narrowly scoped SECURITY DEFINER boolean predicate. No message data is
-- returned. row_security=off fails closed if the migration owner cannot bypass RLS.
create function public.messenger_can_reply_to_direct_message(p_thread uuid,p_original uuid)
returns boolean
language sql stable security definer set search_path='' set row_security=off as $reply_guard$
 select (select auth.uid()) is not null
   and public.dm_is_participant(p_thread)
   and exists(select 1 from public.dm_messages original
     where original.id=p_original and original.conversation_id=p_thread
       and original.deleted_at is null
       and original.created_at > coalesce(public.messenger_my_history_cutoff('direct',p_thread),'-infinity'::timestamptz))
$reply_guard$;
revoke all on function public.messenger_can_reply_to_direct_message(uuid,uuid) from public,anon,authenticated;
grant execute on function public.messenger_can_reply_to_direct_message(uuid,uuid) to authenticated;

alter policy dm_messages_send on public.dm_messages
 with check (
 sender_id=(select auth.uid()) and public.dm_is_participant(conversation_id)
 and exists(select 1 from public.dm_conversations c where c.id=dm_messages.conversation_id and c.request_status='accepted')
 and not exists(select 1 from public.dm_participants peer where peer.conversation_id=dm_messages.conversation_id and peer.user_id<>dm_messages.sender_id and not public.dm_can_contact(dm_messages.sender_id,peer.user_id))
 and (attachment_path is null or attachment_path like (conversation_id::text||'/'||sender_id::text||'/%'))
 and (reply_to_id is null or public.messenger_can_reply_to_direct_message(conversation_id,reply_to_id))
);

-- Limit new signed URL issuance for old history after permanent deletion.
-- Preserve existing behavior for members with no cutoff and all other buckets.
-- These predicates use the verified existing <thread UUID>/<sender UUID>/file
-- path and actual attachment columns. The membership policies still apply.
create policy messenger_own_attachment_history_cutoff on storage.objects
 as restrictive for select to authenticated
 using (case
   when bucket_id='dm-attachments' then
     case when public.messenger_my_history_cutoff('direct',split_part(name,'/',1)::uuid) is null then true
       else exists(select 1 from public.dm_messages m
         where m.conversation_id=split_part(objects.name,'/',1)::uuid and m.attachment_path=objects.name)
     end
   when bucket_id='dm-group-attachments' then
     case when public.messenger_my_history_cutoff('group',split_part(name,'/',1)::uuid) is null then true
       else exists(select 1 from public.dm_group_messages m
         where m.group_id=split_part(objects.name,'/',1)::uuid and m.attachment_url=objects.name)
     end
   else true end);
-- Message notification bodies can contain snippets of hidden history. Apply
-- the same caller-visible message boundary without changing other alert types.
create policy messenger_notification_visible_message on public.notifications
 as restrictive for select to authenticated
 using (case
   when type in ('message','dm_message','dm_reply') and entity_type='dm_message' then
     exists(select 1 from public.dm_messages m where m.id=notifications.entity_id)
   when type in ('message','dm_group_message','dm_group_reply') and entity_type='dm_group_message' then
     exists(select 1 from public.dm_group_messages m where m.id=notifications.entity_id)
   else true end);
commit;
