-- Disposable local Supabase only: preserve real Auth, Storage and roles.
create table public.dm_participants(conversation_id uuid,user_id uuid,last_read_at timestamptz,primary key(conversation_id,user_id));
create table public.dm_group_members(group_id uuid,user_id uuid,joined_at timestamptz,primary key(group_id,user_id));
create table public.dm_messages(id uuid primary key,conversation_id uuid,sender_id uuid,created_at timestamptz,attachment_path text);
create table public.dm_group_messages(id uuid primary key,group_id uuid,sender_id uuid,created_at timestamptz,attachment_url text);
create table public.dm_group_message_reactions(message_id uuid,group_id uuid,user_id uuid default auth.uid());
create table public.notifications(id bigint generated always as identity primary key,recipient_id uuid,type text check (type in ('follow','like','reaction','comment','comment_reaction','message','mention','lesson','xp','system','live_started')),entity_type text,entity_id uuid);
grant select on public.dm_participants,public.dm_group_members,public.dm_messages,public.dm_group_messages,public.dm_group_message_reactions,storage.objects to authenticated;
grant select on public.notifications to authenticated;
alter table public.notifications enable row level security;
create policy fixture_notification_recipient on public.notifications for select to authenticated using (recipient_id=auth.uid());
alter table public.dm_messages enable row level security;
alter table public.dm_group_messages enable row level security;
alter table public.dm_group_message_reactions enable row level security;
-- The managed Storage table is already RLS-enabled; postgres may create
-- policies through Supabase's policy-specific permissions but cannot ALTER it.
do $storage_rls$
begin
 if not exists(select 1 from pg_catalog.pg_class
   where oid='storage.objects'::regclass and relrowsecurity) then
   raise exception 'Managed Storage RLS must already be enabled';
 end if;
end
$storage_rls$;
create policy fixture_direct_member on public.dm_messages for select to authenticated using (exists(select 1 from public.dm_participants p where p.conversation_id=dm_messages.conversation_id and p.user_id=auth.uid()));
create policy fixture_group_member on public.dm_group_messages for select to authenticated using (exists(select 1 from public.dm_group_members p where p.group_id=dm_group_messages.group_id and p.user_id=auth.uid()));
create policy fixture_reaction_member on public.dm_group_message_reactions for select to authenticated using (exists(select 1 from public.dm_group_members p where p.group_id=dm_group_message_reactions.group_id and p.user_id=auth.uid()));
-- Model the current hosted permissive INSERT policy, including the
-- existing uncorrelated group comparison, so the restrictive fix is exercised.
grant insert on public.dm_group_message_reactions to authenticated;
create policy fixture_reaction_insert on public.dm_group_message_reactions for insert to authenticated
 with check (user_id=auth.uid() and exists(select 1 from public.dm_group_members p where p.group_id=dm_group_message_reactions.group_id and p.user_id=auth.uid())
 and exists(select 1 from public.dm_group_messages m where m.id=dm_group_message_reactions.message_id and m.group_id=m.group_id));
create policy fixture_storage_member on storage.objects for select to authenticated using (case when bucket_id='dm-attachments' then exists(select 1 from public.dm_participants p where p.conversation_id=split_part(name,'/',1)::uuid and p.user_id=auth.uid()) when bucket_id='dm-group-attachments' then exists(select 1 from public.dm_group_members p where p.group_id=split_part(name,'/',1)::uuid and p.user_id=auth.uid()) else true end);

grant all on public.dm_participants,public.dm_group_members,public.dm_messages,public.dm_group_messages,public.dm_group_message_reactions,public.notifications to service_role;
grant usage,select on sequence public.notifications_id_seq to service_role;
grant insert on storage.objects to authenticated;
create policy fixture_storage_upload on storage.objects for insert to authenticated with check (
 split_part(name,'/',2)=auth.uid()::text and
 case when bucket_id='dm-attachments' then exists(select 1 from public.dm_participants p where p.conversation_id=split_part(name,'/',1)::uuid and p.user_id=auth.uid())
 when bucket_id='dm-group-attachments' then exists(select 1 from public.dm_group_members p where p.group_id=split_part(name,'/',1)::uuid and p.user_id=auth.uid())
 else false end
);
