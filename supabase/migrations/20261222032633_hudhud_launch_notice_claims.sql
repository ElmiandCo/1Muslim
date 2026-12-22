-- One global release announcement, no account identifier or user content.
create table if not exists public.hudhud_launch_notice_claims (
  release_key text primary key,
  claimed_at timestamptz not null default now(),
  constraint hudhud_launch_notice_key_length check (char_length(release_key) between 1 and 100)
);
alter table public.hudhud_launch_notice_claims enable row level security;
revoke all on table public.hudhud_launch_notice_claims from public, anon, authenticated, service_role;
grant select, insert on table public.hudhud_launch_notice_claims to service_role;
