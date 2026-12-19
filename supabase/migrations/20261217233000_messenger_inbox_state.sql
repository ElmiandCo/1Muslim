-- #2193: additive, user-scoped inbox state. REVIEW ONLY until integrated.
-- No shared message, conversation, group or membership deletion.
begin;
create table public.messenger_inbox_state (
 user_id uuid not null references auth.users(id) on delete cascade,
 thread_kind text not null check (thread_kind in ('direct','group')),
 thread_id uuid not null,
 direct_id uuid generated always as (case when thread_kind='direct' then thread_id end) stored,
 group_id uuid generated always as (case when thread_kind='group' then thread_id end) stored,
 pinned boolean not null default false,
 muted boolean not null default false,
 manual_unread boolean not null default false,
 read_at timestamptz,
 deleted_at timestamptz,
 recover_until timestamptz,
 history_hidden_before timestamptz,
 primary key (user_id,thread_kind,thread_id),
 foreign key (direct_id,user_id) references public.dm_participants(conversation_id,user_id) on delete cascade,
 foreign key (group_id,user_id) references public.dm_group_members(group_id,user_id) on delete cascade,
 check (recover_until is null or (deleted_at is not null and recover_until=deleted_at+interval '24 hours'))
);
alter table public.messenger_inbox_state enable row level security;
revoke all on public.messenger_inbox_state from public,anon,authenticated;
-- Operator-only singleton; avoids custom GUCs prohibited by managed Supabase.
-- Default grants on public tables vary by environment; explicitly revoke them.
create table public.messenger_deletion_control (
 singleton boolean primary key default true check (singleton),
 frozen boolean not null default false
);
insert into public.messenger_deletion_control(singleton,frozen) values(true,false);
alter table public.messenger_deletion_control enable row level security;
revoke all on public.messenger_deletion_control from public,anon,authenticated,service_role;
-- The only client interfaces are the two explicitly granted RPCs.
-- Do not grant direct updates: clients must not choose their user or timestamps.
create function public.messenger_my_inbox_state()
returns table(thread_kind text,thread_id uuid,pinned boolean,muted boolean,manual_unread boolean,
 read_at timestamptz, recover_until timestamptz,history_hidden_before timestamptz,server_now timestamptz)
language sql stable security definer set search_path='' as $$
 select s.thread_kind,s.thread_id,s.pinned,s.muted,s.manual_unread,s.read_at,
 case when s.recover_until>statement_timestamp() then s.recover_until end,
 greatest(s.history_hidden_before,case when s.deleted_at is not null
   and (s.recover_until is null or s.recover_until<=statement_timestamp()) then s.deleted_at end),
 statement_timestamp()
 from public.messenger_inbox_state s where s.user_id=(select auth.uid())
$$;
revoke all on function public.messenger_my_inbox_state() from public,anon,authenticated;
grant execute on function public.messenger_my_inbox_state() to authenticated;

create function public.messenger_set_inbox_state(p_kind text,p_thread uuid,p_action text)
returns void language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();
 t timestamptz;
 s public.messenger_inbox_state%rowtype;
begin
 if me is null or p_thread is null or p_kind is null or p_kind not in ('direct','group')
  or p_action is null or p_action not in ('pin','unpin','mute','unmute','mark_unread','mark_read','delete','restore','delete_forever')
 then raise exception 'Invalid inbox action' using errcode='22023'; end if;
 -- Operator-only emergency pause. Missing control row fails closed for
 -- destructive actions; reads and Restore do not depend on it.
 if p_action in ('delete','delete_forever') and coalesce(
   (select frozen from public.messenger_deletion_control where singleton),true) then
  raise exception 'Conversation deletion temporarily unavailable' using errcode='55000';
 end if;
 -- Lock the real membership row before writing; the conditional FKs also enforce it.
 if p_kind='direct' then
  perform 1 from public.dm_participants p where p.conversation_id=p_thread and p.user_id=me for key share;
 else
  perform 1 from public.dm_group_members p where p.group_id=p_thread and p.user_id=me for key share;
 end if;
 if not found then raise exception 'Conversation unavailable' using errcode='42501'; end if;
 insert into public.messenger_inbox_state(user_id,thread_kind,thread_id) values(me,p_kind,p_thread)
 on conflict (user_id,thread_kind,thread_id) do nothing;
 select * into strict s from public.messenger_inbox_state i
 where i.user_id=me and i.thread_kind=p_kind and i.thread_id=p_thread for update;
 -- Determine expiry AFTER obtaining the lock, not from the requesting device.
 t:=clock_timestamp();
 if s.deleted_at is not null and (s.recover_until is null or s.recover_until<=t) then
  s.history_hidden_before:=greatest(s.history_hidden_before,s.deleted_at);
  s.deleted_at:=null;
  s.recover_until:=null;
 end if;
 case p_action
  when 'pin' then s.pinned:=true;
  when 'unpin' then s.pinned:=false;
  when 'mute' then s.muted:=true;
  when 'unmute' then s.muted:=false;
  when 'mark_unread' then s.manual_unread:=true;
  when 'mark_read' then
   s.manual_unread:=false;
   s.read_at:=greatest(s.read_at,t);
   if p_kind='direct' then
    update public.dm_participants p set last_read_at=greatest(p.last_read_at,t)
    where p.conversation_id=p_thread and p.user_id=me;
   end if;
  when 'delete' then
   -- Retrying a recoverable deletion must not extend its deadline.
   if s.deleted_at is null then s.deleted_at:=t; s.recover_until:=t+interval '24 hours'; end if;
   s.pinned:=false;
  when 'restore' then
   if s.recover_until is null then raise exception 'Recovery window ended' using errcode='22023'; end if;
   s.deleted_at:=null; s.recover_until:=null;
  when 'delete_forever' then
   if s.deleted_at is not null then
    s.history_hidden_before:=greatest(s.history_hidden_before,s.deleted_at);
    s.deleted_at:=null; s.recover_until:=null;
   elsif s.history_hidden_before is null then
    raise exception 'Conversation is not recently deleted' using errcode='22023';
   end if;
 end case;
 update public.messenger_inbox_state i set pinned=s.pinned,muted=s.muted,manual_unread=s.manual_unread,
 read_at=s.read_at,deleted_at=s.deleted_at,recover_until=s.recover_until,history_hidden_before=s.history_hidden_before
 where i.user_id=me and i.thread_kind=p_kind and i.thread_id=p_thread;
end $$;
revoke all on function public.messenger_set_inbox_state(text,uuid,text) from public,anon,authenticated;
grant execute on function public.messenger_set_inbox_state(text,uuid,text) to authenticated;
commit;
