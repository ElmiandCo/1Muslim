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

-- Durable registration for the shot/export Storage writers. SCHEMA REVIEW ONLY.
-- Every actual writer must acquire a ticket before starting external upload and
-- settle only after a definitively completed transport. No expiry/reclaim by
-- wall clock: timeout or process death is not proof an upload cannot land later.
-- This tracks registered Storage writers ONLY, not upstream Atlas operations.
create table public.stories_pilot_media_writes (
 write_id uuid primary key,
 owner_id uuid not null,
 job_id uuid not null references public.stories_pilot_jobs(id),
 revision integer not null check(revision>=0),
 started_at timestamptz not null default clock_timestamp(),
 settled_at timestamptz
);
alter table public.stories_pilot_media_writes enable row level security;
revoke all on public.stories_pilot_media_writes from public,anon,authenticated,service_role;

create function public.stories_pilot_media_write_begin(
 p_owner uuid,p_job uuid,p_revision integer,p_reference jsonb,p_write uuid
) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_owner is null or p_job is null or p_write is null or p_revision is null or p_revision<0 then return false; end if;
 -- Same budget -> job lock order as account quarantine. Expired spending
 -- permission alone does not prohibit storing already-paid approved media.
 perform 1 from public.stories_pilot_budget where singleton and owner_id=p_owner for update;
 if not found then return false; end if;
 perform 1 from public.stories_pilot_jobs where id=p_job and owner_id=p_owner and revision=p_revision for update;
 if not found then return false; end if;
 if exists(select 1 from public.stories_pilot_erasure_queue where owner_id=p_owner)
 or not exists(select 1 from auth.users where id=p_owner)
 or public.stories_pilot_authorize_media(p_owner,p_job,p_revision,p_reference) is distinct from true
 then return false; end if;
 insert into public.stories_pilot_media_writes(write_id,owner_id,job_id,revision)
 values(p_write,p_owner,p_job,p_revision) on conflict(write_id) do nothing;
 -- Never replay an already registered operation.
 return found;
end; $$;

-- Trusted caller only. May settle a known-finished transport after cancellation
-- or deletion. Ambiguous network errors MUST leave the ticket open.
create function public.stories_pilot_media_write_settle(
 p_owner uuid,p_job uuid,p_revision integer,p_write uuid
) returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.stories_pilot_media_writes set settled_at=coalesce(settled_at,clock_timestamp())
 where write_id=p_write and owner_id=p_owner and job_id=p_job and revision=p_revision;
 return found;
end; $$;

-- Not an erasure approval. False until quarantine exists and all registered
-- writes have definitively settled. Not sufficient until every writer is wired
-- and independently verified, upstream requests/inputs are reconciled, and a
-- complete Storage inventory/removal plus late-write verification succeeds.
create function public.stories_pilot_erasure_registered_writers_idle(p_owner uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.stories_pilot_erasure_queue where owner_id=p_owner)
 and not exists(select 1 from public.stories_pilot_media_writes where owner_id=p_owner and settled_at is null);
$$;
revoke all on function public.stories_pilot_media_write_begin(uuid,uuid,integer,jsonb,uuid),
 public.stories_pilot_media_write_settle(uuid,uuid,integer,uuid),
 public.stories_pilot_erasure_registered_writers_idle(uuid) from public,anon,authenticated;
grant execute on function public.stories_pilot_media_write_begin(uuid,uuid,integer,jsonb,uuid),
 public.stories_pilot_media_write_settle(uuid,uuid,integer,uuid),
 public.stories_pilot_erasure_registered_writers_idle(uuid) to service_role;
