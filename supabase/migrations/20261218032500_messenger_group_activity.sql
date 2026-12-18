-- #2193: exact group inbox summaries, not a global capped message scan.
-- Draft: apply only after isolated database review and history-cutoff migration.
begin;
create function public.messenger_my_group_activity()
returns table(group_id uuid, activity_at timestamptz, unread_count bigint)
language sql stable security invoker set search_path='' as $$
 select gm.group_id, a.activity_at, a.unread_count
 from public.dm_group_members gm
 left join public.messenger_my_inbox_state() s
   on s.thread_kind='group' and s.thread_id=gm.group_id
 cross join lateral (
   select max(m.created_at) as activity_at,
     count(*) filter (where m.sender_id<>(select auth.uid())
       and m.created_at>greatest(gm.joined_at,
         coalesce(s.read_at,'-infinity'::timestamptz),
         coalesce(s.history_hidden_before,'-infinity'::timestamptz))) as unread_count
   from public.dm_group_messages m
   where m.group_id=gm.group_id
 ) a
 where gm.user_id=(select auth.uid())
$$;
revoke all on function public.messenger_my_group_activity() from public,anon,authenticated;
grant execute on function public.messenger_my_group_activity() to authenticated;
commit;
