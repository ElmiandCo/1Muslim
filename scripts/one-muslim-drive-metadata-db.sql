-- Isolated PostgreSQL companion test. Synthetic source CONTRACT only;
-- actual Supabase Auth/Storage/HTTP parity remains mandatory with #2211.
\set ON_ERROR_STOP on
do $$begin
 if current_database()<>'drive_metadata_test' or to_regnamespace('auth') is not null then
  raise exception 'Requires empty disposable drive_metadata_test';
 end if;
end$$;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated,anon,service_role;
grant execute on function auth.uid() to authenticated,anon,service_role;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
create table public.hudhud_private_collection_items(id uuid primary key,owner_id uuid not null references auth.users(id),deleted_at timestamptz);
alter table public.hudhud_private_collection_items enable row level security;
grant select on public.hudhud_private_collection_items to authenticated;
create policy test_source_own on public.hudhud_private_collection_items for select to authenticated using(owner_id=auth.uid());
insert into public.hudhud_private_collection_items values
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',null),
 ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001',null),
 ('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000002',null),
 ('10000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001',now());
\ir ../supabase/schema-review/one-muslim-drive-metadata.sql
begin;
do $$begin
 if has_table_privilege('anon','public.one_muslim_drive_folders','SELECT')
 or has_table_privilege('authenticated','public.one_muslim_drive_folders','INSERT')
 or has_table_privilege('authenticated','public.one_muslim_drive_placements','UPDATE')
 or has_table_privilege('authenticated','public.one_muslim_drive_state','UPDATE')
 or has_function_privilege('anon','public.one_muslim_drive_put_folder(uuid,uuid,text,uuid,bigint)','EXECUTE')
 or has_function_privilege('anon','public.one_muslim_drive_place_item(uuid,uuid,uuid,bigint)','EXECUTE')
 then raise exception 'Unexpected Drive grants'; end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$
declare a uuid;b uuid;c uuid;d uuid; x uuid:='10000000-0000-0000-0000-000000000001'; y uuid:='10000000-0000-0000-0000-000000000002';
begin
 a:=public.one_muslim_drive_put_folder(null,null,'Photos',null,0);
 b:=public.one_muslim_drive_put_folder(null,null,'Videos',a,1);
 c:=public.one_muslim_drive_put_folder(null,null,'Files',null,2);
 d:=public.one_muslim_drive_put_folder(null,a,'Nested',null,3);
 if a is null or b is null or c is null or d is null then raise exception 'Folder creation failed'; end if;
 if (select array_agg(id order by position,id) from public.one_muslim_drive_folders where parent_id is null) is distinct from array[b,a,c]
 then raise exception 'Folder order incorrect'; end if;
 if public.one_muslim_drive_put_folder(null,null,'Fourth',null,4) is not null
 or public.one_muslim_drive_put_folder(a,d,'Cycle',null,4) is not null
 or public.one_muslim_drive_put_folder(a,a,'Self',null,4) is not null
 or public.one_muslim_drive_put_folder(c,null,'Stale',b,3) is not null
 or public.one_muslim_drive_put_folder(c,null,'Invalid before',d,4) is not null
 then raise exception 'Folder guard failed'; end if;
 if public.one_muslim_drive_put_folder(c,null,'Documents',b,4) is distinct from c then raise exception 'Reorder/rename failed'; end if;
 if (select array_agg(id order by position,id) from public.one_muslim_drive_folders where parent_id is null) is distinct from array[c,b,a]
 then raise exception 'Reorder not persisted'; end if;
 if not public.one_muslim_drive_place_item(x,d,null,5) or not public.one_muslim_drive_place_item(y,d,x,6)
 then raise exception 'Item placement failed'; end if;
 if (select array_agg(item_id order by position,item_id) from public.one_muslim_drive_placements where folder_id=d) is distinct from array[y,x]
 then raise exception 'Item order incorrect'; end if;
 if public.one_muslim_drive_place_item('10000000-0000-0000-0000-000000000003',d,null,7)
 or public.one_muslim_drive_place_item('10000000-0000-0000-0000-000000000004',d,null,7)
 or public.one_muslim_drive_place_item(x,a,null,6)
 or public.one_muslim_drive_place_item(x,a,y,7)
 then raise exception 'Item authorization/order guard failed'; end if;
 if not public.one_muslim_drive_place_item(x,a,null,7) then raise exception 'Item move failed'; end if;
 perform set_config('test.owner_a_folder',a::text,true);
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$begin
 if exists(select 1 from public.one_muslim_drive_folders)
 or exists(select 1 from public.one_muslim_drive_placements)
 or exists(select 1 from public.one_muslim_drive_state)
 or public.one_muslim_drive_put_folder(null,current_setting('test.owner_a_folder')::uuid,'Cross owner',null,0) is not null
 or public.one_muslim_drive_put_folder(current_setting('test.owner_a_folder')::uuid,null,'Cross owner',null,0) is not null
 or public.one_muslim_drive_place_item('10000000-0000-0000-0000-000000000001',null,null,0)
 then raise exception 'Cross-owner metadata access'; end if;
end$$;
reset role;
update public.hudhud_private_collection_items set deleted_at=now() where id='10000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$begin
 if exists(select 1 from public.one_muslim_drive_placements where item_id='10000000-0000-0000-0000-000000000001')
 or public.one_muslim_drive_place_item('10000000-0000-0000-0000-000000000001',null,null,8)
 then raise exception 'Deleted item exposed or movable'; end if;
end$$;
reset role;
rollback;
\echo 'Drive metadata owner, folder cycle, order and active source fixture passed.'
