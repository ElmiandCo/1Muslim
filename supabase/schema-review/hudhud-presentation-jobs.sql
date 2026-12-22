-- REVIEW ONLY. Apply only in the disposable local HTTP acceptance workflow.
-- No hosted migration, source acquisition, scheduler or public RPC access.
begin;
create table public.hudhud_presentation_jobs (
 id uuid primary key,
 owner_id uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 snapshot_sha256 text not null check(snapshot_sha256 ~ '^[a-f0-9]{64}$'),
 format text not null check(format in ('landscape','story','square')),
 frames integer not null check(frames between 6 and 4320),
 revision bigint not null default 0 check(revision between 0 and 9007199254740991),
 stage text not null default 'queued' check(stage in ('queued','rendering','verifying','ready','failed','cancelled')),
 attempt_id uuid,
 attempt_history uuid[] not null default '{}' check(cardinality(attempt_history)<=3),
 lease_issued_at_ms bigint,
 lease_expires_at_ms bigint,
 output_sha256 text check(output_sha256 ~ '^[a-f0-9]{64}$'),
 artifact jsonb,
 -- Trusted admission must explicitly authorize the immutable owner/job/snapshot.
 -- No default approval; these fields are service-only, not a browser assertion.
 source_authorized_at timestamptz,
 source_revoked_at timestamptz,
 check (source_revoked_at is null or (source_authorized_at is not null and source_revoked_at>=source_authorized_at)),
 item_id uuid unique references public.hudhud_private_collection_items(id),
 check ((lease_issued_at_ms is null)=(lease_expires_at_ms is null)),
 check ((stage in ('rendering','verifying'))=(lease_issued_at_ms is not null)),
 check (lease_expires_at_ms is null or lease_expires_at_ms=lease_issued_at_ms+90000),
 check ((item_id is null)=(artifact is null)),
 check ((stage='ready')=(item_id is not null))
);
create unique index hudhud_presentation_one_active on public.hudhud_presentation_jobs(owner_id)
 where stage in ('queued','rendering','verifying');
create index hudhud_presentation_owner_recent on public.hudhud_presentation_jobs(owner_id,created_at desc,id desc);
create table public.hudhud_presentation_attempts (
 id uuid primary key, job_id uuid not null references public.hudhud_presentation_jobs(id)
);
alter table public.hudhud_presentation_jobs enable row level security;
alter table public.hudhud_presentation_attempts enable row level security;
revoke all on public.hudhud_presentation_jobs,public.hudhud_presentation_attempts from public,anon,authenticated;
grant select,insert,update on public.hudhud_presentation_jobs,public.hudhud_presentation_attempts to service_role;

-- Post-publication rights withdrawal and collection removal are atomic.
-- Keep the terminal job/artifact for audit; the status projection sees the
-- unavailable item, and existing bearer links expire under their fixed TTL.
-- No physical deletion here: issued links and retention need reviewed policy.
create function public.hudhud_presentation_revoke_ready()
returns trigger language plpgsql set search_path=pg_catalog as $
begin
 if old.source_revoked_at is not null and new.source_revoked_at is distinct from old.source_revoked_at
   then raise exception 'presentation source revocation is permanent' using errcode='23514'; end if;
 if old.stage='ready' then
   if new.source_authorized_at is distinct from old.source_authorized_at
     then raise exception 'published source approval is immutable; revoke explicitly' using errcode='23514'; end if;
   if old.source_revoked_at is null and new.source_revoked_at is not null then
     update public.hudhud_private_collection_items
       set deleted_at=coalesce(deleted_at,clock_timestamp()),rights_revoked_at=new.source_revoked_at
       where id=old.item_id and owner_id=old.owner_id;
     new.revision:=least(old.revision+1,9007199254740991);
   end if;
 end if;
 return new;
end $;
revoke all on function public.hudhud_presentation_revoke_ready() from public,anon,authenticated;
grant execute on function public.hudhud_presentation_revoke_ready() to service_role;
create trigger hudhud_presentation_revoke_ready_guard
 before update of source_authorized_at,source_revoked_at on public.hudhud_presentation_jobs
 for each row execute function public.hudhud_presentation_revoke_ready();

