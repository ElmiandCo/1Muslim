create table public.stories_character_portraits (
 user_id uuid not null references public.stories_character_libraries(user_id) on delete cascade,
 character_id text not null check(character_id ~ '^[a-zA-Z0-9-]{1,80}$' and character_id<>'self'),
 version uuid not null default gen_random_uuid(),
 webp_base64 text not null check(length(webp_base64) between 12 and 350000 and webp_base64 ~ '^[A-Za-z0-9+/]+={0,2}$'),
 approved_at timestamptz not null default now(),
 primary key(user_id,character_id)
);
alter table public.stories_character_portraits enable row level security;
revoke all on public.stories_character_portraits from public,anon,authenticated;
grant select,insert,update,delete on public.stories_character_portraits to authenticated;
create policy stories_portraits_owned_character on public.stories_character_portraits for all to authenticated
 using ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false')='false' and exists(select 1 from public.stories_character_libraries l where l.user_id=stories_character_portraits.user_id and l.characters @> jsonb_build_array(jsonb_build_object('id',stories_character_portraits.character_id))))
 with check ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false')='false' and exists(select 1 from public.stories_character_libraries l where l.user_id=stories_character_portraits.user_id and l.characters @> jsonb_build_array(jsonb_build_object('id',stories_character_portraits.character_id))));
create policy stories_portraits_delete_owner on public.stories_character_portraits for delete to authenticated
 using ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false')='false');
create function public.stories_remove_orphan_portraits() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 delete from public.stories_character_portraits p where p.user_id=new.user_id and not (new.characters @> jsonb_build_array(jsonb_build_object('id',p.character_id)));
 return new;
end;$$;
create trigger stories_remove_orphan_portraits before update of characters on public.stories_character_libraries for each row execute function public.stories_remove_orphan_portraits();
revoke all on function public.stories_remove_orphan_portraits() from public,anon,authenticated;
comment on table public.stories_character_portraits is 'Private explicitly approved current fictional reference image per character. Bounded WebP, no public access; version changes when replaced. No video media or raw uploads.';
