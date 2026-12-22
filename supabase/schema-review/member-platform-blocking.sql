
-- REVIEW ONLY: platform member safety, built on the existing owner-owned dm_blocks.
-- Install only after disposable PostgreSQL, permission and integration review.
-- This is not a new block list, does not change public/anonymous media visibility,
-- and does not erase conversation history, messages, posts or user accounts.
begin;
create schema if not exists member_safety_private;
revoke all on schema member_safety_private from public, anon, authenticated;
grant usage on schema member_safety_private to authenticated;

-- Internal pair lookup is not executable by browser roles. Public-facing policies
-- derive the viewer exclusively from auth.uid(), never a caller-supplied viewer.
create or replace function member_safety_private.pair_blocked(a uuid,b uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select a is not null and b is not null and exists(
  select 1 from public.dm_blocks d where
   (d.blocker_id=a and d.blocked_id=b) or (d.blocker_id=b and d.blocked_id=a))
$$;
create or replace function member_safety_private.visible_member(target uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and
  (target is null or target=auth.uid() or not member_safety_private.pair_blocked(auth.uid(),target))
$$;
create or replace function member_safety_private.lock_pair(a uuid,b uuid)
returns void language plpgsql volatile set search_path='' as $$
begin
 if a is not null and b is not null and a<>b then
  -- Same symmetric advisory key as the existing dm_start_conversation RPC.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
   least(a::text,b::text)||':'||greatest(a::text,b::text),0));
 end if;
end $$;
create or replace function member_safety_private.assert_pair(a uuid,b uuid)
returns void language plpgsql volatile security definer set search_path='' as $$
begin
 perform member_safety_private.lock_pair(a,b);
 if member_safety_private.pair_blocked(a,b) then
  raise exception 'Member interaction unavailable' using errcode='42501';
 end if;
end $$;

create or replace function member_safety_private.lock_block()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then
  perform member_safety_private.lock_pair(old.blocker_id,old.blocked_id);
  return old;
 end if;
 if auth.uid() is not null and auth.uid()<>new.blocker_id then
  raise exception 'Block ownership required' using errcode='42501';
 end if;
 perform member_safety_private.lock_pair(new.blocker_id,new.blocked_id);
 return new;
end $$;
create or replace function member_safety_private.finish_block()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 -- The INSERT's existing owner RLS has already passed. Break both follow edges
 -- atomically. Unblocking never restores a previous relationship.
 delete from public.profile_follows f where
  (f.follower_id=new.blocker_id and f.following_id=new.blocked_id) or
  (f.follower_id=new.blocked_id and f.following_id=new.blocker_id);
 update public.dm_calls c set status='ended',ended_at=clock_timestamp()
 where c.status in ('ringing','accepted') and
  ((c.caller_id=new.blocker_id and c.callee_id=new.blocked_id) or
   (c.caller_id=new.blocked_id and c.callee_id=new.blocker_id));
 -- No block notification. History and evidence remain intact.
 return new;
end $$;
create or replace function member_safety_private.guard_follow()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform member_safety_private.assert_pair(new.follower_id,new.following_id);
 return new;
end $$;
create or replace function member_safety_private.guard_direct_participant()
returns trigger language plpgsql security definer set search_path='' as $$
declare peer uuid;
begin
 for peer in select p.user_id from public.dm_participants p
  where p.conversation_id=new.conversation_id and p.user_id<>new.user_id
  order by pg_catalog.hashtextextended(least(p.user_id::text,new.user_id::text)||':'||greatest(p.user_id::text,new.user_id::text),0)
 loop
  perform member_safety_private.assert_pair(new.user_id,peer);
 end loop;
 return new;
