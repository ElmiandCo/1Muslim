-- Server-verified HudHud question rewards: 5,000 for thoughtful and 10,000
-- for difficult multi-factor questions. Only the trusted backend can award.
-- This migration MUST be verified in a dedicated staging/test environment
-- before merging or applying to production; no browser-controlled XP.
create table if not exists public.hudhud_question_xp_awards (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 question_sha256 text not null check (question_sha256 ~ '^[a-f0-9]{64}$'),
 awarded_on date not null default ((now() at time zone 'UTC')::date),
 xp_awarded integer not null check (xp_awarded in (5000,10000)),
 awarded_at timestamptz not null default now(),
 unique (user_id,awarded_on,question_sha256)
);
create index if not exists hudhud_question_xp_member_day_idx
 on public.hudhud_question_xp_awards(user_id,awarded_on);
alter table public.hudhud_question_xp_awards enable row level security;
revoke all on public.hudhud_question_xp_awards from public,anon,authenticated;
grant select on public.hudhud_question_xp_awards to authenticated;
grant select,insert,update,delete on public.hudhud_question_xp_awards to service_role;
create policy "Members only read their own HudHud question awards"
 on public.hudhud_question_xp_awards for select to authenticated
 using ((select auth.uid())=user_id);
comment on table public.hudhud_question_xp_awards is
 'No private questions or audio stored; hashes prevent duplicate rewards. Daily limit of 3 awards enforced in RPC.';

create or replace function public.award_hudhud_thoughtful_question_xp(
 p_member uuid,p_question_sha256 text,p_amount integer
)
returns table(awarded integer,xp_total integer)
language plpgsql security invoker set search_path='' as $$
declare
 v_total integer;
 v_inserted boolean:=false;
 v_today date:=(now() at time zone 'UTC')::date;
begin
 if p_member is null or p_amount not in (5000,10000)
    or p_question_sha256 is null
    or p_question_sha256 !~ '^[a-f0-9]{64}$' then
   awarded:=0;xp_total:=0;return next;return;
 end if;
 -- This lock serializes requests across tabs/devices, preventing simultaneous
 -- awards from breaking the per-member daily cap.
 select coalesce(p.xp_total,0) into v_total
 from public.profiles p where p.id=p_member for update;
 if not found then awarded:=0;xp_total:=0;return next;return;end if;
 if (select count(*) from public.hudhud_question_xp_awards a
     where a.user_id=p_member and a.awarded_on=v_today)>=3 then
   awarded:=0;xp_total:=v_total;return next;return;
 end if;
 insert into public.hudhud_question_xp_awards(
  user_id,question_sha256,awarded_on,xp_awarded
 ) values (p_member,p_question_sha256,v_today,p_amount)
 on conflict (user_id,awarded_on,question_sha256) do nothing;
 v_inserted:=found;
 if v_inserted then
  update public.profiles p set xp_total=coalesce(p.xp_total,0)+p_amount
  where p.id=p_member returning p.xp_total into v_total;
 end if;
 awarded:=case when v_inserted then p_amount else 0 end;
 xp_total:=coalesce(v_total,0);
 return next;
end $$;
revoke all on function public.award_hudhud_thoughtful_question_xp(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.award_hudhud_thoughtful_question_xp(uuid,text,integer) to service_role;
