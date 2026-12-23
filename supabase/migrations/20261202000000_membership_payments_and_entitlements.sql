-- 1Muslim.Live membership fulfillment (idempotent, server-only).
-- No client may grant access, mark an order paid, or increment sponsorships.
create table if not exists public.membership_orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 stripe_checkout_session_id text not null unique,
 stripe_customer_id text,
 stripe_subscription_id text,
 stripe_payment_intent_id text,
 plan text not null check(plan in ('security','unlocked','pro','sponsor')),
 sponsor_count integer not null default 0 check(sponsor_count between 0 and 100),
 amount_expected_cents integer not null check(amount_expected_cents between 100 and 25000),
 amount_paid_cents integer,
 currency text not null default 'usd' check(currency='usd'),
 status text not null default 'pending' check(status in ('pending','paid','expired','refunded')),
 created_at timestamptz not null default now(),
 paid_at timestamptz,
 updated_at timestamptz not null default now()
);
create index if not exists membership_orders_user_idx on public.membership_orders(user_id,created_at desc);
create index if not exists membership_orders_subscription_idx on public.membership_orders(stripe_subscription_id);
create index if not exists membership_orders_payment_intent_idx on public.membership_orders(stripe_payment_intent_id);

create table if not exists public.membership_access (
 user_id uuid primary key references auth.users(id) on delete cascade,
 security_access boolean not null default false,
 security_verified_at timestamptz,
 plan text check(plan in ('unlocked','pro')),
 subscription_status text not null default 'inactive'
  check(subscription_status in ('inactive','incomplete','incomplete_expired','trialing','active','past_due','canceled','unpaid','paused')),
 stripe_customer_id text,
 stripe_subscription_id text,
 sponsor_credits integer not null default 0 check(sponsor_credits >= 0),
 updated_at timestamptz not null default now()
);
create index if not exists membership_access_customer_idx on public.membership_access(stripe_customer_id);

alter table public.membership_orders enable row level security;
alter table public.membership_access enable row level security;
revoke all on public.membership_orders from anon,authenticated;
revoke all on public.membership_access from anon,authenticated;
grant select on public.membership_orders to authenticated;
grant select on public.membership_access to authenticated;
drop policy if exists "Members view their own membership orders" on public.membership_orders;
create policy "Members view their own membership orders" on public.membership_orders
 for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "Members view their own membership access" on public.membership_access;
create policy "Members view their own membership access" on public.membership_access
 for select to authenticated using ((select auth.uid())=user_id);

-- Enforce paid total, user ownership, and a single sponsorship grant in the
-- same database transaction even if Stripe retries the signed webhook.
create or replace function public.fulfill_membership_checkout(
 p_session_id text,p_user_id uuid,p_customer_id text,
 p_subscription_id text,p_payment_intent_id text,p_amount_paid integer)
returns text language plpgsql security definer
set search_path=public,pg_temp as $$
declare
 paid_order public.membership_orders%rowtype;
begin
 select * into paid_order from public.membership_orders
  where stripe_checkout_session_id=p_session_id for update;
 if not found then raise exception 'Unknown Stripe checkout session'; end if;
 if paid_order.user_id is distinct from p_user_id
   or p_user_id is null
   or p_customer_id is null
   or p_amount_paid is distinct from paid_order.amount_expected_cents
   or paid_order.currency <> 'usd' then
  raise exception 'Membership checkout verification mismatch';
 end if;
 if paid_order.plan in ('unlocked','pro') and p_subscription_id is null then
  raise exception 'Missing paid membership subscription';
 end if;
 if paid_order.plan in ('security','sponsor') and p_subscription_id is not null then
  raise exception 'Unexpected subscription on one-time checkout';
 end if;
 if paid_order.status='paid' then return 'already_paid'; end if;
 if paid_order.status<>'pending' then raise exception 'Order no longer payable'; end if;

 update public.membership_orders set
  stripe_customer_id=p_customer_id,
  stripe_subscription_id=p_subscription_id,
  stripe_payment_intent_id=p_payment_intent_id,
  amount_paid_cents=p_amount_paid,status='paid',
  paid_at=now(),updated_at=now()
 where id=paid_order.id;

 insert into public.membership_access(
  user_id,security_access,security_verified_at,plan,subscription_status,
  stripe_customer_id,stripe_subscription_id,sponsor_credits,updated_at
 ) values(
  p_user_id,paid_order.plan<>'sponsor',
  case when paid_order.plan<>'sponsor' then now() else null end,
  case when paid_order.plan in ('unlocked','pro') then paid_order.plan else null end,
  case when paid_order.plan in ('unlocked','pro') then 'active' else 'inactive' end,
  p_customer_id,p_subscription_id,paid_order.sponsor_count,now()
 )
 on conflict(user_id) do update set
  security_access=public.membership_access.security_access or excluded.security_access,
  security_verified_at=coalesce(public.membership_access.security_verified_at,excluded.security_verified_at),
  plan=coalesce(excluded.plan,public.membership_access.plan),
  subscription_status=case when excluded.plan is not null then excluded.subscription_status
    else public.membership_access.subscription_status end,
  stripe_customer_id=coalesce(excluded.stripe_customer_id,public.membership_access.stripe_customer_id),
  stripe_subscription_id=coalesce(excluded.stripe_subscription_id,public.membership_access.stripe_subscription_id),
  sponsor_credits=public.membership_access.sponsor_credits+excluded.sponsor_credits,
  updated_at=now();
 return 'fulfilled';
end;
$$;
revoke all on function public.fulfill_membership_checkout(text,uuid,text,text,text,integer)
 from public,anon,authenticated;
grant execute on function public.fulfill_membership_checkout(text,uuid,text,text,text,integer)
 to service_role;

-- Preserve existing legacy Unlocked subscribers while recognizing new paid plans.
create or replace function public.has_1muslim_unlocked()
returns boolean language sql stable security definer
set search_path=public as $$
 select exists(select 1 from public.unlocked_subscriptions
  where user_id=auth.uid() and status in ('active','trialing'))
 or exists(select 1 from public.membership_access
  where user_id=auth.uid() and plan in ('unlocked','pro')
    and subscription_status in ('active','trialing'));
$$;
revoke all on function public.has_1muslim_unlocked() from public,anon;
grant execute on function public.has_1muslim_unlocked() to authenticated,service_role;
