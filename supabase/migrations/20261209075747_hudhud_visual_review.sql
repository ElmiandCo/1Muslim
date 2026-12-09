-- Additive, service-only storage. No change to account roles or Lab runs.
create table public.hudhud_visual_owner (
 singleton boolean primary key default true check (singleton),
 user_id uuid unique not null references auth.users(id) on delete cascade
);
insert into public.hudhud_visual_owner(user_id)
 select id from auth.users where lower(email)='hudhudbyelmi@gmail.com'
 and email_confirmed_at is not null and deleted_at is null;
do $$ begin
 if (select count(*) from public.hudhud_visual_owner)<>1 then
  raise exception 'A unique confirmed visual owner is required';
 end if;
end $$;
create table public.hudhud_visual_reviews (
 id uuid primary key, owner_id uuid not null references public.hudhud_visual_owner(user_id) on delete cascade,
 round uuid not null, target text not null check (char_length(target) between 1 and 120),
 context_key text not null, constraints jsonb not null, candidate text not null check(length(candidate)=64),
 provenance jsonb not null, mode text not null check(mode in ('act','visual','home')),
 action text not null check(action in ('rate','skip','reject')), score smallint not null check(score between 1 and 5),
 correction text not null default '' check(char_length(correction)<=100),
 held_out boolean not null default false, version text not null,
 latency_ms integer check(latency_ms between 0 and 120000), blank_ms integer check(blank_ms between 0 and 120000),
 repeated boolean not null default false, switched boolean not null default false,
 created_at timestamptz not null default now(), undone_at timestamptz
);
create unique index hudhud_visual_once on public.hudhud_visual_reviews(round,candidate,action) where undone_at is null;
create index hudhud_visual_rank on public.hudhud_visual_reviews(context_key,created_at desc) where undone_at is null and not held_out;
create index hudhud_visual_owner_history on public.hudhud_visual_reviews(owner_id,created_at desc) where undone_at is null;
alter table public.hudhud_visual_owner enable row level security;
alter table public.hudhud_visual_reviews enable row level security;
revoke all on public.hudhud_visual_owner, public.hudhud_visual_reviews from public,anon,authenticated,service_role;
grant select on public.hudhud_visual_owner to service_role;
grant select,insert on public.hudhud_visual_reviews to service_role;
grant update(undone_at) on public.hudhud_visual_reviews to service_role;
