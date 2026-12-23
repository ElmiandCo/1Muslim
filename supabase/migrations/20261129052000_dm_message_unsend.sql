-- Allow a sender to retract their own delivered direct message from 1Muslim.
-- This cannot undo anything already seen outside the app (e.g. screenshots).
create or replace function public.dm_unsend_own_message(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare updated uuid;
begin
 if auth.uid() is null then return false; end if;
 update public.dm_messages set deleted_at=clock_timestamp()
 where id=p_id and sender_id=auth.uid() and deleted_at is null
 returning id into updated;
 return updated is not null;
end $$;
revoke all on function public.dm_unsend_own_message(uuid) from public,anon;
grant execute on function public.dm_unsend_own_message(uuid) to authenticated;
