-- #2193: suppress new message alerts for the recipient's muted conversation.
-- Does not create new notification producers or change global preferences.
begin;
create function public.messenger_skip_muted_notification()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  -- Current documented direct-message producer uses a message UUID, not a thread UUID.
  if new.type in ('dm_message','dm_reply') and new.entity_type='dm_message' then
    if exists(
      select 1 from public.dm_messages m
      join public.messenger_inbox_state s
        on s.thread_kind='direct' and s.thread_id=m.conversation_id
      where m.id=new.entity_id and s.user_id=new.recipient_id and s.muted
    ) then return null; end if;
  -- Explicit group-message contract; no assumption about generic 'message' alerts.
  elsif new.type in ('dm_group_message','dm_group_reply') and new.entity_type='dm_group_message' then
    if exists(
      select 1 from public.dm_group_messages m
      join public.messenger_inbox_state s
        on s.thread_kind='group' and s.thread_id=m.group_id
      where m.id=new.entity_id and s.user_id=new.recipient_id and s.muted
    ) then return null; end if;
  end if;
  return new;
end $$;
revoke all on function public.messenger_skip_muted_notification() from public,anon,authenticated;
-- BEFORE INSERT prevents the notification row, realtime alert and INSERT webhook
-- from being emitted. Never suppress the underlying message or another recipient.
create trigger messenger_skip_muted_notification_insert
before insert on public.notifications for each row
execute function public.messenger_skip_muted_notification();
commit;
