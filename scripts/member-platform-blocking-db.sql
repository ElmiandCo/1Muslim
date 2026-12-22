
-- Fresh disposable database ONLY. No production credentials or real members.
\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create schema auth;
create schema storage;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth,storage to anon,authenticated;
grant execute on function auth.uid() to anon,authenticated;
create table public.profiles(id uuid primary key,display_name text);
create table public.dm_blocks(blocker_id uuid not null references auth.users,blocked_id uuid not null references auth.users,created_at timestamptz not null default now(),primary key(blocker_id,blocked_id),check(blocker_id<>blocked_id));
create table public.profile_follows(follower_id uuid not null,following_id uuid not null,primary key(follower_id,following_id),check(follower_id<>following_id));
create table public.posts(id uuid primary key,user_id uuid not null);
create table public.community_posts(id uuid primary key,author_id uuid not null);
create table public.ummah_feed_posts(id uuid primary key,author_id uuid not null,post_type text not null default 'pulse');
create table public.comments(id uuid primary key,post_id uuid not null references public.posts,user_id uuid not null);
create table public.post_likes(post_id uuid not null references public.posts,user_id uuid not null,primary key(post_id,user_id));
create table public.ummah_post_comments(id uuid primary key,post_id uuid not null references public.ummah_feed_posts,author_id uuid not null,parent_id uuid references public.ummah_post_comments);
create table public.ummah_post_likes(post_id uuid not null references public.ummah_feed_posts,user_id uuid not null,primary key(post_id,user_id));
create table public.ummah_post_reactions(post_id uuid not null references public.ummah_feed_posts,user_id uuid not null,kind text not null default 'like',primary key(post_id,user_id,kind));
create table public.ummah_post_shares(id uuid primary key default gen_random_uuid(),post_id uuid not null references public.ummah_feed_posts,user_id uuid);
create table public.ummah_comment_likes(comment_id uuid not null references public.ummah_post_comments,user_id uuid not null,primary key(comment_id,user_id));
create table public.ummah_comment_dislikes(comment_id uuid not null references public.ummah_post_comments,user_id uuid not null,primary key(comment_id,user_id));
create table public.post_media(id uuid primary key default gen_random_uuid(),post_id uuid references public.posts,community_post_id uuid references public.ummah_feed_posts,user_id uuid not null);
create table public.dm_participants(conversation_id uuid not null,user_id uuid not null,primary key(conversation_id,user_id));
create table public.dm_messages(id uuid primary key default gen_random_uuid(),conversation_id uuid not null,sender_id uuid not null,body text);
create table public.dm_calls(id uuid primary key default gen_random_uuid(),caller_id uuid not null,callee_id uuid not null,status text,ended_at timestamptz);
create table public.dm_group_members(group_id uuid not null,user_id uuid not null,primary key(group_id,user_id));
create table public.dm_group_messages(id uuid primary key default gen_random_uuid(),group_id uuid not null,sender_id uuid not null,reply_to uuid references public.dm_group_messages);
create table public.notifications(id uuid primary key default gen_random_uuid(),recipient_id uuid not null,actor_id uuid);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
create function public.dm_is_group_member(room uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.dm_group_members m where m.group_id=room and m.user_id=auth.uid())$$;
create function public.dm_can_contact(a uuid,b uuid) returns boolean language sql stable security definer set search_path='' as $$select a is not null and b is not null and not exists(select 1 from public.dm_blocks where (blocker_id=a and blocked_id=b) or (blocker_id=b and blocked_id=a))$$;
create function public.dm_is_participant(room uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.dm_participants p where p.conversation_id=room and p.user_id=auth.uid())$$;
-- Match the permissive production access shape; the review migration only adds restrictions.
do $$
declare tab text; actor text;
begin
 for tab,actor in select * from (values
 ('profiles','id'),('posts','user_id'),('community_posts','author_id'),('ummah_feed_posts','author_id'),
 ('comments','user_id'),('post_likes','user_id'),('ummah_post_comments','author_id'),('ummah_post_likes','user_id'),
 ('ummah_post_reactions','user_id'),('ummah_post_shares','user_id'),('ummah_comment_likes','user_id'),
 ('ummah_comment_dislikes','user_id'),('post_media','user_id'),('profile_follows','follower_id')) v(t,a)
 loop
  execute format('alter table public.%I enable row level security',tab);
  execute format('grant select,insert,update,delete on public.%I to authenticated',tab);
  execute format('create policy existing_read on public.%I for select to authenticated using (true)',tab);
  execute format('create policy existing_insert on public.%I for insert to authenticated with check (auth.uid()=%I)',tab,actor);
  execute format('create policy existing_update on public.%I for update to authenticated using (auth.uid()=%I) with check (auth.uid()=%I)',tab,actor,actor);
  execute format('create policy existing_delete on public.%I for delete to authenticated using (auth.uid()=%I)',tab,actor);
 end loop;
