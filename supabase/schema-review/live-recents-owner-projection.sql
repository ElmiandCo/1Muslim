-- SCHEMA REVIEW ONLY (#2220). Not a migration; do not apply to live data.
-- Trusted server producers must verify entity ownership, permitted activity,
-- source revision, opaque reference mapping and current consent BEFORE calling.
-- No text, URL, raw prompt, transcript, audio, credentials or payload columns.
-- First slices: consent, owner read, trusted upsert, clear, authenticated pin and atomic ordinary trim.
-- Individual removal and ordinary trim use bounded opaque replay fences; no underlying entity is deleted.
-- Exempt retention, producers, realtime, device tests and migration approval remain separate gates.
begin;

create table public.live_recents_preferences (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 enabled boolean not null default false,
 generation uuid not null default gen_random_uuid()
);
create table public.live_recents_references (
 owner_id uuid not null references public.live_recents_preferences(owner_id) on delete cascade,
 activity_id uuid not null,
 kind text not null check (kind in ('search','conversation','page','post','image','video','character','presentation','setup','file')),
 status text not null check (status in ('queued','running','action_required','ready','failed','cancelled')),
 source_version bigint not null check (source_version between 0 and 9007199254740991),
 activity_at timestamptz not null,
 updated_at timestamptz not null,
 pinned boolean not null default false,
 likes integer constraint live_recents_valid_likes check (likes is null or (likes >= 0 and kind = 'post')),
 comments integer constraint live_recents_valid_comments check (comments is null or (comments >= 0 and kind = 'post')),
 progress numeric(5,2) constraint live_recents_valid_progress check (progress is null or (
   kind in ('image','video','character','presentation') and
   ((status in ('queued','running','action_required') and progress >= 0 and progress < 100)
   or (status = 'ready' and progress = 100))
 )),
 primary key (owner_id,activity_id),
 constraint live_recents_valid_timestamps check (updated_at >= activity_at)
);
create index live_recents_ordinary_order on public.live_recents_references
 (owner_id,activity_at desc,activity_id)
 where not pinned and status in ('ready','failed','cancelled');

-- Internal replay fence: retain only opaque removed/trimmed activity IDs. No client or producer
-- table grants. All mutations share the owner preference lock.
create table public.live_recents_removed (
 owner_id uuid not null references public.live_recents_preferences(owner_id) on delete cascade,
 activity_id uuid not null,
 removed_at timestamptz not null default pg_catalog.clock_timestamp(),
 primary key (owner_id,activity_id)
);
alter table public.live_recents_removed enable row level security;
revoke all on public.live_recents_removed from public,anon,authenticated,service_role;

alter table public.live_recents_preferences enable row level security;
alter table public.live_recents_references enable row level security;
revoke all on public.live_recents_preferences,public.live_recents_references from public,anon,authenticated,service_role;
grant select on public.live_recents_preferences,public.live_recents_references to authenticated;
grant select on public.live_recents_preferences to service_role;
create policy live_recents_preferences_own on public.live_recents_preferences
 for select to authenticated using (owner_id=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true');
create policy live_recents_references_own on public.live_recents_references
 for select to authenticated using (owner_id=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true' and exists (
  select 1 from public.live_recents_preferences p
  where p.owner_id=live_recents_references.owner_id and p.enabled
 ));

-- Clear is explicit; disabling also clears activity metadata only.
-- Every consent transition or clear rotates the generation, so delayed events
-- created before clear/revocation cannot restore the removed history.
create function public.live_recents_set_consent(p_enabled boolean,p_clear boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_owner uuid := auth.uid(); v_pref public.live_recents_preferences%rowtype;
begin
 if v_owner is null or p_enabled is null or p_clear is null
 or coalesce(auth.jwt()->>'is_anonymous','false') = 'true'
 or not exists(select 1 from auth.users u where u.id=v_owner and u.is_anonymous is false) then return null; end if;
 insert into public.live_recents_preferences(owner_id) values(v_owner)
 on conflict(owner_id) do nothing;
 select * into v_pref from public.live_recents_preferences where owner_id=v_owner for update;
 if v_pref.enabled is distinct from p_enabled or p_clear then
  delete from public.live_recents_references where owner_id=v_owner;
  delete from public.live_recents_removed where owner_id=v_owner;
  update public.live_recents_preferences set enabled=p_enabled,generation=pg_catalog.gen_random_uuid()
   where owner_id=v_owner returning * into v_pref;
 end if;
 return v_pref.generation;
end; $$;
revoke all on function public.live_recents_set_consent(boolean,boolean) from public,anon,authenticated,service_role;
grant execute on function public.live_recents_set_consent(boolean,boolean) to authenticated;

-- Internal fence compaction: callers already hold the owner preference lock.
-- Rotate generation before discarding fences. A retry must retain the original
-- generation, not fetch a new generation for an old event.
create function public.live_recents_compact_removed(p_owner uuid)
returns void language plpgsql set search_path='' as $$
begin
 if (select count(*) from public.live_recents_removed where owner_id=p_owner)>512 then
  update public.live_recents_preferences set generation=pg_catalog.gen_random_uuid() where owner_id=p_owner;
  delete from public.live_recents_removed r where r.owner_id=p_owner and r.activity_id in (
   select o.activity_id from public.live_recents_removed o where o.owner_id=p_owner
   order by o.removed_at desc,o.activity_id offset 256
  );
 end if;
end; $$;
revoke all on function public.live_recents_compact_removed(uuid) from public,anon,authenticated,service_role;

-- Internal trim helper; all callers must hold the same preference-row lock.
-- Fence evicted references atomically, including when unpin triggers trim.
-- Neither internal helper is callable by clients or service producers.
create function public.live_recents_trim_ordinary(p_owner uuid)
returns void language sql set search_path='' as $$
 with evicted as (
  delete from public.live_recents_references r where r.owner_id=p_owner and r.activity_id in (
   select o.activity_id from public.live_recents_references o
    where o.owner_id=p_owner and not o.pinned and o.status in ('ready','failed','cancelled')
    order by o.activity_at desc,o.activity_id offset 50
  ) returning r.owner_id,r.activity_id
 )
 insert into public.live_recents_removed(owner_id,activity_id)
  select owner_id,activity_id from evicted on conflict(owner_id,activity_id) do nothing;
 select public.live_recents_compact_removed(p_owner);
$$;
revoke all on function public.live_recents_trim_ordinary(uuid) from public,anon,authenticated,service_role;

-- Pin is a user preference, not a producer event. No owner ID is accepted.
-- Unpin can age an old completed reference out of the newest 50, never delete
-- its underlying file/post/conversation. Pin does not change source version,
-- activity ordering or producer metrics; client reloads authoritative snapshot.
create function public.live_recents_set_pin(p_id uuid,p_pinned boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_owner uuid := auth.uid(); v_pref public.live_recents_preferences%rowtype;
begin
 if v_owner is null or p_id is null or p_pinned is null
 or coalesce(auth.jwt()->>'is_anonymous','false') = 'true'
 or not exists(select 1 from auth.users u where u.id=v_owner and u.is_anonymous is false) then return false; end if;
 select * into v_pref from public.live_recents_preferences where owner_id=v_owner for update;
 if not found or not v_pref.enabled then return false; end if;
 update public.live_recents_references set pinned=p_pinned
 where owner_id=v_owner and activity_id=p_id;
 if not found then return false; end if;
 if not p_pinned then perform public.live_recents_trim_ordinary(v_owner); end if;
 return true;
end; $$;
revoke all on function public.live_recents_set_pin(uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.live_recents_set_pin(uuid,boolean) to authenticated;

-- Remove exactly one owner-owned activity reference, including a pinned or
-- active reference. Domain assets and jobs are not touched. Reject subsequent
-- meaningful and quiet replay of that ID. The owner lock serializes removal,
-- producer writes and consent changes. At most 512 fences per owner: compact
-- to 256 only after rotating the generation, invalidating all delayed events
-- from the discarded generation. Producers must never retag old events.
create function public.live_recents_remove(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_owner uuid := auth.uid(); v_pref public.live_recents_preferences%rowtype;
begin
 if v_owner is null or p_id is null
 or coalesce(auth.jwt()->>'is_anonymous','false') = 'true'
 or not exists(select 1 from auth.users u where u.id=v_owner and u.is_anonymous is false) then return false; end if;
 select * into v_pref from public.live_recents_preferences where owner_id=v_owner for update;
 if not found or not v_pref.enabled then return false; end if;
 delete from public.live_recents_references where owner_id=v_owner and activity_id=p_id;
 if not found then return false; end if;
 insert into public.live_recents_removed(owner_id,activity_id) values(v_owner,p_id)
 on conflict(owner_id,activity_id) do nothing;
 perform public.live_recents_compact_removed(v_owner);
 return true;
end; $$;
revoke all on function public.live_recents_remove(uuid) from public,anon,authenticated,service_role;
grant execute on function public.live_recents_remove(uuid) to authenticated;

-- Atomic owner lock shared with consent/clear/pin/remove. Caller passes the generation
-- captured when the authorized event originated, NOT refreshed at replay.
-- p_activity_at is the authoritative original action or meaningful milestone,
-- not the timestamp of a quiet metric refresh. No direct client writes.
create function public.live_recents_record(
 p_owner uuid,p_generation uuid,p_id uuid,p_kind text,p_status text,
 p_version bigint,p_activity_at timestamptz,p_updated_at timestamptz,
 p_meaningful boolean,p_likes integer default null,p_comments integer default null,
 p_progress numeric default null
) returns boolean language plpgsql security definer set search_path='' as $$
declare v_pref public.live_recents_preferences%rowtype; v_old public.live_recents_references%rowtype;
begin
 if p_owner is null or p_generation is null or p_id is null or p_kind is null or p_status is null
 or p_version is null or p_activity_at is null or p_updated_at is null or p_meaningful is null
 or p_kind not in ('search','conversation','page','post','image','video','character','presentation','setup','file')
 or p_status not in ('queued','running','action_required','ready','failed','cancelled')
 or p_version not between 0 and 9007199254740991
 or not pg_catalog.isfinite(p_activity_at) or not pg_catalog.isfinite(p_updated_at)
 or p_activity_at > p_updated_at or p_updated_at > pg_catalog.clock_timestamp() + interval '1 minute'
 or (p_likes is not null and (p_kind <> 'post' or p_likes < 0))
 or (p_comments is not null and (p_kind <> 'post' or p_comments < 0))
 or (p_progress is not null and (p_kind not in ('image','video','character','presentation')
   or not ((p_status in ('queued','running','action_required') and p_progress>=0 and p_progress<100)
    or (p_status='ready' and p_progress=100))
   or p_progress <> pg_catalog.round(p_progress,2)))
 then return false; end if;
 select * into v_pref from public.live_recents_preferences where owner_id=p_owner for update;
 if not found or not v_pref.enabled or v_pref.generation is distinct from p_generation
 or not exists(select 1 from auth.users u where u.id=p_owner and u.is_anonymous is false) then return false; end if;
 -- A removed or evicted activity is never restored by a later job/status event.
 if exists(select 1 from public.live_recents_removed where owner_id=p_owner and activity_id=p_id) then return false; end if;
 select * into v_old from public.live_recents_references where owner_id=p_owner and activity_id=p_id;
 if found then
  if v_old.kind<>p_kind or v_old.source_version>=p_version or v_old.updated_at>p_updated_at then return false; end if;
  update public.live_recents_references set
   status=p_status,source_version=p_version,updated_at=p_updated_at,
   activity_at=case when p_meaningful or v_old.status<>p_status then greatest(v_old.activity_at,p_activity_at) else v_old.activity_at end,
   likes=p_likes,comments=p_comments,progress=p_progress
   where owner_id=p_owner and activity_id=p_id;
 else
  -- A quiet replay cannot create a missing reference; only a verified
  -- meaningful event from the owner-scoped producer may create one.
  if not p_meaningful then return false; end if;
  insert into public.live_recents_references(owner_id,activity_id,kind,status,source_version,activity_at,updated_at,likes,comments,progress)
   values(p_owner,p_id,p_kind,p_status,p_version,p_activity_at,p_updated_at,p_likes,p_comments,p_progress);
 end if;
 -- Exact per-owner order, stable tie-breaker; pinned/active never trimmed.
 -- The only DELETE target is this projection, never domain objects or files.
 perform public.live_recents_trim_ordinary(p_owner);
 return true;
end; $$;
revoke all on function public.live_recents_record(uuid,uuid,uuid,text,text,bigint,timestamptz,timestamptz,boolean,integer,integer,numeric) from public,anon,authenticated,service_role;
grant execute on function public.live_recents_record(uuid,uuid,uuid,text,text,bigint,timestamptz,timestamptz,boolean,integer,integer,numeric) to service_role;
commit;

-- Required disposable DB integration cases (not executed here):
-- anon cannot read/write/execute; A cannot read B or set B's consent;
-- authenticated callers cannot forge producer events or mutate raw rows;
-- disabled/missing consent rejects events; enable/clear/re-enable rotates generation;
-- stale generation never restores history; stale versions cannot change counts/status;
-- simultaneous owner writes and clear serialize; 52 ordinary refs trim oldest 2;
-- pinned and active refs survive trim; quiet refresh does not reorder or reinsert;
-- no trigger/FK modifies source posts, assets, chats, auth or Shahada data.
-- Remaining review: authoritative producer identity/resolver, bounded exempt retention,
-- pin lifecycle/retention policy, progress precision, indexes and publication scope.
