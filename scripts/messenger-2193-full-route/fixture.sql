-- Extra schema ONLY for disposable full-route QA. Never apply to a hosted DB.
-- Extend the existing modeled HTTP fixture with columns queried by real pages.
alter table public.dm_participants add column joined_at timestamptz not null default now();
alter table public.dm_conversations add column requested_by uuid;
alter table public.dm_messages add column body text not null default '', add column attachment_type text;
alter table public.dm_group_members add column role text not null default 'member';
alter table public.dm_group_messages add column body text not null default '', add column reply_to uuid,
 add column attachment_name text, add column attachment_type text;
alter table public.dm_group_message_reactions add column emoji text;
create table public.dm_groups(id uuid primary key,group_name text not null,group_description text not null default '',created_by uuid,created_at timestamptz default now());
create table public.profiles(id uuid primary key,display_name text,username text,hide_1muslim_id boolean default false,gender text,avatar_gender text,avatar_config jsonb,avatar_url text,xp_total bigint default 0);
create table public.dm_group_calls(id uuid primary key,group_id uuid,title text,mode text,starts_at timestamptz,duration_minutes integer);
create table public.dm_reactions(message_id uuid,user_id uuid,emoji text);
create table public.dm_blocks(blocker_id uuid,blocked_id uuid);
create table public.dm_privacy(user_id uuid primary key,allow_requests boolean default true);
create table public.dm_preferences(user_id uuid primary key,translate_to text,ai_assistance boolean default false);
-- The prior HTTP fixture deliberately simplified member table access. The real
-- route needs peer membership rows, but never unrelated threads.
create function public.qa_group_member(p_group uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.dm_group_members m where m.group_id=p_group and m.user_id=auth.uid())
$$;
revoke all on function public.qa_group_member(uuid) from public,anon;
grant execute on function public.qa_group_member(uuid) to authenticated;
alter table public.dm_participants enable row level security;
create policy qa_direct_members on public.dm_participants for select to authenticated using (public.dm_is_participant(conversation_id));
alter table public.dm_conversations enable row level security;
create policy qa_direct_conversations on public.dm_conversations for select to authenticated using (public.dm_is_participant(id));
alter table public.dm_group_members enable row level security;
create policy qa_group_members on public.dm_group_members for select to authenticated using (public.qa_group_member(group_id));
alter table public.dm_groups enable row level security;
create policy qa_groups on public.dm_groups for select to authenticated using (public.qa_group_member(id));
alter table public.dm_group_calls enable row level security;
create policy qa_group_calls on public.dm_group_calls for select to authenticated using (public.qa_group_member(group_id));
alter table public.dm_reactions enable row level security;
create policy qa_direct_reactions on public.dm_reactions for select to authenticated using (exists(select 1 from public.dm_messages m where m.id=dm_reactions.message_id));
alter table public.dm_blocks enable row level security;
create policy qa_own_blocks on public.dm_blocks for select to authenticated using (blocker_id=auth.uid());
alter table public.dm_privacy enable row level security;
create policy qa_own_privacy on public.dm_privacy for select to authenticated using (user_id=auth.uid());
alter table public.dm_preferences enable row level security;
create policy qa_own_preferences on public.dm_preferences for select to authenticated using (user_id=auth.uid());
grant select on public.dm_groups,public.profiles,public.dm_group_calls,public.dm_reactions,public.dm_blocks,public.dm_privacy,public.dm_preferences to authenticated;
grant all on public.dm_conversations,public.dm_groups,public.profiles,public.dm_group_calls,public.dm_reactions,public.dm_blocks,public.dm_privacy,public.dm_preferences to service_role;
