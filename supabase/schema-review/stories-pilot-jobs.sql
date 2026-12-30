-- SCHEMA REVIEW ONLY: do not apply without independent migration/security review.
-- No grant is seeded. One explicitly approved owner, synthetic-only pilot, no auto-replenishment.
-- All monetary values are integer cents of worst-case exposure, not invoice totals.
create table public.stories_pilot_budget (
 singleton boolean primary key default true check(singleton),
 owner_id uuid not null,
 cap_cents integer not null check(cap_cents between 1 and 500),
 reserved_cents integer not null default 0 check(reserved_cents between 0 and cap_cents),
 enabled boolean not null default false,
 expires_at timestamptz not null
);
create table public.stories_pilot_jobs (
 id uuid primary key,
 owner_id uuid not null,
 revision integer not null default 0 check(revision >= 0),
 reserved_cents integer not null check(reserved_cents between 220 and 250),
 committed_cents integer not null default 0 check(committed_cents between 0 and reserved_cents),
 state jsonb not null check(jsonb_typeof(state)='object'),
 created_at timestamptz not null default now()
);
alter table public.stories_pilot_budget enable row level security;
alter table public.stories_pilot_jobs enable row level security;
revoke all on public.stories_pilot_budget, public.stories_pilot_jobs from public,anon,authenticated,service_role;
grant select on public.stories_pilot_jobs to service_role;

