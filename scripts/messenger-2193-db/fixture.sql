-- Synthetic schema only. Run in a freshly created disposable database.
\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create schema storage;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid
$$;
grant usage on schema auth, storage to authenticated, anon;
create table public.dm_participants(conversation_id uuid,user_id uuid,last_read_at timestamptz,primary key(conversation_id,user_id));
create table public.dm_group_members(group_id uuid,user_id uuid,joined_at timestamptz,primary key(group_id,user_id));
create table public.dm_messages(id uuid primary key,conversation_id uuid,sender_id uuid,created_at timestamptz,attachment_path text,reply_to_id uuid,deleted_at timestamptz);
create table public.dm_conversations(id uuid primary key,request_status text);
create table public.fixture_contact_blocks(sender uuid,peer uuid,primary key(sender,peer));
create function public.dm_is_participant(p_thread uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.dm_participants p where p.conversation_id=p_thread and p.user_id=auth.uid()) $$;
create function public.dm_can_contact(p_sender uuid,p_peer uuid) returns boolean language sql stable security definer set search_path='' as $$ select not exists(select 1 from public.fixture_contact_blocks b where b.sender=p_sender and b.peer=p_peer) $$;
grant select on public.dm_conversations to authenticated;
create table public.dm_group_messages(id uuid primary key,group_id uuid,sender_id uuid,created_at timestamptz,attachment_url text);
create table public.dm_group_message_reactions(message_id uuid,group_id uuid,user_id uuid default auth.uid());
create table public.notifications(id bigint generated always as identity primary key,recipient_id uuid,type text check (type in ('follow','like','reaction','comment','comment_reaction','message','mention','lesson','xp','system','live_started')),entity_type text,entity_id uuid);
create table storage.objects(bucket_id text,name text);
grant select on public.dm_participants,public.dm_group_members,public.dm_messages,public.dm_group_messages,public.dm_group_message_reactions,storage.objects to authenticated;
grant select on public.notifications to authenticated;
alter table public.notifications enable row level security;
create policy fixture_notification_recipient on public.notifications for select to authenticated using (recipient_id=auth.uid());
alter table public.dm_messages enable row level security;
alter table public.dm_group_messages enable row level security;
alter table public.dm_group_message_reactions enable row level security;
alter table storage.objects enable row level security;
create policy fixture_direct_member on public.dm_messages for select to authenticated using (exists(select 1 from public.dm_participants p where p.conversation_id=dm_messages.conversation_id and p.user_id=auth.uid()));
grant insert on public.dm_messages to authenticated;
-- Match the deployed permissive send policy before correcting its reply reference.
create policy dm_messages_send on public.dm_messages for insert to authenticated
 with check (
 sender_id=(select auth.uid()) and public.dm_is_participant(conversation_id)
 and exists(select 1 from public.dm_conversations c where c.id=dm_messages.conversation_id and c.request_status='accepted')
 and not exists(select 1 from public.dm_participants peer where peer.conversation_id=dm_messages.conversation_id and peer.user_id<>dm_messages.sender_id and not public.dm_can_contact(dm_messages.sender_id,peer.user_id))
 and (attachment_path is null or attachment_path like (conversation_id::text||'/'||sender_id::text||'/%'))
 and (reply_to_id is null or exists(select 1 from public.dm_messages original
   where original.id=original.reply_to_id and original.conversation_id=dm_messages.conversation_id and original.deleted_at is null))
);
create policy fixture_group_member on public.dm_group_messages for select to authenticated using (exists(select 1 from public.dm_group_members p where p.group_id=dm_group_messages.group_id and p.user_id=auth.uid()));
create policy fixture_reaction_member on public.dm_group_message_reactions for select to authenticated using (exists(select 1 from public.dm_group_members p where p.group_id=dm_group_message_reactions.group_id and p.user_id=auth.uid()));
-- Model the current hosted permissive INSERT policy, including the
-- existing uncorrelated group comparison, so the restrictive fix is exercised.
grant insert on public.dm_group_message_reactions to authenticated;
create policy fixture_reaction_insert on public.dm_group_message_reactions for insert to authenticated
 with check (user_id=auth.uid() and exists(select 1 from public.dm_group_members p where p.group_id=dm_group_message_reactions.group_id and p.user_id=auth.uid())
 and exists(select 1 from public.dm_group_messages m where m.id=dm_group_message_reactions.message_id and m.group_id=m.group_id));
create policy fixture_storage_member on storage.objects for select to authenticated using (case when bucket_id='dm-attachments' then exists(select 1 from public.dm_participants p where p.conversation_id=split_part(name,'/',1)::uuid and p.user_id=auth.uid()) when bucket_id='dm-group-attachments' then exists(select 1 from public.dm_group_members p where p.group_id=split_part(name,'/',1)::uuid and p.user_id=auth.uid()) else true end);
create function public.fixture_assert(ok boolean, message text) returns void language plpgsql as $$ begin if ok is distinct from true then raise exception 'FAIL: %',message; end if; end $$;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003');
-- Deliberately reuse the same thread UUID in the direct and group namespaces.
insert into public.dm_participants select '10000000-0000-0000-0000-000000000001',id,null from auth.users where id::text like '%1' or id::text like '%2';
insert into public.dm_group_members select '10000000-0000-0000-0000-000000000001',id,now()-interval '4 days' from auth.users where id::text like '%1' or id::text like '%2';
insert into public.dm_messages values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002',now()-interval '2 days','10000000-0000-0000-0000-000000000001/old-direct');
insert into public.dm_group_messages values ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002',now()-interval '2 days','10000000-0000-0000-0000-000000000001/old-group');
insert into public.dm_group_message_reactions values ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001');
insert into storage.objects values ('dm-attachments','10000000-0000-0000-0000-000000000001/old-direct'),('dm-group-attachments','10000000-0000-0000-0000-000000000001/old-group'),('unrelated','untouched');
insert into public.notifications(recipient_id,type,entity_type,entity_id) values
 ('00000000-0000-0000-0000-000000000001','message','dm_message','20000000-0000-0000-0000-000000000001'),
 ('00000000-0000-0000-0000-000000000002','message','dm_message','20000000-0000-0000-0000-000000000001'),
 ('00000000-0000-0000-0000-000000000001','message','dm_group_message','30000000-0000-0000-0000-000000000001'),
 ('00000000-0000-0000-0000-000000000002','message','dm_group_message','30000000-0000-0000-0000-000000000001');