end $$;
create or replace function member_safety_private.guard_direct_message()
returns trigger language plpgsql security definer set search_path='' as $$
declare peer uuid;
begin
 for peer in select p.user_id from public.dm_participants p
  where p.conversation_id=new.conversation_id and p.user_id<>new.sender_id
  order by pg_catalog.hashtextextended(least(p.user_id::text,new.sender_id::text)||':'||greatest(p.user_id::text,new.sender_id::text),0)
 loop
  perform member_safety_private.assert_pair(new.sender_id,peer);
 end loop;
 return new;
end $$;
create or replace function member_safety_private.guard_call()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status in ('ringing','accepted') then
  perform member_safety_private.assert_pair(new.caller_id,new.callee_id);
 end if;
 return new;
end $$;
create or replace function member_safety_private.guard_notification()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if member_safety_private.pair_blocked(new.actor_id,new.recipient_id) then
  return null;
 end if;
 return new;
end $$;

drop trigger if exists member_safety_lock_block on public.dm_blocks;
create trigger member_safety_lock_block before insert or delete on public.dm_blocks
 for each row execute function member_safety_private.lock_block();
drop trigger if exists member_safety_finish_block on public.dm_blocks;
create trigger member_safety_finish_block after insert on public.dm_blocks
 for each row execute function member_safety_private.finish_block();
drop trigger if exists member_safety_guard_follow on public.profile_follows;
create trigger member_safety_guard_follow before insert or update of follower_id,following_id on public.profile_follows
 for each row execute function member_safety_private.guard_follow();
drop trigger if exists member_safety_guard_direct_participant on public.dm_participants;
create trigger member_safety_guard_direct_participant before insert on public.dm_participants
 for each row execute function member_safety_private.guard_direct_participant();
drop trigger if exists member_safety_guard_direct_message on public.dm_messages;
create trigger member_safety_guard_direct_message before insert on public.dm_messages
 for each row execute function member_safety_private.guard_direct_message();
drop trigger if exists member_safety_guard_call on public.dm_calls;
create trigger member_safety_guard_call before insert or update of status,caller_id,callee_id on public.dm_calls
 for each row execute function member_safety_private.guard_call();
drop trigger if exists member_safety_guard_notification on public.notifications;
create trigger member_safety_guard_notification before insert on public.notifications
 for each row execute function member_safety_private.guard_notification();

-- Existing DM blocks become platform blocks as an explicit rollout decision.
-- Only mutual follow edges for blocked pairs are removed; no posts or messages.
delete from public.profile_follows f using public.dm_blocks b
 where (f.follower_id=b.blocker_id and f.following_id=b.blocked_id)
    or (f.follower_id=b.blocked_id and f.following_id=b.blocker_id);
update public.dm_calls c set status='ended',ended_at=clock_timestamp()
 where c.status in ('ringing','accepted') and exists (
  select 1 from public.dm_blocks b where
   (c.caller_id=b.blocker_id and c.callee_id=b.blocked_id) or
   (c.caller_id=b.blocked_id and c.callee_id=b.blocker_id));

