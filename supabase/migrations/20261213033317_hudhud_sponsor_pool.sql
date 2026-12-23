SET LOCAL lock_timeout='5s';

-- Review-ready additive migration. Apply with Supabase's named migration
-- workflow after staging tests; do not enable SPONSOR_POOL_ENABLED beforehand.
-- Monetary sponsorships are not user balances or transferable cash.
create table if not exists public.sponsor_pool_funding (
 stripe_checkout_session_id text primary key,
 stripe_payment_intent_id text not null unique,
 original_places integer not null check (original_places between 1 and 100),
 eligible_places integer not null check (eligible_places between 0 and original_places),
 updated_at timestamptz not null default now()
);
create table if not exists public.sponsor_pool_claims (
 id uuid primary key default gen_random_uuid(),
 recipient_id uuid unique references auth.users(id) on delete set null,
 claimed_at timestamptz not null default now()
);
alter table public.sponsor_pool_funding enable row level security;
alter table public.sponsor_pool_claims enable row level security;
revoke all on public.sponsor_pool_funding, public.sponsor_pool_claims from public,anon,authenticated;
grant select,insert,update on public.sponsor_pool_funding to service_role;
grant select,insert on public.sponsor_pool_claims to service_role;

create or replace function public.sponsor_pool_summary()
returns jsonb language sql stable security invoker set search_path=public,pg_temp as $$
 with totals as (
  select coalesce(sum(eligible_places),0)::bigint as funded from public.sponsor_pool_funding
 ), claims as (select count(*)::bigint as claimed from public.sponsor_pool_claims)
 select jsonb_build_object('available',greatest(funded-claimed,0),'claimed',claimed)
 from totals cross join claims;
$$;

-- Only the trusted server, after a signed Stripe event or authenticated
-- return-page check and fresh charge retrieval, may call this function.
-- Each original paid order can contribute only once. A refund/dispute
-- conservatively reduces future availability; redeemed lifetime access
-- remains intact. Restoration following a won dispute requires review.
create or replace function public.sponsor_pool_reconcile(
 p_session_id text,p_payment_intent_id text,p_gross_cents integer,
 p_refunded_cents integer,p_blocked boolean)
returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare
 existing public.sponsor_pool_funding%rowtype;
 order_row public.membership_orders%rowtype;
 places integer;
 eligible integer;
begin
 if p_session_id is null or p_payment_intent_id is null or
    p_gross_cents is null or p_gross_cents<100 or p_gross_cents>10000 or
    p_gross_cents%100<>0 or p_refunded_cents is null or
    p_refunded_cents<0 or p_refunded_cents>p_gross_cents or p_blocked is null
 then raise exception 'Invalid sponsorship funding'; end if;
 perform pg_advisory_xact_lock(hashtextextended('1muslim-sponsor-pool-v1',0));
 select * into existing from public.sponsor_pool_funding
 where stripe_payment_intent_id=p_payment_intent_id for update;
 if found then
  if existing.stripe_checkout_session_id<>p_session_id or
     existing.original_places*100<>p_gross_cents
  then raise exception 'Sponsorship funding identity mismatch'; end if;
  places:=existing.original_places;
 else
  select * into order_row from public.membership_orders
  where stripe_checkout_session_id=p_session_id;
  if not found or order_row.status<>'paid' or order_row.plan<>'sponsor' or
     order_row.currency<>'usd' or order_row.stripe_payment_intent_id is distinct from p_payment_intent_id or
     order_row.amount_paid_cents is distinct from p_gross_cents or
     order_row.amount_expected_cents<>p_gross_cents or order_row.sponsor_count*100<>p_gross_cents
  then raise exception 'Sponsorship order has not been verified'; end if;
  places:=order_row.sponsor_count;
 end if;
 eligible:=case when p_blocked then 0 else greatest(0,(p_gross_cents-p_refunded_cents)/100) end;
 insert into public.sponsor_pool_funding
 (stripe_checkout_session_id,stripe_payment_intent_id,original_places,eligible_places)
 values(p_session_id,p_payment_intent_id,places,least(places,eligible))
 on conflict(stripe_payment_intent_id) do update set
 eligible_places=least(public.sponsor_pool_funding.eligible_places,excluded.eligible_places),
 updated_at=now();
