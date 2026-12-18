-- SCHEMA REVIEW ONLY. Requires reviewed stories-pilot-authorization.sql.
-- Poll/recovery/export consent is deliberately independent of an active spending window:
-- retrieving already-paid private media is not permission to start a new generation.
-- The existing grant must still be current and unrevoked. No grants or media are written.
create function public.stories_pilot_authorize_media(
 p_owner uuid,p_id uuid,p_revision integer,p_reference jsonb
) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_owner is null or p_id is null or p_revision is null or p_revision<0
 or jsonb_typeof(p_reference) is distinct from 'object'
 or coalesce(p_reference->>'characterId','') !~ '^[A-Za-z0-9-]{1,80}$'
 or p_reference->>'characterId'='self'
 or coalesce(p_reference->>'version','') !~ '^[a-f0-9-]{36}$'
 or coalesce(p_reference->>'sha256','') !~ '^[a-f0-9]{64}$'
 or (p_reference - array['characterId','version','sha256']) <> '{}'::jsonb then return false; end if;
 return exists(
  select 1 from public.stories_pilot_jobs j
  join public.stories_pilot_submission_grants g on g.job_id=j.id and g.owner_id=j.owner_id
  join public.stories_character_portraits p on p.user_id=j.owner_id
   and p.character_id=p_reference->>'characterId' and p.version::text=p_reference->>'version'
  join public.stories_character_libraries l on l.user_id=p.user_id
   and l.characters @> jsonb_build_array(jsonb_build_object('id',p.character_id))
  where j.id=p_id and j.owner_id=p_owner and j.revision=p_revision and j.state->'revision'=to_jsonb(p_revision) and j.state->'cancelled'='false'::jsonb
   and j.state->'reference'=p_reference and g.reference=p_reference
   and g.synthetic_only and g.temporary_atlas_media_consent and g.spend_approved
   and g.revoked_at is null and g.expires_at>clock_timestamp() and g.granted_at<=clock_timestamp()
   and pg_catalog.encode(pg_catalog.sha256(pg_catalog.decode(p.webp_base64,'base64')),'hex')=p_reference->>'sha256'
 );
exception when others then return false;
end; $$;
revoke all on function public.stories_pilot_authorize_media(uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.stories_pilot_authorize_media(uuid,uuid,integer,jsonb) to service_role;
-- Verify in rollback-only role tests: no grant, revoked/expired grant, foreign owner,
-- replaced or tampered portrait, cancelled job, and completed retrieval after budget expiry.
