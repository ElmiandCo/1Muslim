-- One dollar Lifetime Basic entitlement; future pricing tiers use the same schema.
-- Payment ownership is derived solely from verified Stripe webhooks using service-role credentials.
create table if not exists public.membership_entitlements (
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null check (plan in ('lifetime','unlocked','business')),
  status text not null check (status in ('paid','active','trialing','past_due','canceled','unpaid','incomplete','incomplete_expired','paused')),
  stripe_customer_id text not null,
  stripe_price_id text not null,
  stripe_checkout_session_id text,
  stripe_subscription_id text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id,plan),
  constraint membership_entitlement_lifetime_type check (
    (plan='lifetime' and stripe_subscription_id is null) or
    (plan<>'lifetime' and stripe_subscription_id is not null)
  )
);
create unique index if not exists membership_entitlement_checkout_uniq
  on public.membership_entitlements(stripe_checkout_session_id)
  where stripe_checkout_session_id is not null;
create unique index if not exists membership_entitlement_subscription_uniq
  on public.membership_entitlements(stripe_subscription_id)
  where stripe_subscription_id is not null;
create index if not exists membership_entitlements_customer_idx
  on public.membership_entitlements(stripe_customer_id);
alter table public.membership_entitlements enable row level security;
drop policy if exists "Members read their own membership status" on public.membership_entitlements;
create policy "Members read their own membership status" on public.membership_entitlements
  for select to authenticated using (user_id=(select auth.uid()));
revoke insert,update,delete on public.membership_entitlements from anon,authenticated;
grant select on public.membership_entitlements to authenticated;
