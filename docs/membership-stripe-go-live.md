# 1Muslim.Live — Stripe Membership Checkout Release Checklist

## Routes
- **Member enters:** Home access choice -> `/membership?plan=security` or Smart Deal tab -> `/membership?plan=<security|unlocked|pro>`.
- **Payment POST:** `/api/membership/checkout` (requires verified Supabase sign-in). Neither prices nor redirect URLs are accepted from the browser.
- **Stripe-hosted Checkout:** redirects to Stripe for a secure card payment, with Apple Pay if eligible.
- **Success:** `/membership/complete?session_id={CHECKOUT_SESSION_ID}`; server independently verifies Stripe and atomically records the entitlement.
- **Webhook:** `https://1muslim.live/api/stripe/webhook`. The existing Unlocked webhook is extended, **not replaced**.
- **Manage/cancel renewal:** existing `/api/stripe/portal` / `/unlocked`.

## Approved prices and exact reconciliation
| Option | Charged today | Recurring afterward | Stripe mode |
|---|---|---|---|
| Security Access | $1.00 | Never | payment |
| HudHud Unlocked | $5.99 (eligible first month) | $10.99 per month | subscription |
| HudHud Pro | $100.00 | $100.00 per year | subscription |
| Sponsor another member | $1.00 each, up to 100 | Never | one-time line item |
| Sponsor only | $1.00 * number of sponsored places | Never | payment |

New eligible subscribers receive $5 off the first invoice only via the verified Stripe coupon `1muslim_unlocked_first_month_500_v2`, configured in both live and test mode. The recurring catalog price remains $10.99/month. Prior paid monthly or annual membership and legacy subscription history disqualify the offer; lifetime Security Access alone does not. Ineligible members are quoted $10.99 before checkout. The coupon is restricted to the monthly product. No additional payment transactions were made. Existing subscriptions remain unchanged. The $100 annual plan saves $31.88 against twelve standard monthly payments, or $26.88 compared with the first-year signup offer. Sponsorship is a separate one-time purchase of $1 per place, never a subsidy toward subscriptions. See [sponsor pool release gates](engineering/sponsor-pool-launch.md).

## Canonical Stripe catalog (owner-approved, December 12, 2026)
New Checkout sessions use existing Stripe Price IDs resolved by these stable lookup keys, never inline price/product creation:
| Plan | Lookup key | Expected |
|---|---|---|
| Security Access | `1muslim_membership_security_lifetime` | USD 100 cents once |
| HudHud Unlocked | `1muslim_membership_unlocked_monthly` | USD 1099 cents every month |
| HudHud Pro | `1muslim_membership_pro_annual` | USD 10000 cents every year |

All three prices must be active, have the exact approved terms, use distinct active Products whose default prices match, and belong to the selected Stripe mode. A mismatch disables checkout; it never silently changes a charge. Seed equivalent lookup keys in the isolated sandbox before smoke tests. The production restricted key must have Prices and Products read permissions in addition to the existing Checkout and billing permissions. Sponsors purchase the same $1 lifetime-access unit in a separate, clearly labeled transaction; the sponsor ledger and plan metadata determine allocation, not the product alone. Existing paid subscriptions retain their original Price IDs and terms. No price migration or live charge is performed by this catalog change.

Live catalog reconciled: obsolete $10 monthly price archived; legacy $3.99 Unlocked and $299 Lifetime Pass products archived and their payment links inactive. Stripe requires archiving a legacy trial offer before the remaining $0/week and $3.99/month prices can be archived. Those prices have no current membership lookup key; this is an operator cleanup item, not a new checkout route.

## Production safeguards
1. Apply and verify migration `supabase/migrations/20261202000000_membership_payments_and_entitlements.sql`. It creates private-by-RLS order and access ledgers, and a `service_role`-only fulfillment RPC.
2. Select the correct Stripe merchant account. Check test mode first.
3. Configure Stripe webhook endpoint above to send:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `customer.subscription.created`, `.updated`, `.deleted`
   - `invoice.paid`, `invoice.payment_failed`
4. Save the webhook signing secret as **`STRIPE_WEBHOOK_SECRET`** in Vercel for each relevant environment. **Never** put secret keys in Next public variables, commits, screenshots, or user chat.
5. `STRIPE_SECRET_KEY` already exists in the project, but verify that it belongs to the *same merchant and mode* as the webhook. Do not inspect or publish its value.
6. Test in **Stripe test mode**, verify a $1 order, a $10.99 recurring subscription, a $100 annual subscription, one-time sponsored places, cancel, retry, expired checkout, and duplicate webhook events.
7. Verify `membership_orders.status='paid'` only after **signed** `payment_status='paid'` events; `membership_access.security_access=true` only from the trusted payment RPC; repeated webhooks do not increment `sponsor_credits` twice.
8. Only after all checks pass, add `MEMBERSHIP_LIVE_CHECKOUT_ENABLED=true` in **Vercel production** with a live Stripe secret and production webhook secret. Until then, the UI explicitly says checkout isn't enabled and the server rejects payment initiation.

### Important
The site has existing `/api/stripe/checkout` code for a **legacy $3.99 price**. Do not reuse it for the new approved membership plans. New Checkouts use `/api/membership/checkout`; existing legacy subscriptions continue through their original subscription IDs and billing portal. No bulk migration of existing subscribers is performed.

### Failure behavior
- Missing auth -> sign-in flow, preserving selected plan or separate sponsored-place quantity.
- Missing webhook or live enablement -> HTTP 503, **no Stripe Checkout Session created**.
- Stripe returns a different total from the quote -> expire session and reject; no ledger entry.
- Ledger insert fails -> expire newly created session and reject.
- Return page unauthenticated or unpaid -> never grant access or display payment as confirmed.
- Webhook retries -> atomically return `already_paid`, no duplicate sponsorships or reactivation.
- Cancel -> return to the member-selected plan and sponsorship quantity without payment.

## December 20 verification and separation
- The merchant's $1 Stripe test Checkout receipt completed and was linked to the owner's verified test account; persistent isolated activation (150 simulated responses) was independently confirmed in Stripe test metadata. No production entitlement or order was created.
- A rollback-only temporary clone of the deployed fulfillment and quota functions passed 13 assertions using the verified test receipt and synthetic monthly/annual cases, including duplicate fulfillment, wrong owner/amount rejection, and 10/50/150 limits. This is SQL fixture evidence, not a signed webhook delivery or a production account test.
- The live catalog is pinned to the three approved live Stripe Price IDs. Ordinary checkout, receipt fulfillment, and webhook processing cannot operate from a preview or accept test receipts into the real ledger. The separate guest test is still preview-only.
- Read-only `GET /api/membership/checkout?readiness=1` checks the deployed live catalog, coupon, ledger access and signing-secret configuration without opening a Checkout Session. Secret configuration is not proof of an actual signed webhook delivery. Keep sponsor and live payment flags off until the independent remaining release checks pass.

## December 20 production checkout compatibility repair
Live Stripe returned `Unsupported parameter: payment_method_types` on four authenticated checkout-start attempts because Managed Payments is enabled by default for this merchant. Membership Checkout now leaves payment-method selection to Stripe and omits the unsupported custom submit-message override; the sponsor explanation remains on the site. The merchant's account-level Managed Payments setting, product tax codes, prices, coupon, and existing fulfillment and duplicate-purchase safeguards are unchanged. This specifically repairs session creation, not proof of a completed live charge. Verify the first authenticated $1 purchase, signed webhook and ledger activation; recurring-plan tax and presentment-currency behavior still require end-to-end verification. Sponsorship remains disabled.
