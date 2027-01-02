-- SCHEMA REVIEW ONLY: depends on stories-pilot-jobs.sql; do not apply before security review.
-- Durable receipt journal, no user grants, no prompts, images, URLs, or credentials.
create table public.stories_pilot_journal (
 job_id uuid not null references public.stories_pilot_jobs(id),
 owner_id uuid not null,
 shot integer not null check(shot in (0,1)),
 attempt_id text not null check(attempt_id ~ '^[A-Za-z0-9_-]{1,160}$'),
 phase text not null default 'begun' check(phase in ('begun','accepted','uncertain')),
 operation text unique check(operation ~ '^[A-Za-z0-9_-]{1,160}$'),
 created_at timestamptz not null default now(),
 recorded_at timestamptz,
 primary key(job_id,attempt_id),
 check((phase='accepted')=(operation is not null)),
 check((phase='begun')=(recorded_at is null))
);
alter table public.stories_pilot_journal enable row level security;
revoke all on public.stories_pilot_journal from public,anon,authenticated,service_role;

-- Lock ordering matches reserve/CAS. An attempt can begin only once and only
-- while the current owner lease is active and the exact claimed shot is submitting.
create function public.stories_pilot_journal_begin(p_job uuid,p_owner uuid,p_shot integer,p_attempt text)
returns boolean language plpgsql security definer set search_path='' as $$
declare b public.stories_pilot_budget%rowtype; j public.stories_pilot_jobs%rowtype; a jsonb;
begin
 if p_job is null or p_owner is null or p_shot is null or p_shot not in (0,1)
 or coalesce(p_attempt,'') !~ '^[A-Za-z0-9_-]{1,160}$' then return false; end if;
 select * into b from public.stories_pilot_budget where singleton for update;
 if not found or b.owner_id is distinct from p_owner or not b.enabled or b.expires_at<=clock_timestamp() then return false; end if;
 select * into j from public.stories_pilot_jobs where id=p_job and owner_id=p_owner for update;
 if not found or (j.state->>'cancelled')::boolean is distinct from false then return false; end if;
 a:=j.state->'shots'->p_shot->'attempt';
 if a->>'id' is distinct from p_attempt or a->>'phase' is distinct from 'submitting' then return false; end if;
 insert into public.stories_pilot_journal(job_id,owner_id,shot,attempt_id)
 values(p_job,p_owner,p_shot,p_attempt) on conflict(job_id,attempt_id) do nothing;
 return found;
end; $$;

-- Recording a receipt never spends. Permit late receipts after cancellation or
-- lease expiry. Identical re-record is idempotent; conflicting data is rejected.
create function public.stories_pilot_journal_record(p_job uuid,p_owner uuid,p_shot integer,p_attempt text,p_operation text)
returns boolean language plpgsql security definer set search_path='' as $$
declare j public.stories_pilot_journal%rowtype; target_phase text;
begin
 if p_job is null or p_owner is null or p_shot is null or p_shot not in (0,1)
 or coalesce(p_attempt,'') !~ '^[A-Za-z0-9_-]{1,160}$'
 or (p_operation is not null and p_operation !~ '^[A-Za-z0-9_-]{1,160}$') then return false; end if;
 select * into j from public.stories_pilot_journal where job_id=p_job and attempt_id=p_attempt and owner_id=p_owner and shot=p_shot for update;
 if not found then return false; end if;
 target_phase:=case when p_operation is null then 'uncertain' else 'accepted' end;
 if j.phase<>'begun' then return j.phase=target_phase and j.operation is not distinct from p_operation; end if;
 update public.stories_pilot_journal set phase=target_phase,operation=p_operation,recorded_at=clock_timestamp()
 where job_id=p_job and attempt_id=p_attempt;
 return true;
exception when unique_violation then return false;
end; $$;
revoke all on function public.stories_pilot_journal_begin(uuid,uuid,integer,text) from public,anon,authenticated;
revoke all on function public.stories_pilot_journal_record(uuid,uuid,integer,text,text) from public,anon,authenticated;
grant execute on function public.stories_pilot_journal_begin(uuid,uuid,integer,text) to service_role;
grant execute on function public.stories_pilot_journal_record(uuid,uuid,integer,text,text) to service_role;
-- Review: real concurrent begin/record, cross-owner rejection, late receipts,
-- duplicate operation, revoked/expired lease, crash between provider acceptance
-- and receipt persistence (uncertain, no replay), and restricted recovery access.
-- This does not guarantee remote cancellation or recover an unreturned operation ID.

