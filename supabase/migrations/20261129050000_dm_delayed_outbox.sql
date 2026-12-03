-- HudHud Messenger: an honest ten-second, server-owned undo window.
-- Recipients never see pending bubbles. A pg_cron worker delivers due messages
-- even if the sender closes their browser, provided the scheduled job is healthy.
create table if not exists public.dm_delayed_outbox (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.dm_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  reply_to_id uuid references public.dm_messages(id) on delete set null,
  queued_at timestamptz not null default clock_timestamp(),
  send_at timestamptz not null default (clock_timestamp()+interval '10 seconds'),
  status text not null default 'pending' check (status in ('pending','sent','canceled','failed')),
  delivered_message_id uuid references public.dm_messages(id) on delete set null,
  updated_at timestamptz not null default clock_timestamp()
);
create index if not exists dm_delayed_outbox_due_idx on public.dm_delayed_outbox(send_at) where status='pending';
create index if not exists dm_delayed_outbox_sender_idx on public.dm_delayed_outbox(sender_id,queued_at desc);
alter table public.dm_delayed_outbox enable row level security;
drop policy if exists dm_delayed_outbox_own_read on public.dm_delayed_outbox;
create policy dm_delayed_outbox_own_read on public.dm_delayed_outbox
 for select to authenticated using (sender_id=(select auth.uid()));
revoke all on public.dm_delayed_outbox from anon,authenticated;
grant select on public.dm_delayed_outbox to authenticated;

create or replace function public.dm_queue_delayed_message(
 p_conversation_id uuid,p_body text,p_reply_to_id uuid default null
) returns table(id uuid, send_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); peer uuid; queued public.dm_delayed_outbox%rowtype;
begin
 if me is null then raise exception 'Sign in required'; end if;
 if p_body is null or char_length(btrim(p_body)) not between 1 and 4000 then
  raise exception 'Message must contain 1 to 4000 characters';
 end if;
 if not exists(select 1 from public.dm_participants p where p.conversation_id=p_conversation_id and p.user_id=me)
  or not exists(select 1 from public.dm_conversations c where c.id=p_conversation_id and c.request_status='accepted') then
  raise exception 'Conversation is unavailable';
 end if;
 if exists(select 1 from public.dm_participants p where p.conversation_id=p_conversation_id and p.user_id<>me
   and not public.dm_can_contact(me,p.user_id)) then
  raise exception 'Unable to message this member';
 end if;
 if p_reply_to_id is not null and not exists(select 1 from public.dm_messages m where m.id=p_reply_to_id and m.conversation_id=p_conversation_id and m.deleted_at is null) then
  raise exception 'Reply is unavailable';
 end if;
 insert into public.dm_delayed_outbox(conversation_id,sender_id,body,reply_to_id)
  values(p_conversation_id,me,btrim(p_body),p_reply_to_id) returning * into queued;
 return query select queued.id,queued.send_at;
end $$;
revoke all on function public.dm_queue_delayed_message(uuid,text,uuid) from public,anon;
grant execute on function public.dm_queue_delayed_message(uuid,text,uuid) to authenticated;

create or replace function public.dm_cancel_delayed_message(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare canceled uuid;
begin
 update public.dm_delayed_outbox set status='canceled',updated_at=clock_timestamp()
 where id=p_id and sender_id=auth.uid() and status='pending'
 returning id into canceled;
 return canceled is not null;
end $$;
revoke all on function public.dm_cancel_delayed_message(uuid) from public,anon;
grant execute on function public.dm_cancel_delayed_message(uuid) to authenticated;

-- Atomic delivery: row lock + insert + status change in one transaction.
-- Defer to normal conversation eligibility, including mutual blocks.
create or replace function public.dm_dispatch_delayed_messages()
returns integer language plpgsql security definer set search_path='' as $$
declare item public.dm_delayed_outbox%rowtype; delivered uuid; processed integer:=0;
begin
 for item in
  select * from public.dm_delayed_outbox
  where status='pending' and send_at<=clock_timestamp()
  order by send_at limit 100 for update skip locked
 loop
  if not exists(select 1 from public.dm_conversations c
   where c.id=item.conversation_id and c.request_status='accepted')
   or not exists(select 1 from public.dm_participants p
    where p.conversation_id=item.conversation_id and p.user_id=item.sender_id)
   or exists(select 1 from public.dm_participants p
    where p.conversation_id=item.conversation_id and p.user_id<>item.sender_id
    and not public.dm_can_contact(item.sender_id,p.user_id)) then
   update public.dm_delayed_outbox set status='failed',updated_at=clock_timestamp() where id=item.id;
   continue;
  end if;
  begin
   insert into public.dm_messages(conversation_id,sender_id,body,reply_to_id)
    values(item.conversation_id,item.sender_id,item.body,
     case when exists(select 1 from public.dm_messages m where m.id=item.reply_to_id
        and m.conversation_id=item.conversation_id and m.deleted_at is null)
      then item.reply_to_id else null end)
    returning id into delivered;
   update public.dm_delayed_outbox set status='sent',delivered_message_id=delivered,updated_at=clock_timestamp() where id=item.id;
   processed:=processed+1;
  exception when others then
   update public.dm_delayed_outbox set status='failed',updated_at=clock_timestamp() where id=item.id;
  end;
 end loop;
 return processed;
end $$;
revoke all on function public.dm_dispatch_delayed_messages() from public,anon,authenticated;
-- pg_cron 1.6 supports a 1–59 second interval. A two-second worker supplies
-- best-effort dispatch close to the ten-second deadline.
select cron.schedule('1muslim-hudhud-dm-outbox','2 seconds',$$select public.dm_dispatch_delayed_messages();$$);
