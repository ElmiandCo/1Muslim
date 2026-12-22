-- SCHEMA REVIEW ONLY. Install after all five pilot definitions and independent review.
-- First half of account erasure: atomic quarantine + durable cleanup request.
-- A separate trusted cleanup consumer must drain provider receipts and remove actual
-- private storage objects via the Storage API, including late uploads, before final
-- row erasure. Do not enable the pilot or apply this schema before that is verified.
-- Do not delete storage.objects via SQL; that orphans the underlying bytes.
create table public.stories_pilot_erasure_queue (
 owner_id uuid primary key,
 requested_at timestamptz not null default clock_timestamp()
);
alter table public.stories_pilot_erasure_queue enable row level security;
revoke all on public.stories_pilot_erasure_queue from public,anon,authenticated,service_role;

create function public.stories_pilot_quarantine_deleted_owner()
returns trigger language plpgsql security definer set search_path='' as $$
declare matching_budget boolean;
begin
 -- Match reserve/CAS/journal lock order: singleton budget, then owner jobs.
 -- Disable the lease without returning any reserved cents or changing the cap.
 update public.stories_pilot_budget set enabled=false where owner_id=old.id;
 matching_budget:=found;
 if not matching_budget and not exists(
   select 1 from public.stories_pilot_jobs where owner_id=old.id
 ) then return old; end if;
 insert into public.stories_pilot_erasure_queue(owner_id) values(old.id)
 on conflict(owner_id) do nothing;
 -- Fail closed even for internal media readers that check only the current job.
 update public.stories_pilot_jobs
 set revision=revision+1,
     state=jsonb_set(jsonb_set(state,'{cancelled}','true'::jsonb),
                     '{revision}',to_jsonb(revision+1))
 where owner_id=old.id and state->'cancelled' is distinct from 'true'::jsonb;
 update public.stories_pilot_submission_grants set revoked_at=clock_timestamp()
 where owner_id=old.id and revoked_at is null;
 -- Keep operation receipts and conservative reservations until verified cleanup.
 -- This transaction does not promise provider cancellation, refund or object deletion.
 return old;
end; $$;
revoke all on function public.stories_pilot_quarantine_deleted_owner()
 from public,anon,authenticated,service_role;
create trigger stories_pilot_quarantine_on_account_delete
 before delete on auth.users for each row
 execute function public.stories_pilot_quarantine_deleted_owner();