end $$;
grant select on public.ummah_feed_posts,public.ummah_post_comments to anon;
create policy guest_feed on public.ummah_feed_posts for select to anon using(true);
create policy guest_comments on public.ummah_post_comments for select to anon using(true);
alter table public.dm_blocks enable row level security;
grant select,insert,delete on public.dm_blocks to authenticated;
create policy dm_blocks_read on public.dm_blocks for select to authenticated using(blocker_id=auth.uid());
create policy dm_blocks_add on public.dm_blocks for insert to authenticated with check(blocker_id=auth.uid());
create policy dm_blocks_remove on public.dm_blocks for delete to authenticated using(blocker_id=auth.uid());
alter table public.dm_participants enable row level security;
grant select on public.dm_participants to authenticated;
create policy dm_participants_read on public.dm_participants for select to authenticated using(public.dm_is_participant(conversation_id));
alter table public.dm_messages enable row level security;
grant select,insert on public.dm_messages to authenticated;
create policy dm_messages_read on public.dm_messages for select to authenticated using(public.dm_is_participant(conversation_id));
create policy dm_messages_send on public.dm_messages for insert to authenticated with check(sender_id=auth.uid() and public.dm_is_participant(conversation_id) and not exists(select 1 from public.dm_participants p where p.conversation_id=dm_messages.conversation_id and p.user_id<>sender_id and not public.dm_can_contact(sender_id,p.user_id)));
alter table public.dm_group_members enable row level security;
grant select on public.dm_group_members to authenticated;
create policy group_members_read on public.dm_group_members for select to authenticated using(public.dm_is_group_member(group_id));
alter table public.dm_group_messages enable row level security;
grant select,insert on public.dm_group_messages to authenticated;
create policy group_messages_read on public.dm_group_messages for select to authenticated using(public.dm_is_group_member(group_id));
create policy group_messages_insert on public.dm_group_messages for insert to authenticated with check(sender_id=auth.uid() and public.dm_is_group_member(group_id));
alter table public.notifications enable row level security;
grant select on public.notifications to authenticated;
create policy notifications_read on public.notifications for select to authenticated using(recipient_id=auth.uid());
alter table storage.objects enable row level security;
grant select,insert on storage.objects to authenticated;
create policy fixture_storage_read on storage.objects for select to authenticated using(true);
create policy fixture_storage_insert on storage.objects for insert to authenticated with check(true);
-- Four synthetic members: A, B (already blocked), C (unrelated), D (new block).
insert into auth.users values('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002'),('00000000-0000-4000-8000-000000000003'),('00000000-0000-4000-8000-000000000004');
insert into public.profiles select id,'Fixture '||right(id::text,1) from auth.users;
insert into public.dm_blocks(blocker_id,blocked_id) values('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002');
insert into public.profile_follows values
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002'),
 ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004'),
 ('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003');
insert into public.posts values('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002');
insert into public.ummah_feed_posts values
 ('20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','pulse'),
 ('20000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','pulse'),
 ('20000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000003','community'),
 ('20000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000004','community');
insert into public.community_posts values('30000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002');
insert into public.ummah_post_comments values
 ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002',null),
 ('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003',null),
 ('40000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000003',null);
insert into public.post_media(community_post_id,user_id) values('20000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002');
insert into public.ummah_post_reactions(post_id,user_id) values('20000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002');
insert into public.dm_participants values
 ('50000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001'),
 ('50000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002');
insert into public.dm_messages(conversation_id,sender_id,body) values('50000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','historical evidence');
insert into public.dm_calls(caller_id,callee_id,status) values
 ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','ringing'),
 ('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001','accepted');
