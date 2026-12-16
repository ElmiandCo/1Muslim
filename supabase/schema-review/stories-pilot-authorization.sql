-- SCHEMA REVIEW ONLY. Apply only after jobs schema and independent security review.
-- No grant is seeded. A separately approved synthetic-only reference-processing grant
-- must be provisioned by the trusted operator after explicit consent and pilot spend approval.
-- The service-role reader cannot create, update, or revoke grants via this schema.
create table public.stories_pilot_submission_grants (
 job_id uuid primary key references public.stories_pilot_jobs(id) on delete cascade,
 owner_id uuid not null,
 reference jsonb not null check(jsonb_typeof(reference)='object'),
 synthetic_only boolean not null check(synthetic_only),
 temporary_atlas_media_consent boolean not null check(temporary_atlas_media_consent),
 spend_approved boolean not null check(spend_approved),
 granted_at timestamptz not null default now(),
 expires_at timestamptz not null check(expires_at>granted_at),
 revoked_at timestamptz
);
alter table public.stories_pilot_submission_grants enable row level security;
revoke all on public.stories_pilot_submission_grants from public,anon,authenticated,service_role;

-- A single database snapshot checks the live budget, exact claimed attempt and
-- explicit grant, current approved portrait version AND actual reference-byte hash.
-- No portrait bytes or authorization metadata leave the RPC; boolean only.
-- This is not an atomic cross-system cancellation guarantee.
create function public.stories_pilot_authorize_submission(
 p_owner uuid,p_id uuid,p_shot integer,p_attempt text,p_reference jsonb,p_committed integer
) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_owner is null or p_id is null or p_shot is null or p_shot not in (0,1)
 or coalesce(p_attempt,'') !~ '^[A-Za-z0-9_-]{1,160}$'
 or jsonb_typeof(p_reference) is distinct from 'object'
 or coalesce(p_reference->>'characterId','') !~ '^[A-Za-z0-9-]{1,80}$'
 or p_reference->>'characterId'='self'
 or coalesce(p_reference->>'version','') !~ '^[a-f0-9-]{36}$'
 or coalesce(p_reference->>'sha256','') !~ '^[a-f0-9]{64}$'
 or (p_reference - array['characterId','version','sha256']) <> '{}'::jsonb
 or p_committed is null or p_committed not between 20 and 250 then return false; end if;
 return exists(
  select 1 from public.stories_pilot_jobs j
  join public.stories_pilot_budget b on b.singleton and b.owner_id=j.owner_id
  join public.stories_pilot_submission_grants g on g.job_id=j.id and g.owner_id=j.owner_id
  join public.stories_character_portraits p on p.user_id=j.owner_id
   and p.character_id=p_reference->>'characterId' and p.version::text=p_reference->>'version'
  join public.stories_character_libraries l on l.user_id=p.user_id
   and l.characters @> jsonb_build_array(jsonb_build_object('id',p.character_id))
  where j.id=p_id and j.owner_id=p_owner and b.enabled
   and b.expires_at>clock_timestamp() and b.reserved_cents>=j.reserved_cents
   and b.cap_cents>=b.reserved_cents
   and j.committed_cents=p_committed and j.committed_cents<=j.reserved_cents
   and j.state->'reference'=p_reference and g.reference=p_reference
   and g.synthetic_only and g.temporary_atlas_media_consent and g.spend_approved
   and g.revoked_at is null and g.expires_at>clock_timestamp()
   and g.granted_at<=clock_timestamp()
   and j.state->'cancelled'='false'::jsonb
   and j.state->'shots'->p_shot->'attempt'->>'id'=p_attempt
   and j.state->'shots'->p_shot->'attempt'->>'phase'='submitting'
   and pg_catalog.encode(pg_catalog.sha256(pg_catalog.decode(p.webp_base64,'base64')),'hex')=p_reference->>'sha256'
 );
exception when others then return false;
end; $$;
revoke all on function public.stories_pilot_authorize_submission(uuid,uuid,integer,text,jsonb,integer) from public,anon,authenticated;
grant execute on function public.stories_pilot_authorize_submission(uuid,uuid,integer,text,jsonb,integer) to service_role;
-- Before applying: rollback-only real DB tests with roles, grant revocation/expiry,
-- deleted/replaced portrait, tampered bytes, wrong owner/attempt, cancellation,
-- concurrent changes and budget exhaustion. No grant provisioning or production route here.
