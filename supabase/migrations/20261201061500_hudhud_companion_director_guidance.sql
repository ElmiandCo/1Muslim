-- Two distinct HudHud account relationships. Assignment is service-only,
-- never self-asserted from client user_metadata.
create table if not exists public.hudhud_account_modes (
 user_id uuid primary key references auth.users(id) on delete cascade,
 mode text not null check (mode in ('companion','director')),
 assigned_by uuid references auth.users(id),
 assigned_at timestamptz not null default now()
);
create unique index if not exists hudhud_unique_account_mode on public.hudhud_account_modes(mode);
alter table public.hudhud_account_modes enable row level security;
revoke all on public.hudhud_account_modes from public,anon,authenticated;
grant select,insert,update,delete on public.hudhud_account_modes to service_role;

-- One currently published instruction for each non-security behavior category.
create table if not exists public.hudhud_global_guidance (
 category text primary key check(category in ('conversation','voice','presentation','learning')),
 instruction text not null check (length(instruction) between 8 and 900),
 revision integer not null default 1 check(revision>=1),
 changed_by uuid not null references auth.users(id),
 updated_at timestamptz not null default now()
);
alter table public.hudhud_global_guidance enable row level security;
revoke all on public.hudhud_global_guidance from public,anon,authenticated;
grant select,insert,update,delete on public.hudhud_global_guidance to service_role;

create table if not exists public.hudhud_global_guidance_audit (
 id bigint generated always as identity primary key,
 category text not null,
 instruction text not null,
 revision integer not null,
 changed_by uuid references auth.users(id),
 changed_at timestamptz not null default now()
);
alter table public.hudhud_global_guidance_audit enable row level security;
revoke all on public.hudhud_global_guidance_audit from public,anon,authenticated;
grant select,insert on public.hudhud_global_guidance_audit to service_role;
grant usage,select on sequence public.hudhud_global_guidance_audit_id_seq to service_role;

create or replace function public.record_hudhud_global_guidance_change()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
 insert into public.hudhud_global_guidance_audit(category,instruction,revision,changed_by)
 values(new.category,new.instruction,new.revision,new.changed_by);
 return new;
end;
$$;
revoke all on function public.record_hudhud_global_guidance_change() from public,anon,authenticated;
create or replace trigger trg_hudhud_global_guidance_audit
after insert or update on public.hudhud_global_guidance
for each row execute function public.record_hudhud_global_guidance_change();