insert into public.dm_group_members values
 ('60000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001'),
 ('60000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002'),
 ('60000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003');
insert into public.dm_group_messages(id,group_id,sender_id) values('70000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002');
insert into public.notifications(recipient_id,actor_id) values('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002');
insert into storage.objects(bucket_id,name) values('community-media','00000000-0000-4000-8000-000000000002/example.jpg'),('dm-group-attachments','60000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002/file.jpg'),('community-media','bad-uuid/file.jpg');
create function public.fixture_group_invite(g uuid,target uuid) returns void language sql security definer set search_path='' as $$insert into public.dm_group_members values(g,target)$$;
revoke all on function public.fixture_group_invite(uuid,uuid) from public,anon;
grant execute on function public.fixture_group_invite(uuid,uuid) to authenticated;
\ir ../supabase/schema-review/member-platform-blocking.sql

-- A owns an old block. It hides B both directions across real SQL policies.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$
begin
 if public.member_blocking_version()<>1 then raise exception 'Capability missing'; end if;
 if (select count(*) from public.member_blocked_list())<>1 or not exists(select 1 from public.member_blocked_list() where display_name='Fixture 2') then raise exception 'Private unblock list'; end if;
 if (select count(*) from public.profiles)<>3 then raise exception 'Blocked discovery leaked'; end if;
 if (select count(*) from public.ummah_feed_posts)<>3 then raise exception 'Blocked Pulse feed leaked'; end if;
 if exists(select 1 from public.ummah_feed_posts where id='20000000-0000-4000-8000-000000000002') then raise exception 'Direct post leaked'; end if;
 if exists(select 1 from public.posts) or exists(select 1 from public.community_posts) then raise exception 'Blocked feed leaked'; end if;
 if (select count(*) from public.ummah_post_comments)<>1 then raise exception 'Blocked comment or parent leaked'; end if;
 if exists(select 1 from public.post_media) or exists(select 1 from public.ummah_post_reactions) then raise exception 'Blocked media or reactions leaked'; end if;
 if exists(select 1 from public.notifications) or exists(select 1 from public.dm_group_messages) then raise exception 'Blocked group message or notification leaked'; end if;
 if exists(select 1 from storage.objects) then raise exception 'Blocked storage signing metadata leaked'; end if;
 if (select count(*) from public.dm_messages)<>1 then raise exception 'Historical evidence erased'; end if;
 if exists(select 1 from public.profile_follows where follower_id='00000000-0000-4000-8000-000000000002' or following_id='00000000-0000-4000-8000-000000000002') then raise exception 'Blocked follow leaked'; end if;
 begin
  insert into public.profile_follows values(auth.uid(),'00000000-0000-4000-8000-000000000002');raise exception 'Follow bypass';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.ummah_post_comments values(gen_random_uuid(),'20000000-0000-4000-8000-000000000002',auth.uid(),null);raise exception 'Post comment bypass';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.ummah_post_comments values(gen_random_uuid(),'20000000-0000-4000-8000-000000000003',auth.uid(),'40000000-0000-4000-8000-000000000001');raise exception 'Reply bypass';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.ummah_post_reactions(post_id,user_id) values('20000000-0000-4000-8000-000000000002',auth.uid());raise exception 'Reaction bypass';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.ummah_comment_likes values('40000000-0000-4000-8000-000000000001',auth.uid());raise exception 'Comment like bypass';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.dm_messages(conversation_id,sender_id,body) values('50000000-0000-4000-8000-000000000001',auth.uid(),'blocked');raise exception 'DM bypass';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.dm_group_messages(group_id,sender_id,reply_to) values('60000000-0000-4000-8000-000000000001',auth.uid(),'70000000-0000-4000-8000-000000000001');raise exception 'Group reply bypass';
 exception when insufficient_privilege then null; end;
 begin
  insert into storage.objects(bucket_id,name) values('dm-attachments','50000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000001/file');raise exception 'DM attachment bypass';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.dm_blocks(blocker_id,blocked_id) values('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004');raise exception 'Forged owner';
 exception when insufficient_privilege then null; end;
 begin
  perform member_safety_private.pair_blocked(auth.uid(),'00000000-0000-4000-8000-000000000002');raise exception 'Arbitrary internal lookup exposed';
 exception when insufficient_privilege then null; end;
 begin
  perform public.fixture_group_invite('60000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002');raise exception 'Blocked group invite bypass';
 exception when insufficient_privilege then null;end;
 if public.dm_can_contact(auth.uid(),'00000000-0000-4000-8000-000000000002') then raise exception 'Blocked DM RPC allowed';end if;
 if not public.dm_can_contact(auth.uid(),'00000000-0000-4000-8000-000000000003') then raise exception 'Unrelated DM RPC denied';end if;
 -- Existing unrelated community remains usable.
 insert into public.ummah_post_comments values(gen_random_uuid(),'20000000-0000-4000-8000-000000000003',auth.uid(),'40000000-0000-4000-8000-000000000003');
 insert into public.dm_group_messages(group_id,sender_id) values('60000000-0000-4000-8000-000000000001',auth.uid());
 insert into public.dm_blocks(blocker_id,blocked_id) values(auth.uid(),'00000000-0000-4000-8000-000000000004');
 if (select count(*) from public.member_blocked_list())<>2 then raise exception 'New block not saved'; end if;
 if exists(select 1 from public.ummah_feed_posts where author_id='00000000-0000-4000-8000-000000000004') then raise exception 'New block not enforced'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','',false);