create function public.hudhud_presentation_job_json(p public.hudhud_presentation_jobs)
returns jsonb language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',(p).id,'ownerId',(p).owner_id,'snapshotSha256',(p).snapshot_sha256,
 'format',(p).format,'frames',(p).frames,'revision',(p).revision,'stage',(p).stage,'attemptId',(p).attempt_id,
 'attemptHistory',(p).attempt_history,'leaseIssuedAtMs',(p).lease_issued_at_ms,'leaseExpiresAtMs',(p).lease_expires_at_ms,
 'outputSha256',(p).output_sha256,'artifact',(p).artifact,'itemId',(p).item_id)
$$;
create function public.hudhud_presentation_create(p_owner uuid,p_job uuid,p_snapshot text,p_format text,p_frames integer)
returns jsonb language plpgsql set search_path=pg_catalog as $$
declare j public.hudhud_presentation_jobs%rowtype;
begin
 if p_owner is null or p_job is null or p_snapshot is null or p_snapshot !~ '^[a-f0-9]{64}$'
  or p_format is null or p_format not in ('landscape','story','square')
  or p_frames is null or p_frames not between 6 and 4320 then return null; end if;
 insert into public.hudhud_presentation_jobs(id,owner_id,snapshot_sha256,format,frames)
 values(p_job,p_owner,p_snapshot,p_format,p_frames) on conflict do nothing;
 select * into j from public.hudhud_presentation_jobs where id=p_job and owner_id=p_owner;
 if not found or j.snapshot_sha256 is distinct from p_snapshot or j.format is distinct from p_format
   or j.frames is distinct from p_frames then return null; end if;
 return public.hudhud_presentation_job_json(j);
end $$;
create function public.hudhud_presentation_read(p_owner uuid,p_job uuid,p_active boolean default false)
returns jsonb language plpgsql set search_path=pg_catalog as $$
declare j public.hudhud_presentation_jobs%rowtype;
begin
 if p_active is null then return null; end if;
 select * into j from public.hudhud_presentation_jobs where id=p_job and owner_id=p_owner for share;
 if not found then return null; end if;
 if p_active and (j.source_authorized_at is null or j.source_revoked_at is not null or j.stage not in ('rendering','verifying') or
   j.lease_expires_at_ms<=floor(extract(epoch from clock_timestamp())*1000)::bigint) then return null; end if;
 return public.hudhud_presentation_job_json(j);
end $$;

-- Trusted service-role worker/gateway only, not a client event proxy.
-- Acquire lock before DB-time lease check. A verified receipt must come from
-- the actual worker's compositor and byte readback, never request data.
create function public.hudhud_presentation_transition(
 p_owner uuid,p_job uuid,p_revision bigint,p_kind text,
 p_attempt uuid default null,p_snapshot text default null,p_output text default null,p_receipt jsonb default null
) returns jsonb language plpgsql set search_path=pg_catalog as $$
declare j public.hudhud_presentation_jobs%rowtype;
 now_ms bigint; expired boolean; w integer; h integer; n bigint; object_name text;
