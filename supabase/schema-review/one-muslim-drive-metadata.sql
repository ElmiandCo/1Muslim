-- REVIEW ONLY. Companion metadata for #2220/#2211; no bucket, file bytes,
-- public posts, signed URLs or changes to the shared media table.
-- Depends on reviewed public.hudhud_private_collection_items(id,owner_id,deleted_at).
begin;
create table public.one_muslim_drive_state (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 0 check(revision>=0)
);
create table public.one_muslim_drive_folders (
 owner_id uuid not null references auth.users(id) on delete cascade,
 id uuid not null,
 parent_id uuid,
 name text not null check(char_length(name) between 1 and 80 and name=btrim(name) and name !~ '[[:cntrl:]]'),
 position bigint not null check(position>=0),
 primary key(owner_id,id),
 foreign key(owner_id,parent_id) references public.one_muslim_drive_folders(owner_id,id)
);
create index one_muslim_drive_folder_order on public.one_muslim_drive_folders(owner_id,parent_id,position,id);
create table public.one_muslim_drive_placements (
 owner_id uuid not null references auth.users(id) on delete cascade,
 item_id uuid not null references public.hudhud_private_collection_items(id) on delete cascade,
 folder_id uuid,
 position bigint not null check(position>=0),
 primary key(owner_id,item_id),
 foreign key(owner_id,folder_id) references public.one_muslim_drive_folders(owner_id,id)
);
create index one_muslim_drive_item_order on public.one_muslim_drive_placements(owner_id,folder_id,position,item_id);
alter table public.one_muslim_drive_state enable row level security;
alter table public.one_muslim_drive_folders enable row level security;
alter table public.one_muslim_drive_placements enable row level security;
revoke all on public.one_muslim_drive_state,public.one_muslim_drive_folders,public.one_muslim_drive_placements from public,anon,authenticated,service_role;
grant select on public.one_muslim_drive_state,public.one_muslim_drive_folders,public.one_muslim_drive_placements to authenticated;
create policy drive_state_own on public.one_muslim_drive_state for select to authenticated using(owner_id=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true');
create policy drive_folders_own on public.one_muslim_drive_folders for select to authenticated using(owner_id=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true');
create policy drive_placements_own_active on public.one_muslim_drive_placements for select to authenticated using(
 owner_id=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true' and exists(select 1 from public.hudhud_private_collection_items i
 where i.id=one_muslim_drive_placements.item_id and i.owner_id=one_muslim_drive_placements.owner_id and i.deleted_at is null)
);

-- Create (null ID) or rename/move/reorder (existing ID) a user folder.
-- parent=null means root; before=null means append. A stale revision must
-- reload the authoritative owner snapshot. No protected system folders here.
create function public.one_muslim_drive_put_folder(
 p_id uuid,p_parent uuid,p_name text,p_before uuid,p_expected_revision bigint
) returns uuid language plpgsql security definer set search_path='' as $$
declare o uuid:=auth.uid(); v uuid; rev bigint; ordered uuid[]; at_index integer;
begin
 if o is null or coalesce(auth.jwt()->>'is_anonymous','false') = 'true' or p_expected_revision is null or p_expected_revision<0 or p_name is null
 or char_length(btrim(p_name)) not between 1 and 80 or p_name ~ '[[:cntrl:]]' then return null; end if;
 insert into public.one_muslim_drive_state(owner_id) values(o) on conflict(owner_id) do nothing;
 select revision into rev from public.one_muslim_drive_state where owner_id=o for update;
 if rev<>p_expected_revision then return null; end if;
 if p_id is not null and not exists(select 1 from public.one_muslim_drive_folders where owner_id=o and id=p_id) then return null; end if;
 if p_parent is not null and not exists(select 1 from public.one_muslim_drive_folders where owner_id=o and id=p_parent) then return null; end if;
 if p_id is not null and p_parent is not null and exists(
  with recursive ancestors(id,parent_id) as (
   select f.id,f.parent_id from public.one_muslim_drive_folders f where f.owner_id=o and f.id=p_parent
   union
   select f.id,f.parent_id from public.one_muslim_drive_folders f join ancestors a on f.id=a.parent_id where f.owner_id=o
  ) select 1 from ancestors where id=p_id
 ) then return null; end if;
 if p_parent is null and (select count(*) from public.one_muslim_drive_folders f
  where f.owner_id=o and f.parent_id is null and f.id is distinct from p_id)>=3 then return null; end if;
 v:=coalesce(p_id,pg_catalog.gen_random_uuid());
 select coalesce(array_agg(f.id order by f.position,f.id),'{}'::uuid[]) into ordered
 from public.one_muslim_drive_folders f where f.owner_id=o and f.parent_id is not distinct from p_parent and f.id<>v;
 if p_before is not null then
  at_index:=array_position(ordered,p_before);
  if at_index is null then return null; end if;
 else at_index:=cardinality(ordered)+1; end if;
 insert into public.one_muslim_drive_folders(owner_id,id,parent_id,name,position)
 values(o,v,p_parent,btrim(p_name),0)
 on conflict(owner_id,id) do update set parent_id=excluded.parent_id,name=excluded.name;
 update public.one_muslim_drive_folders f set position=q.pos from (
  select id,row_number() over(order by key)-1 as pos from (
   select x.id,x.n*2 as key from unnest(ordered) with ordinality x(id,n)
   union all select v,at_index::bigint*2-1
  ) a
 ) q where f.owner_id=o and f.id=q.id;
 update public.one_muslim_drive_state set revision=revision+1 where owner_id=o;
 return v;
end; $$;
revoke all on function public.one_muslim_drive_put_folder(uuid,uuid,text,uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.one_muslim_drive_put_folder(uuid,uuid,text,uuid,bigint) to authenticated;

-- Place/reorder an existing authorized, non-deleted shared collection item.
-- No file upload, signing, rename or deletion is performed here. An unplaced
-- item remains in the shared library; before must be a placed active sibling.
create function public.one_muslim_drive_place_item(
 p_item uuid,p_folder uuid,p_before uuid,p_expected_revision bigint
) returns boolean language plpgsql security definer set search_path='' as $$
declare o uuid:=auth.uid(); rev bigint; ordered uuid[]; at_index integer;
begin
 if o is null or coalesce(auth.jwt()->>'is_anonymous','false') = 'true' or p_item is null or p_expected_revision is null or p_expected_revision<0 then return false; end if;
 insert into public.one_muslim_drive_state(owner_id) values(o) on conflict(owner_id) do nothing;
 select revision into rev from public.one_muslim_drive_state where owner_id=o for update;
 if rev<>p_expected_revision then return false; end if;
 perform 1 from public.hudhud_private_collection_items i where i.id=p_item and i.owner_id=o and i.deleted_at is null for share;
 if not found then return false; end if;
 if p_folder is not null and not exists(select 1 from public.one_muslim_drive_folders where owner_id=o and id=p_folder) then return false; end if;
 select coalesce(array_agg(p.item_id order by p.position,p.item_id),'{}'::uuid[]) into ordered
 from public.one_muslim_drive_placements p join public.hudhud_private_collection_items i on i.id=p.item_id and i.owner_id=p.owner_id and i.deleted_at is null
 where p.owner_id=o and p.folder_id is not distinct from p_folder and p.item_id<>p_item;
 if p_before is not null then
  at_index:=array_position(ordered,p_before);
  if at_index is null then return false; end if;
 else at_index:=cardinality(ordered)+1; end if;
 insert into public.one_muslim_drive_placements(owner_id,item_id,folder_id,position)
 values(o,p_item,p_folder,0) on conflict(owner_id,item_id) do update set folder_id=excluded.folder_id;
 update public.one_muslim_drive_placements p set position=q.pos from (
  select id,row_number() over(order by key)-1 as pos from (
   select x.id,x.n*2 as key from unnest(ordered) with ordinality x(id,n)
   union all select p_item,at_index::bigint*2-1
  ) a
 ) q where p.owner_id=o and p.item_id=q.id;
 update public.one_muslim_drive_state set revision=revision+1 where owner_id=o;
 return true;
end; $$;
revoke all on function public.one_muslim_drive_place_item(uuid,uuid,uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.one_muslim_drive_place_item(uuid,uuid,uuid,bigint) to authenticated;
-- One statement, one MVCC snapshot: owner revision, direct child folders,
-- and at most 100 active shared items. No raw object paths or signed URLs.
-- Null folder is the library root (including unplaced items).
-- SECURITY INVOKER preserves RLS; there is no service key or owner argument.
create function public.one_muslim_drive_snapshot(p_folder uuid default null,p_offset integer default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
 with caller as (
  select auth.uid() as owner_id
  where auth.uid() is not null
   and coalesce(auth.jwt()->>'is_anonymous','false') <> 'true'
   and p_offset between 0 and 1000000
 ), scope as (
  select c.owner_id from caller c where p_folder is null or exists(
   select 1 from public.one_muslim_drive_folders f where f.owner_id=c.owner_id and f.id=p_folder
  )
 ), items as (
  select i.id,i.media_type,i.byte_count,i.created_at,i.display_name,p.position
  from scope s join public.hudhud_private_collection_items i on i.owner_id=s.owner_id
  left join public.one_muslim_drive_placements p on p.owner_id=i.owner_id and p.item_id=i.id
  where i.deleted_at is null and p.folder_id is not distinct from p_folder
 ), page as (
  select * from items order by position asc nulls last,created_at desc,id
  limit 100 offset greatest(0,coalesce(p_offset,0))
 )
 select jsonb_build_object(
  'revision',coalesce((select revision::text from public.one_muslim_drive_state st where st.owner_id=s.owner_id),'0'),
  'folderId',p_folder,
  'folders',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'name',f.name,'position',f.position) order by f.position,f.id)
   from public.one_muslim_drive_folders f where f.owner_id=s.owner_id and f.parent_id is not distinct from p_folder),'[]'::jsonb),
  'items',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'mediaType',i.media_type,'bytes',i.byte_count,'createdAt',i.created_at,'position',i.position,'displayName',i.display_name)
   order by i.position asc nulls last,i.created_at desc,i.id) from page i),'[]'::jsonb),
  'totalItems',(select count(*) from items),
  'nextOffset',case when (select count(*) from items)>p_offset+100 then p_offset+100 else null end
 ) from scope s;
$$;
revoke all on function public.one_muslim_drive_snapshot(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.one_muslim_drive_snapshot(uuid,integer) to authenticated;
commit;