do $$begin
 if (select count(*) from public.profile_follows)<>1 then raise exception 'Mutual follow cleanup or unrelated relationship failed';end if;
 if exists(select 1 from public.dm_calls where status in ('ringing','accepted')) then raise exception 'Active direct call not ended';end if;
 if public.dm_can_contact('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002') then raise exception 'Scheduled DM guard bypass';end if;
 if not public.dm_can_contact('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003') then raise exception 'Scheduled unrelated DM denied';end if;
 begin
  insert into public.dm_calls(caller_id,callee_id,status) values('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','ringing');raise exception 'Service role call bypass';
 exception when insufficient_privilege then null;end;
 insert into public.notifications(recipient_id,actor_id) values('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001');
 if (select count(*) from public.notifications)<>1 then raise exception 'New blocked notification created';end if;
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$begin
 if exists(select 1 from public.member_blocked_list()) then raise exception 'Another account block list leaked';end if;
 if exists(select 1 from public.profiles where id='00000000-0000-4000-8000-000000000001') or exists(select 1 from public.ummah_feed_posts where author_id='00000000-0000-4000-8000-000000000001') then raise exception 'Reverse visibility failed';end if;
 begin
  insert into public.profile_follows values(auth.uid(),'00000000-0000-4000-8000-000000000001');raise exception 'Reverse follow bypass';
 exception when insufficient_privilege then null;end;
 delete from public.dm_blocks where blocker_id='00000000-0000-4000-8000-000000000001';
 if found then raise exception 'Foreign unblock succeeded';end if;
 -- Opposite block must remain effective after the first member unblocks.
 insert into public.dm_blocks(blocker_id,blocked_id) values(auth.uid(),'00000000-0000-4000-8000-000000000001');
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
do $$begin
 if (select count(*) from public.profiles)<>4 or (select count(*) from public.ummah_feed_posts)<>4 then raise exception 'Unrelated viewer visibility changed';end if;
 if public.dm_can_contact('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002') or public.dm_can_contact('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004') then raise exception 'Third party block-state oracle';end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
delete from public.dm_blocks where blocker_id=auth.uid() and blocked_id='00000000-0000-4000-8000-000000000002';
do $$begin
 if exists(select 1 from public.profiles where id='00000000-0000-4000-8000-000000000002') then raise exception 'Opposite block lost';end if;
end $$;
delete from public.dm_blocks where blocker_id=auth.uid() and blocked_id='00000000-0000-4000-8000-000000000004';
do $$begin
 if not exists(select 1 from public.profiles where id='00000000-0000-4000-8000-000000000004') then raise exception 'Unblock failed';end if;
 if exists(select 1 from public.profile_follows where follower_id=auth.uid() and following_id='00000000-0000-4000-8000-000000000004') then raise exception 'Unblock silently restored follow';end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','',false);
set role anon;
do $$begin
 if (select count(*) from public.ummah_feed_posts)<>4 then raise exception 'Public guest feed changed';end if;
 begin
  perform public.member_blocked_list();raise exception 'Anonymous block list leaked';
 exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'member blocking fixture passed' as result;
