-- SCHEMA REVIEW ONLY. Depends on reviewed jobs and media authorization.
-- The trusted server records only a stored export verified by private storage read-back.
-- No client table access, URLs, prompts, bytes, publication or overwrite.
create table public.stories_pilot_exports (
 job_id uuid not null references public.stories_pilot_jobs(id),
 owner_id uuid not null,
 revision integer not null check(revision>=0),
 reference jsonb not null,
 source_digests jsonb not null,
 receipt jsonb not null,
 created_at timestamptz not null default now(),
 primary key(job_id,revision)
);
alter table public.stories_pilot_exports enable row level security;
revoke all on public.stories_pilot_exports from public,anon,authenticated,service_role;

create function public.stories_pilot_export_record(p_owner uuid,p_job uuid,p_revision integer,p_receipt jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare j public.stories_pilot_jobs%rowtype; e public.stories_pilot_exports%rowtype;
 assets jsonb; digests jsonb;
begin
 if p_owner is null or p_job is null or p_revision is null or p_revision<0
 or jsonb_typeof(p_receipt) is distinct from 'object'
 or p_receipt->>'kind' is distinct from 'stored-export'
 or p_receipt->'private' is distinct from 'true'::jsonb
 or p_receipt->>'ownerId' is distinct from p_owner::text
 or p_receipt->>'jobId' is distinct from p_job::text
 or p_receipt->'revision' is distinct from to_jsonb(p_revision)
 or p_receipt->>'mediaType' is distinct from 'video/mp4'
 or coalesce(p_receipt->>'sha256','') !~ '^[a-f0-9]{64}$'
 or jsonb_typeof(p_receipt->'seconds') is distinct from 'number'
 or abs((p_receipt->>'seconds')::numeric-15)>0.12
 or (p_receipt-array['kind','private','ownerId','jobId','revision','mediaType','sha256','seconds','sourceAssets'])<>'{}'::jsonb
 then return false; end if;
 select * into j from public.stories_pilot_jobs where id=p_job and owner_id=p_owner for update;
 if not found or j.revision is distinct from p_revision
 or j.state->'cancelled' is distinct from 'false'::jsonb
 or not public.stories_pilot_authorize_media(p_owner,p_job,p_revision,j.state->'reference') then return false; end if;
 if jsonb_typeof(j.state->'shots') is distinct from 'array' then return false; end if;
 if jsonb_array_length(j.state->'shots')<>2 then return false; end if;
 for i in 0..1 loop
  if coalesce(j.state->'shots'->i->>'assetId','') !~ '^[a-f0-9]{64}$'
  or coalesce(j.state->'shots'->i->>'assetSha256','') !~ '^[a-f0-9]{64}$'
  or coalesce(j.state->'shots'->i->'attempt'->>'phase','') not in ('completed','failed')
  then return false; end if;
 end loop;
 assets:=jsonb_build_array(j.state->'shots'->0->'assetId',j.state->'shots'->1->'assetId');
 digests:=jsonb_build_array(j.state->'shots'->0->'assetSha256',j.state->'shots'->1->'assetSha256');
 if assets->0=assets->1 or digests->0=digests->1 or p_receipt->'sourceAssets' is distinct from assets then return false; end if;
 insert into public.stories_pilot_exports(job_id,owner_id,revision,reference,source_digests,receipt)
 values(p_job,p_owner,p_revision,j.state->'reference',digests,p_receipt)
 on conflict(job_id,revision) do nothing;
 select * into e from public.stories_pilot_exports where job_id=p_job and revision=p_revision;
 return found and e.owner_id=p_owner and e.reference=j.state->'reference'
  and e.source_digests=digests and e.receipt=p_receipt;
exception when others then return false;
end; $$;

create function public.stories_pilot_export_read(p_owner uuid,p_job uuid,p_revision integer)
returns jsonb language sql security definer set search_path='' as $$
 select e.receipt from public.stories_pilot_exports e
 join public.stories_pilot_jobs j on j.id=e.job_id and j.owner_id=e.owner_id
 where e.job_id=p_job and e.owner_id=p_owner and e.revision=p_revision
 and j.revision=p_revision and j.state->'cancelled'='false'::jsonb
 and e.reference=j.state->'reference'
 and e.source_digests->0 is distinct from e.source_digests->1
 and e.receipt->'sourceAssets'->0 is distinct from e.receipt->'sourceAssets'->1
 and e.source_digests=jsonb_build_array(j.state->'shots'->0->'assetSha256',j.state->'shots'->1->'assetSha256')
 and e.receipt->'sourceAssets'=jsonb_build_array(j.state->'shots'->0->'assetId',j.state->'shots'->1->'assetId')
 and coalesce(j.state->'shots'->0->'attempt'->>'phase','') in ('completed','failed')
 and coalesce(j.state->'shots'->1->'attempt'->>'phase','') in ('completed','failed')
 and public.stories_pilot_authorize_media(p_owner,p_job,p_revision,e.reference);
$$;
revoke all on function public.stories_pilot_export_record(uuid,uuid,integer,jsonb) from public,anon,authenticated;
revoke all on function public.stories_pilot_export_read(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.stories_pilot_export_record(uuid,uuid,integer,jsonb) to service_role;
grant execute on function public.stories_pilot_export_read(uuid,uuid,integer) to service_role;
-- Required before migration: real role/isolation and concurrency tests, stale/revoked
-- receipts, identical/conflicting writes, deletion/retention of receipt and orphan media.
-- Database cannot independently validate object bytes; reader must verify digest and
-- current authorization again. No receipt or private file is publicly reachable here.