-- The trusted server first verifies signed-in identity, synthetic-only consent and the owned
-- approved portrait version/hash. The singleton lock serializes the lifetime reservation.
-- Idempotent repeat: never reset existing state and never reserve again for the same job.
create function public.stories_pilot_reserve(p_id uuid,p_owner uuid,p_reference jsonb,p_first integer,p_second integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare budget public.stories_pilot_budget%rowtype; existing public.stories_pilot_jobs%rowtype;
 cost integer; initial_state jsonb;
begin
 if p_id is null or p_owner is null or p_first is null or p_second is null
 or p_first not between 2 and 10 or p_second not between 2 and 10 or p_first+p_second<>15
 or jsonb_typeof(p_reference) is distinct from 'object'
 or coalesce(p_reference->>'characterId','') !~ '^[a-zA-Z0-9-]{1,80}$'
 or p_reference->>'characterId'='self'
 or coalesce(p_reference->>'version','') !~ '^[a-fA-F0-9-]{36}$'
 or coalesce(p_reference->>'sha256','') !~ '^[a-f0-9]{64}$'
 or (p_reference - array['characterId','version','sha256']) <> '{}'::jsonb
 then return null; end if;
 select * into budget from public.stories_pilot_budget where singleton for update;
 if not found or budget.owner_id<>p_owner then return null; end if;
 select * into existing from public.stories_pilot_jobs where id=p_id;
 if found then
   if existing.owner_id=p_owner and existing.state->'reference'=p_reference
   and (existing.state->'shots'->0->>'seconds')::integer=p_first
   and (existing.state->'shots'->1->>'seconds')::integer=p_second then return existing.state; end if;
   return null;
 end if;
 cost := (15+greatest(p_first,p_second))*10;
 if not budget.enabled or budget.expires_at<=clock_timestamp() or budget.reserved_cents+cost>budget.cap_cents then return null; end if;
 initial_state := jsonb_build_object('id',p_id,'ownerId',p_owner,'reference',p_reference,'revision',0,
 'reservedCents',cost,'committedCents',0,'cancelled',false,'replacementUsed',false,
 'shots',jsonb_build_array(jsonb_build_object('seconds',p_first,'assetId',null,'assetSha256',null,'attempt',null),
 jsonb_build_object('seconds',p_second,'assetId',null,'assetSha256',null,'attempt',null)));
 insert into public.stories_pilot_jobs(id,owner_id,reserved_cents,state) values(p_id,p_owner,cost,initial_state);
 update public.stories_pilot_budget set reserved_cents=reserved_cents+cost where singleton;
 return initial_state;
end; $$;

-- The state-machine module is the trusted caller. The database independently checks
-- the lease, immutable identity, monotonic expenditure and authorization for new spend.
-- Revocation blocks new claims, but permits zero-cost reconciliation/cancellation.
create function public.stories_pilot_cas(p_id uuid,p_owner uuid,p_revision integer,p_next jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare budget public.stories_pilot_budget%rowtype; current_job public.stories_pilot_jobs%rowtype;
 next_cost integer;
begin
 select * into budget from public.stories_pilot_budget where singleton for update;
 if not found or budget.owner_id is distinct from p_owner then return false; end if;
 select * into current_job from public.stories_pilot_jobs where id=p_id and owner_id=p_owner for update;
 if not found or current_job.revision is distinct from p_revision then return false; end if;
 if jsonb_typeof(p_next) is distinct from 'object'
 or (p_next - array['revision','committedCents','cancelled','replacementUsed','shots']) is distinct from
 (current_job.state - array['revision','committedCents','cancelled','replacementUsed','shots'])
 or (p_next->>'revision')::integer is distinct from p_revision+1
 or jsonb_typeof(p_next->'committedCents') is distinct from 'number'
 or jsonb_typeof(p_next->'cancelled') is distinct from 'boolean'
 or jsonb_typeof(p_next->'replacementUsed') is distinct from 'boolean'
 or jsonb_typeof(p_next->'shots') is distinct from 'array'
 then return false; end if;
 if jsonb_array_length(p_next->'shots')<>2
 or p_next->'shots'->0->'seconds' is distinct from current_job.state->'shots'->0->'seconds'
 or p_next->'shots'->1->'seconds' is distinct from current_job.state->'shots'->1->'seconds'
 or (current_job.state->>'cancelled')::boolean
 or ((current_job.state->>'replacementUsed')::boolean and not (p_next->>'replacementUsed')::boolean)
 then return false; end if;
 next_cost := (p_next->>'committedCents')::integer;
 if next_cost<current_job.committed_cents or next_cost>current_job.reserved_cents then return false; end if;
 if next_cost>current_job.committed_cents and
 (not budget.enabled or budget.expires_at<=clock_timestamp() or (p_next->>'cancelled')::boolean
 or next_cost-current_job.committed_cents not in ((current_job.state->'shots'->0->>'seconds')::integer*10,(current_job.state->'shots'->1->>'seconds')::integer*10))
 then return false; end if;
 -- Lock the actual grant and approved reference rows in the same transaction
 -- as the paid claim. An UPDATE/DELETE revocation or portrait change must
 -- serialize with admission; a missing row cannot authorize new exposure.
 -- The later transport guard remains necessary after this transaction commits.
 if next_cost>current_job.committed_cents then
   perform 1 from public.stories_pilot_submission_grants g
   join public.stories_character_portraits p on p.user_id=g.owner_id
    and p.character_id=current_job.state->'reference'->>'characterId'
    and p.version::text=current_job.state->'reference'->>'version'
   join public.stories_character_libraries l on l.user_id=p.user_id
    and l.characters @> jsonb_build_array(jsonb_build_object('id',p.character_id))
   where g.job_id=p_id and g.owner_id=p_owner
    and g.reference=current_job.state->'reference'
   for share of g,p,l;
   if not found then return false; end if;
   -- Recheck expiry, revocation, consent and bytes after acquiring locks.
   -- This helper is defined by the later staged media-authorization schema.
   if not public.stories_pilot_authorize_media(p_owner,p_id,p_revision,current_job.state->'reference')
      or budget.expires_at<=clock_timestamp() then return false; end if;
 end if;
 update public.stories_pilot_jobs set revision=p_revision+1,committed_cents=next_cost,state=p_next where id=p_id;
 return true;
end; $$;
revoke all on function public.stories_pilot_reserve(uuid,uuid,jsonb,integer,integer) from public,anon,authenticated;
revoke all on function public.stories_pilot_cas(uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.stories_pilot_reserve(uuid,uuid,jsonb,integer,integer) to service_role;
grant execute on function public.stories_pilot_cas(uuid,uuid,integer,jsonb) to service_role;
-- Review requirements before migration: rollback-only real Postgres tests of role isolation,
-- simultaneous reservations/CAS across connections, expiry, revocation, immutable fields,
-- retention/deletion and incident handling. Never recycle a cancelled reservation automatically.