end;
$$;

-- Both claim and personal checkout insertion take the same member lock.
-- If the claim wins, an in-flight direct $1 checkout is rejected before
-- its URL is handed to the browser. If the checkout wins, claiming waits.
create or replace function public.sponsor_pool_guard_personal_order()
returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('1muslim-membership:'||new.user_id::text,0));
 if new.status='pending' and exists(
  select 1 from public.membership_orders where user_id=new.user_id and status='pending'
   and stripe_checkout_session_id<>new.stripe_checkout_session_id
 ) then raise exception 'Previous checkout still pending'; end if;
 if new.plan='security' and (
  exists(select 1 from public.membership_access where user_id=new.user_id and
   (security_access or subscription_status in ('active','trialing')))
  or exists(select 1 from public.unlocked_subscriptions where user_id=new.user_id and status in ('active','trialing'))
 ) then raise exception 'Lifetime access already granted'; end if;
 return new;
end;
$$;
drop trigger if exists sponsor_pool_guard_personal_order on public.membership_orders;
create trigger sponsor_pool_guard_personal_order before insert on public.membership_orders
for each row execute function public.sponsor_pool_guard_personal_order();

create or replace function public.sponsor_pool_claim(p_user_id uuid)
returns text language plpgsql security invoker set search_path=public,pg_temp as $$
declare eligible boolean; granted uuid;
begin
 if p_user_id is null then raise exception 'Verified member required'; end if;
 perform pg_advisory_xact_lock(hashtextextended('1muslim-membership:'||p_user_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('1muslim-sponsor-pool-v1',0));
 if exists(select 1 from public.sponsor_pool_claims where recipient_id=p_user_id)
 or exists(select 1 from public.membership_access where user_id=p_user_id and
   (security_access or subscription_status in ('active','trialing')))
 or exists(select 1 from public.unlocked_subscriptions where user_id=p_user_id and status in ('active','trialing'))
 then return 'already_access'; end if;
 if exists(select 1 from public.membership_orders where user_id=p_user_id and
   plan<>'sponsor' and status='pending')
 then return 'pending_checkout'; end if;
 select coalesce((public.sponsor_pool_summary()->>'available')::bigint,0)>0 into eligible;
 if not eligible then return 'empty'; end if;
 insert into public.membership_access(user_id,security_access,security_verified_at,updated_at)
 values(p_user_id,true,now(),now())
 on conflict(user_id) do update set
 security_access=true,security_verified_at=coalesce(public.membership_access.security_verified_at,now()),updated_at=now()
 where not public.membership_access.security_access
 and public.membership_access.subscription_status not in ('active','trialing')
 returning user_id into granted;
 if granted is null then return 'already_access'; end if;
 insert into public.sponsor_pool_claims(recipient_id) values(p_user_id);
 return 'claimed';
end;
$$;

revoke all on function public.sponsor_pool_summary() from public,anon,authenticated;
revoke all on function public.sponsor_pool_reconcile(text,text,integer,integer,boolean) from public,anon,authenticated;
revoke all on function public.sponsor_pool_guard_personal_order() from public,anon,authenticated;
revoke all on function public.sponsor_pool_claim(uuid) from public,anon,authenticated;
grant execute on function public.sponsor_pool_summary() to service_role;
grant execute on function public.sponsor_pool_reconcile(text,text,integer,integer,boolean) to service_role;
grant execute on function public.sponsor_pool_guard_personal_order() to service_role;
grant execute on function public.sponsor_pool_claim(uuid) to service_role;