begin
 select * into j from public.hudhud_presentation_jobs where id=p_job and owner_id=p_owner for update;
 if not found or p_revision is distinct from j.revision or j.revision>=9007199254740991
   then return jsonb_build_object('ok',false,'reason','stale-or-unauthorized'); end if;
 if j.stage in ('ready','failed','cancelled') then return jsonb_build_object('ok',false,'reason','terminal-job'); end if;
 now_ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 expired:=coalesce(j.lease_expires_at_ms<=now_ms,false);
 if p_kind='cancel' then j.stage:='cancelled';
 elsif p_kind='settle-revoked' then
   -- Wait until the former worker lease has ended before terminal settlement.
   if j.source_revoked_at is null or (j.stage<>'queued' and not expired)
     then return jsonb_build_object('ok',false,'reason','not-revoked-or-lease-active'); end if;
   j.stage:='failed';
 elsif p_kind='claim' then
   if j.source_authorized_at is null or j.source_revoked_at is not null
     then return jsonb_build_object('ok',false,'reason','source-not-authorized'); end if;
   if j.stage<>'queued' and not expired then return jsonb_build_object('ok',false,'reason','lease-active'); end if;
   if cardinality(j.attempt_history)>=3 or p_attempt is null then return jsonb_build_object('ok',false,'reason','invalid-attempt'); end if;
   insert into public.hudhud_presentation_attempts(id,job_id) values(p_attempt,j.id) on conflict do nothing;
   if not found then return jsonb_build_object('ok',false,'reason','invalid-attempt'); end if;
   now_ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
   j.stage:='rendering';j.attempt_id:=p_attempt;j.attempt_history:=array_append(j.attempt_history,p_attempt);
   j.lease_issued_at_ms:=now_ms;j.lease_expires_at_ms:=now_ms+90000;j.output_sha256:=null;
 elsif p_kind='expire' then
   if not expired or cardinality(j.attempt_history)<3 then return jsonb_build_object('ok',false,'reason','not-exhausted'); end if;
   j.stage:='failed';
 else
   if j.stage not in ('rendering','verifying') or expired or p_attempt is distinct from j.attempt_id
     then return jsonb_build_object('ok',false,'reason','stale-attempt'); end if;
   if j.source_authorized_at is null or j.source_revoked_at is not null
     then return jsonb_build_object('ok',false,'reason','source-not-authorized'); end if;
   if p_kind='renew' then
     j.lease_issued_at_ms:=now_ms;j.lease_expires_at_ms:=now_ms+90000;
   elsif p_kind='rendered' and j.stage='rendering' then
     if p_snapshot is distinct from j.snapshot_sha256 or p_output is null or p_output !~ '^[a-f0-9]{64}$'
       then return jsonb_build_object('ok',false,'reason','invalid-render'); end if;
     j.output_sha256:=p_output;j.stage:='verifying';
   elsif p_kind='verified-storage' and j.stage='verifying' then
     -- The job row is already locked FOR UPDATE. Revocation must update this
     -- same row, serializing with publication; no stale pre-render approval
     -- or worker receipt can override it. Actual rights admission/revocation
     -- adapters must be reviewed separately before any hosted use.
     if j.source_authorized_at is null or j.source_revoked_at is not null
       then return jsonb_build_object('ok',false,'reason','source-not-authorized'); end if;
     w:=case j.format when 'landscape' then 1280 else 720 end;
     h:=case j.format when 'story' then 1280 else 720 end;
     if p_receipt is null or jsonb_typeof(p_receipt)<>'object' or coalesce(p_receipt->>'bytes','') !~ '^[1-9][0-9]{0,7}$'
       then return jsonb_build_object('ok',false,'reason','invalid-receipt'); end if;
     n:=(p_receipt->>'bytes')::bigint;
     if n not between 16 and 67108863 or j.output_sha256 is null or p_receipt is distinct from jsonb_build_object(
       'kind','verified-private-presentation','ownerId',j.owner_id,'jobId',j.id,'attemptId',j.attempt_id,
       'snapshotSha256',j.snapshot_sha256,'sha256',j.output_sha256,'private',true,'mediaType','video/mp4',
       'width',w,'height',h,'frames',j.frames,'bytes',n,'narrationVerified',true,'framesVerified',true,'readbackVerified',true)
       then return jsonb_build_object('ok',false,'reason','invalid-receipt'); end if;
     object_name:=j.owner_id::text||'/'||j.attempt_id::text||'.mp4';
     perform 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id
       where b.id='hudhud-private-collections' and b.public=false and o.name=object_name
       and o.metadata->>'size'=n::text and o.metadata->>'mimetype'='video/mp4' for share of o,b;
     if not found then return jsonb_build_object('ok',false,'reason','missing-private-object'); end if;
     if j.lease_expires_at_ms<=floor(extract(epoch from clock_timestamp())*1000)::bigint
       then return jsonb_build_object('ok',false,'reason','stale-attempt'); end if;
     insert into public.hudhud_private_collection_items(id,owner_id,media_type,object_path,byte_count)
       values(j.attempt_id,j.owner_id,'video/mp4',object_name,n) on conflict do nothing;
     if not found then return jsonb_build_object('ok',false,'reason','item-conflict'); end if;
     -- Roll back the entire transaction if an insert lock wait outlives the lease.
     if j.lease_expires_at_ms<=floor(extract(epoch from clock_timestamp())*1000)::bigint
       then raise exception 'stale presentation lease' using errcode='40001'; end if;
     j.item_id:=j.attempt_id;
     j.artifact:=jsonb_build_object('sha256',j.output_sha256,'bytes',n,'mediaType','video/mp4','width',w,'height',h,'frames',j.frames);
     j.stage:='ready';
   elsif p_kind='failed' then j.stage:='failed';
   else return jsonb_build_object('ok',false,'reason','invalid-transition');
   end if;
 end if;
 if j.stage in ('ready','failed','cancelled') then j.lease_issued_at_ms:=null;j.lease_expires_at_ms:=null; end if;
 j.revision:=j.revision+1;
 update public.hudhud_presentation_jobs set revision=j.revision,stage=j.stage,attempt_id=j.attempt_id,
   attempt_history=j.attempt_history,lease_issued_at_ms=j.lease_issued_at_ms,lease_expires_at_ms=j.lease_expires_at_ms,
   output_sha256=j.output_sha256,artifact=j.artifact,item_id=j.item_id where id=j.id and owner_id=j.owner_id;
 return jsonb_build_object('ok',true,'job',public.hudhud_presentation_job_json(j));
