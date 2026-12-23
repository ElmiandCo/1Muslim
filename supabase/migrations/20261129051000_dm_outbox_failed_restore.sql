-- A failed queued send must be recoverable into the composer, too.
-- No delivery occurs: the function only cancels pending/failed outbox rows.
create or replace function public.dm_cancel_delayed_message(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare canceled uuid;
begin
 update public.dm_delayed_outbox set status='canceled',updated_at=clock_timestamp()
 where id=p_id and sender_id=auth.uid() and status in ('pending','failed')
 returning id into canceled;
 return canceled is not null;
end $$;
revoke all on function public.dm_cancel_delayed_message(uuid) from public,anon;
grant execute on function public.dm_cancel_delayed_message(uuid) to authenticated;