-- Recovery reads only the exact owner/job/shot/attempt receipt, never lists operations.
create function public.stories_pilot_journal_read(p_job uuid,p_owner uuid,p_shot integer,p_attempt text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('phase',j.phase,'operation',j.operation)
 from public.stories_pilot_journal j
 where j.job_id=p_job and j.owner_id=p_owner and j.shot=p_shot and j.attempt_id=p_attempt;
$$;
revoke all on function public.stories_pilot_journal_read(uuid,uuid,integer,text) from public,anon,authenticated;
grant execute on function public.stories_pilot_journal_read(uuid,uuid,integer,text) to service_role;

-- Separate input-upload exposure state. No temporary URLs, credentials or
-- image bytes in these records. Fingerprints identify observed receipts for
-- comparison, but cannot locate/delete a remote upload. Provider-specific
-- per-upload reconciliation and retention evidence remain mandatory.
alter table public.stories_pilot_journal
 add column upload_phase text check(upload_phase in ('begun','uploaded','uncertain')),
 add column upload_digest text check(upload_digest ~ '^[a-f0-9]{64}$'),
 add column upload_started_at timestamptz,
 add column upload_recorded_at timestamptz,
 add check((upload_phase is null)=(upload_started_at is null)),
 add check(coalesce(upload_phase='uploaded',false)=(upload_digest is not null)),
 add check(coalesce(upload_phase in ('uploaded','uncertain'),false)=(upload_recorded_at is not null));

-- Match reserve/CAS lock ordering, admit one upload only for the current
-- exact claimed attempt and durable live grant. No accounting mutation.
create function public.stories_pilot_upload_begin(p_job uuid,p_owner uuid,p_shot integer,p_attempt text)
returns boolean language plpgsql security definer set search_path='' as $$
declare b public.stories_pilot_budget%rowtype; j public.stories_pilot_jobs%rowtype;
begin
 if p_job is null or p_owner is null or p_shot is null or p_shot not in (0,1)
 or coalesce(p_attempt,'') !~ '^[A-Za-z0-9_-]{1,160}$' then return false; end if;
 select * into b from public.stories_pilot_budget where singleton for update;
 if not found or b.owner_id is distinct from p_owner or not b.enabled or b.expires_at<=clock_timestamp() then return false; end if;
 select * into j from public.stories_pilot_jobs where id=p_job and owner_id=p_owner for update;
 if not found or not public.stories_pilot_authorize_submission(p_owner,p_job,p_shot,p_attempt,j.state->'reference',j.committed_cents) then return false; end if;
 update public.stories_pilot_journal set upload_phase='begun',upload_started_at=clock_timestamp()
 where job_id=p_job and owner_id=p_owner and shot=p_shot and attempt_id=p_attempt
 and phase='begun' and upload_phase is null;
 return found;
end; $$;

-- Accept late input receipts after cancellation or revocation. The existing
-- ticket is the owner/attempt binding. Identical repeats are idempotent;
-- an uncertain result cannot overwrite observed success or reopen admission.
create function public.stories_pilot_upload_record(p_job uuid,p_owner uuid,p_shot integer,p_attempt text,p_digest text)
returns boolean language plpgsql security definer set search_path='' as $$
declare k public.stories_pilot_journal%rowtype; target_phase text;
begin
 if p_job is null or p_owner is null or p_shot is null or p_shot not in (0,1)
 or coalesce(p_attempt,'') !~ '^[A-Za-z0-9_-]{1,160}$'
 or (p_digest is not null and p_digest !~ '^[a-f0-9]{64}$') then return false; end if;
 select * into k from public.stories_pilot_journal
 where job_id=p_job and owner_id=p_owner and shot=p_shot and attempt_id=p_attempt for update;
 if not found or k.upload_phase is null then return false; end if;
 target_phase:=case when p_digest is null then 'uncertain' else 'uploaded' end;
 if k.upload_phase<>'begun' then return k.upload_phase=target_phase and k.upload_digest is not distinct from p_digest; end if;
 update public.stories_pilot_journal set upload_phase=target_phase,upload_digest=p_digest,upload_recorded_at=clock_timestamp()
 where job_id=p_job and attempt_id=p_attempt;
 return true;
end; $$;
revoke all on function public.stories_pilot_upload_begin(uuid,uuid,integer,text) from public,anon,authenticated,service_role;
revoke all on function public.stories_pilot_upload_record(uuid,uuid,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.stories_pilot_upload_begin(uuid,uuid,integer,text) to service_role;
grant execute on function public.stories_pilot_upload_record(uuid,uuid,integer,text,text) to service_role;