end $$;
revoke all on function public.hudhud_presentation_job_json(public.hudhud_presentation_jobs),
 public.hudhud_presentation_create(uuid,uuid,text,text,integer),
 public.hudhud_presentation_read(uuid,uuid,boolean),
 public.hudhud_presentation_transition(uuid,uuid,bigint,text,uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.hudhud_presentation_job_json(public.hudhud_presentation_jobs),
 public.hudhud_presentation_create(uuid,uuid,text,text,integer),
 public.hudhud_presentation_read(uuid,uuid,boolean),
 public.hudhud_presentation_transition(uuid,uuid,bigint,text,uuid,text,text,jsonb) to service_role;
create function public.hudhud_presentation_list_ids(p_owner uuid)
returns jsonb language sql stable set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(id order by active desc,created_at desc,id desc),'[]'::jsonb)
 from (select id,created_at,stage in ('queued','rendering','verifying') as active
 from public.hudhud_presentation_jobs where owner_id=p_owner
 order by active desc,created_at desc,id desc limit 20) recent
$$;
revoke all on function public.hudhud_presentation_list_ids(uuid) from public,anon,authenticated;
grant execute on function public.hudhud_presentation_list_ids(uuid) to service_role;

-- Trusted service role discovery only. Candidate is not a claim; DB-time
-- lease/CAS still arbitrates ownership, expiry and concurrent workers.
create index hudhud_presentation_pending_order on public.hudhud_presentation_jobs(created_at,id)
 where stage in ('queued','rendering','verifying');
create function public.hudhud_presentation_next_candidate()
returns jsonb language sql volatile set search_path=pg_catalog as $$
 select jsonb_build_object('id',id,'ownerId',owner_id,'action',
   case when source_revoked_at is not null then 'settle-revoked'
     when stage<>'queued' and cardinality(attempt_history)>=3 then 'expire' else 'render' end)
 from public.hudhud_presentation_jobs
 where (source_authorized_at is not null or source_revoked_at is not null)
 and (stage='queued' or (stage in ('rendering','verifying') and
   lease_expires_at_ms<=floor(extract(epoch from clock_timestamp())*1000)::bigint))
 order by created_at,id limit 1
$$;
revoke all on function public.hudhud_presentation_next_candidate() from public,anon,authenticated;
grant execute on function public.hudhud_presentation_next_candidate() to service_role;
commit;
