-- Record explicit one-time image creation advisory consent.
-- A signature confirms acknowledgement; it does not waive the platform's
-- security, copyright or provider responsibilities.
create table if not exists public.hudhud_image_creation_consents (
 user_id uuid primary key references auth.users(id) on delete cascade,
 signer_name text not null check (char_length(btrim(signer_name)) between 2 and 90),
 advisory_version text not null default '2026-12-01',
 accepted_at timestamptz not null default now()
);
alter table public.hudhud_image_creation_consents enable row level security;
revoke all on public.hudhud_image_creation_consents from public, anon;
grant select, insert on public.hudhud_image_creation_consents to authenticated;
do $policies$
begin
 if not exists (select 1 from pg_policies where schemaname='public'
  and tablename='hudhud_image_creation_consents' and policyname='HudHud image consent owners may read') then
  create policy "HudHud image consent owners may read"
   on public.hudhud_image_creation_consents for select to authenticated
   using ((select auth.uid()) = user_id);
 end if;
 if not exists (select 1 from pg_policies where schemaname='public'
  and tablename='hudhud_image_creation_consents' and policyname='HudHud image consent owners may sign once') then
  create policy "HudHud image consent owners may sign once"
   on public.hudhud_image_creation_consents for insert to authenticated
   with check ((select auth.uid()) = user_id);
 end if;
end $policies$;
comment on table public.hudhud_image_creation_consents is
 'Signed acknowledgement before first HudHud AI image creation; no image or prompt content stored.';
