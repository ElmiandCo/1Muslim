-- REVIEW CANDIDATE ONLY. Not in the automatic migration directory.
-- Apply only on an isolated test database first, then create a reviewed migration.
begin;
create table public.stories_character_libraries (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision integer not null check (revision between 1 and 2147483646),
 characters jsonb not null check (
  case when jsonb_typeof(characters)='array'
   then jsonb_array_length(characters)<=20 and octet_length(characters::text)<=100000
   else false end
 )
);
alter table public.stories_character_libraries enable row level security;
revoke all on public.stories_character_libraries from public,anon,authenticated;
grant select,insert,update on public.stories_character_libraries to authenticated;
create policy stories_library_read_owner on public.stories_character_libraries
 for select to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false')='false');
create policy stories_library_insert_owner on public.stories_character_libraries
 for insert to authenticated with check ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false')='false');
create policy stories_library_update_owner on public.stories_character_libraries
 for update to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false')='false')
 with check ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false')='false');
comment on table public.stories_character_libraries is 'Owner-private fictional character text; no portraits, voice recordings, secrets or public publishing. An empty revisioned library clears saved characters.';
commit;