-- Parent validation for replies avoids recursive self-table RLS.
create or replace function member_safety_private.ummah_reply_allowed(parent uuid,post uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (parent is null or exists(
  select 1 from public.ummah_post_comments c
  where c.id=parent and c.post_id=post and member_safety_private.visible_member(c.author_id)))
$$;
create or replace function member_safety_private.group_reply_allowed(parent uuid,room uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and public.dm_is_group_member(room)
  and (parent is null or exists(select 1 from public.dm_group_messages m
   where m.id=parent and m.group_id=room and member_safety_private.visible_member(m.sender_id)))
$$;
create or replace function member_safety_private.path_member_visible(path text,part integer)
returns boolean language sql stable set search_path='' as $$
 select case when split_part(path,'/',part) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  then member_safety_private.visible_member(split_part(path,'/',part)::uuid) else false end
$$;
create or replace function member_safety_private.can_upload_dm(path text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(
  select 1 from public.dm_participants me
   where me.user_id=auth.uid() and me.conversation_id::text=split_part(path,'/',1))
  and not exists(select 1 from public.dm_participants peer
   where peer.conversation_id::text=split_part(path,'/',1) and
    peer.user_id<>auth.uid() and member_safety_private.pair_blocked(auth.uid(),peer.user_id))
$$;

-- Only the blocker can obtain the names of members in their own private list.
-- Public wrapper is SECURITY INVOKER; the definer lives in a non-exposed schema.
create or replace function member_safety_private.own_blocks()
returns table(blocked_id uuid,display_name text,blocked_at timestamptz)
language sql stable security definer set search_path='' as $$
 select b.blocked_id,left(coalesce(nullif(trim(p.display_name),''),'1Muslim member'),100),b.created_at
 from public.dm_blocks b left join public.profiles p on p.id=b.blocked_id
 where auth.uid() is not null and b.blocker_id=auth.uid()
 order by b.created_at desc,b.blocked_id
$$;
create or replace function public.member_blocked_list()
returns table(blocked_id uuid,display_name text,blocked_at timestamptz)
language sql stable security invoker set search_path='' as $$
 select * from member_safety_private.own_blocks()
$$;
create or replace function public.member_blocking_version()
returns integer language sql stable security invoker set search_path='' as $$
 select case when auth.uid() is not null then 1 else null end
$$;


-- Keep the existing RPC contract for caller-relative DM checks. The old function
-- allowed any authenticated account to probe arbitrary third-party block pairs.
-- The scheduled outbox runs under the postgres-owned definer with no JWT.
create or replace function public.dm_can_contact(a uuid,b uuid)
returns boolean language plpgsql stable security invoker set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if a is null or b is null then return false;end if;
 if me=a then return member_safety_private.visible_member(b);end if;
 if me=b then return member_safety_private.visible_member(a);end if;
 if me is null and current_user='postgres' then
  return not member_safety_private.pair_blocked(a,b);
 end if;
 return false;
end $$;
revoke all on function public.dm_can_contact(uuid,uuid) from public,anon;
grant execute on function public.dm_can_contact(uuid,uuid) to authenticated;

-- Do not let an authenticated member invite someone who blocked them into a
-- new group through the existing privileged group-creation RPC.
-- Other members can still participate in a mutually shared group; messages and
-- targeted replies remain viewer-filtered, without destroying group history.
create or replace function member_safety_private.guard_group_invite()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and auth.uid()<>new.user_id then
  perform member_safety_private.assert_pair(auth.uid(),new.user_id);
 end if;
 return new;
end $$;
drop trigger if exists member_safety_guard_group_invite on public.dm_group_members;
create trigger member_safety_guard_group_invite before insert on public.dm_group_members
 for each row execute function member_safety_private.guard_group_invite();

revoke all on all functions in schema member_safety_private from public, anon, authenticated;
grant execute on function member_safety_private.visible_member(uuid),
 member_safety_private.ummah_reply_allowed(uuid,uuid),
 member_safety_private.group_reply_allowed(uuid,uuid),
 member_safety_private.path_member_visible(text,integer),
 member_safety_private.can_upload_dm(text),
 member_safety_private.own_blocks() to authenticated;
revoke all on function public.member_blocked_list(),public.member_blocking_version() from public,anon,authenticated;
grant execute on function public.member_blocked_list(),public.member_blocking_version() to authenticated;

-- Restrictive policies AND with existing permissive ownership/community policies;
-- they never grant access that was previously denied. Anonymous public feed
-- policies remain unchanged. The authenticated viewer cannot evade via direct
-- PostgREST, guessed IDs, old bookmarks or a client-only filter.
drop policy if exists member_safety_read on public.profiles;
create policy member_safety_read on public.profiles as restrictive for select to authenticated using (member_safety_private.visible_member(id));
drop policy if exists member_safety_read on public.posts;
create policy member_safety_read on public.posts as restrictive for select to authenticated using (member_safety_private.visible_member(user_id));
drop policy if exists member_safety_read on public.ummah_feed_posts;
create policy member_safety_read on public.ummah_feed_posts as restrictive for select to authenticated using (member_safety_private.visible_member(author_id));
drop policy if exists member_safety_read on public.community_posts;
create policy member_safety_read on public.community_posts as restrictive for select to authenticated using (member_safety_private.visible_member(author_id));
drop policy if exists member_safety_read on public.dm_group_members;
create policy member_safety_read on public.dm_group_members as restrictive for select to authenticated using (member_safety_private.visible_member(user_id));
drop policy if exists member_safety_read on public.dm_group_messages;
create policy member_safety_read on public.dm_group_messages as restrictive for select to authenticated using (member_safety_private.visible_member(sender_id));
drop policy if exists member_safety_read on public.notifications;
create policy member_safety_read on public.notifications as restrictive for select to authenticated using (member_safety_private.visible_member(actor_id));
drop policy if exists member_safety_read on public.profile_follows;
create policy member_safety_read on public.profile_follows as restrictive for select to authenticated using (member_safety_private.visible_member(follower_id) and member_safety_private.visible_member(following_id));
drop policy if exists member_safety_follow on public.profile_follows;
create policy member_safety_follow on public.profile_follows as restrictive for insert to authenticated with check (member_safety_private.visible_member(following_id));
drop policy if exists member_safety_read on public.comments;
create policy member_safety_read on public.comments as restrictive for select to authenticated using (member_safety_private.visible_member(user_id) and exists(select 1 from public.posts p where p.id=comments.post_id));
drop policy if exists member_safety_interact on public.comments;
create policy member_safety_interact on public.comments as restrictive for insert to authenticated with check (member_safety_private.visible_member(user_id) and exists(select 1 from public.posts p where p.id=comments.post_id));
drop policy if exists member_safety_edit on public.comments;
create policy member_safety_edit on public.comments as restrictive for update to authenticated using (member_safety_private.visible_member(user_id) and exists(select 1 from public.posts p where p.id=comments.post_id)) with check (member_safety_private.visible_member(user_id) and exists(select 1 from public.posts p where p.id=comments.post_id));
drop policy if exists member_safety_read on public.post_likes;
create policy member_safety_read on public.post_likes as restrictive for select to authenticated using (member_safety_private.visible_member(user_id) and exists(select 1 from public.posts p where p.id=post_likes.post_id));
drop policy if exists member_safety_interact on public.post_likes;
create policy member_safety_interact on public.post_likes as restrictive for insert to authenticated with check (member_safety_private.visible_member(user_id) and exists(select 1 from public.posts p where p.id=post_likes.post_id));
drop policy if exists member_safety_read on public.ummah_post_comments;
create policy member_safety_read on public.ummah_post_comments as restrictive for select to authenticated using (member_safety_private.visible_member(author_id) and exists(select 1 from public.ummah_feed_posts p where p.id=ummah_post_comments.post_id));
drop policy if exists member_safety_interact on public.ummah_post_comments;
create policy member_safety_interact on public.ummah_post_comments as restrictive for insert to authenticated with check (member_safety_private.visible_member(author_id) and exists(select 1 from public.ummah_feed_posts p where p.id=ummah_post_comments.post_id) and member_safety_private.ummah_reply_allowed(parent_id,post_id));
drop policy if exists member_safety_read on public.ummah_post_likes;
create policy member_safety_read on public.ummah_post_likes as restrictive for select to authenticated using (member_safety_private.visible_member(user_id) and exists(select 1 from public.ummah_feed_posts p where p.id=ummah_post_likes.post_id));
drop policy if exists member_safety_interact on public.ummah_post_likes;
create policy member_safety_interact on public.ummah_post_likes as restrictive for insert to authenticated with check (member_safety_private.visible_member(user_id) and exists(select 1 from public.ummah_feed_posts p where p.id=ummah_post_likes.post_id));
drop policy if exists member_safety_read on public.ummah_post_reactions;
create policy member_safety_read on public.ummah_post_reactions as restrictive for select to authenticated using (member_safety_private.visible_member(user_id) and exists(select 1 from public.ummah_feed_posts p where p.id=ummah_post_reactions.post_id));
drop policy if exists member_safety_interact on public.ummah_post_reactions;
create policy member_safety_interact on public.ummah_post_reactions as restrictive for insert to authenticated with check (member_safety_private.visible_member(user_id) and exists(select 1 from public.ummah_feed_posts p where p.id=ummah_post_reactions.post_id));
drop policy if exists member_safety_read on public.ummah_post_shares;
create policy member_safety_read on public.ummah_post_shares as restrictive for select to authenticated using (member_safety_private.visible_member(user_id) and exists(select 1 from public.ummah_feed_posts p where p.id=ummah_post_shares.post_id));
drop policy if exists member_safety_interact on public.ummah_post_shares;
create policy member_safety_interact on public.ummah_post_shares as restrictive for insert to authenticated with check (member_safety_private.visible_member(user_id) and exists(select 1 from public.ummah_feed_posts p where p.id=ummah_post_shares.post_id));
drop policy if exists member_safety_read on public.ummah_comment_likes;
create policy member_safety_read on public.ummah_comment_likes as restrictive for select to authenticated using (member_safety_private.visible_member(user_id) and exists(select 1 from public.ummah_post_comments p where p.id=ummah_comment_likes.comment_id));
drop policy if exists member_safety_interact on public.ummah_comment_likes;
create policy member_safety_interact on public.ummah_comment_likes as restrictive for insert to authenticated with check (member_safety_private.visible_member(user_id) and exists(select 1 from public.ummah_post_comments p where p.id=ummah_comment_likes.comment_id));
drop policy if exists member_safety_read on public.ummah_comment_dislikes;
create policy member_safety_read on public.ummah_comment_dislikes as restrictive for select to authenticated using (member_safety_private.visible_member(user_id) and exists(select 1 from public.ummah_post_comments p where p.id=ummah_comment_dislikes.comment_id));
drop policy if exists member_safety_interact on public.ummah_comment_dislikes;
create policy member_safety_interact on public.ummah_comment_dislikes as restrictive for insert to authenticated with check (member_safety_private.visible_member(user_id) and exists(select 1 from public.ummah_post_comments p where p.id=ummah_comment_dislikes.comment_id));
drop policy if exists member_safety_read on public.post_media;
create policy member_safety_read on public.post_media as restrictive for select to authenticated using (member_safety_private.visible_member(user_id) and (post_id is null or exists(select 1 from public.posts p where p.id=post_media.post_id)) and (community_post_id is null or exists(select 1 from public.ummah_feed_posts p where p.id=post_media.community_post_id)));
drop policy if exists member_safety_interact on public.post_media;
create policy member_safety_interact on public.post_media as restrictive for insert to authenticated with check (member_safety_private.visible_member(user_id) and (post_id is null or exists(select 1 from public.posts p where p.id=post_media.post_id)) and (community_post_id is null or exists(select 1 from public.ummah_feed_posts p where p.id=post_media.community_post_id)));
drop policy if exists member_safety_reply on public.dm_group_messages;
create policy member_safety_reply on public.dm_group_messages as restrictive for insert to authenticated with check (member_safety_private.group_reply_allowed(reply_to,group_id));
drop policy if exists member_safety_read on storage.objects;
create policy member_safety_read on storage.objects as restrictive for select to authenticated using ((case when bucket_id='community-media' then member_safety_private.path_member_visible(name,1) when bucket_id='dm-group-attachments' then member_safety_private.path_member_visible(name,2) else true end));
drop policy if exists member_safety_dm_upload on storage.objects;
create policy member_safety_dm_upload on storage.objects as restrictive for insert to authenticated with check ((bucket_id<>'dm-attachments' or member_safety_private.can_upload_dm(name)));
notify pgrst, 'reload schema';
commit;
