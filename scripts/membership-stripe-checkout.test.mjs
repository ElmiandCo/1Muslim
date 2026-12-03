import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("approved server-owned $1/$5.99-first-month/$9.99-renewal/$100-year prices",()=>{
 const payment=read("lib/server/membership-payment.ts");
 const checkout=read("app/api/membership/checkout/route.ts");
 assert.match(payment,/security:\{name:"1Muslim\.Live Security Access",cents:100,interval:null\}/);
 assert.match(payment,/unlocked:\{name:"HudHud Unlocked",cents:999,interval:"month"\}/);
 assert.match(payment,/pro:\{name:"HudHud Pro",cents:10000,interval:"year"\}/);
 assert.match(payment,/FIRST_MONTH_DISCOUNT=400/);
 assert.match(payment,/duration:"once"/);
 assert.match(payment,/membershipAmount\(plan:MembershipPlan,count:number,firstMonth:boolean\)/);
 assert.match(payment,/firstMonth\?599:999/);
 assert.match(checkout,/const expected=membershipAmount\(plan,sponsorCount,welcome\)/);
 assert.match(checkout,/session\.amount_total!==expected/);
 assert.match(checkout,/discounts:\[\{coupon:couponId\}\]/);
 assert.match(checkout,/allow_promotion_codes:false/);
 assert.match(checkout,/payment_method_types:\["card"\]/);
 assert.match(checkout,/line_items:items/);
 assert.match(checkout,/const user=await authenticatedUser\(\)/);
 assert.match(checkout,/session\.currency!=="usd"/);
});

test("production cannot collect money with missing webhook or unapproved live key",()=>{
 const payment=read("lib/server/membership-payment.ts");
 const checkout=read("app/api/membership/checkout/route.ts");
 assert.match(payment,/const validWebhook=\/\^whsec_\//);
 assert.match(payment,/MEMBERSHIP_LIVE_CHECKOUT_ENABLED!=="true"/);
 assert.match(payment,/process\.env\.VERCEL_ENV==="production"&&\/\^\(\?:sk\|rk\)_test_\//);
 assert.match(checkout,/if\(!config\.enabled\)return NextResponse\.json/);
 assert.match(checkout,/const browserOrigin=req\.headers\.get\("origin"\)/);
 assert.match(checkout,/session\.amount_total!==expected/);
 assert.match(checkout,/stripe_checkout_session_id:session\.id/);
 assert.match(checkout,/s\.checkout\.sessions\.expire\(session\.id\)/);
});

test("paid webhook is source of truth; success page also verifies user and Stripe session",()=>{
 const hook=read("app/api/stripe/webhook/route.ts");
 const status=read("app/api/membership/status/route.ts");
 const payment=read("lib/server/membership-payment.ts");
 assert.match(hook,/webhooks\.constructEvent\(await req\.text\(\),signature,secret\)/);
 assert.match(hook,/checkout\.session\.async_payment_succeeded/);
 assert.match(hook,/await fulfillPaidMembershipSession\(session\)/);
 assert.match(hook,/await syncNewMembershipSubscription\(sub\)/);
 assert.match(status,/const user=await authenticatedUser\(\)/);
 assert.match(status,/session\.client_reference_id!==user\.id/);
 assert.match(status,/session\.payment_status!=="paid"/);
 assert.match(status,/fulfillPaidMembershipSession\(session\)/);
 assert.match(payment,/p_session_id:session\.id/);
 assert.match(payment,/p_amount_paid:session\.amount_total/);
 assert.match(payment,/if\(session\.payment_status!=="paid"\)return false/);
 assert.match(payment,/\.eq\("stripe_subscription_id",sub\.id\)/);
});

test("database grants no public payment fulfillment and only credits each paid order once",()=>{
 const migration=read("supabase/migrations/20261202000000_membership_payments_and_entitlements.sql");
 assert.match(migration,/public\.membership_orders/);
 assert.match(migration,/public\.membership_access/);
 assert.match(migration,/for select to authenticated using \(\(select auth\.uid\(\)\)=user_id\)/);
 assert.match(migration,/where stripe_checkout_session_id=p_session_id for update/);
 assert.match(migration,/if paid_order\.status='paid' then return 'already_paid'/);
 assert.match(migration,/p_amount_paid is distinct from paid_order\.amount_expected_cents/);
 assert.match(migration,/sponsor_credits=public\.membership_access\.sponsor_credits\+excluded\.sponsor_credits/);
 assert.match(migration,/revoke all on function public\.fulfill_membership_checkout/);
 assert.match(migration,/to service_role/);
 assert.match(migration,/has_1muslim_unlocked/);
});

test("member checkout offers sponsorship, signup return and verified Security Access badge",()=>{
 const ui=read("app/membership/MembershipCheckoutPreview.tsx");
 const complete=read("app/membership/complete/MembershipCompleteClient.tsx");
 const profile=read("app/profile/page.tsx");
 const home=read("app/search/page.tsx");
 assert.match(ui,/For me/);
 assert.match(ui,/Sponsor others/);
 assert.match(ui,/sponsorCount/);
 assert.match(ui,/\+sponsors\*100/);
 assert.match(ui,/validStripeCheckout\(result\.url\)/);
 assert.match(ui,/\/auth\?next=/);
 assert.match(ui,/alreadySecurity/);
 assert.match(complete,/status==="paid"/);
 assert.match(complete,/Do not pay twice/);
 assert.match(profile,/Security Access ✓ · Lifetime ID/);
 assert.match(home,/status\.securityAccess===true/);
});

test("disabled checkout writes diagnostics only as booleans, never logs Stripe credentials",()=>{
 const checkout=read("app/api/membership/checkout/route.ts");
 assert.match(checkout,/logUnavailableCheckoutConfiguration\(\)/);
 assert.match(checkout,/apiKeyAcceptedFormat:\/\^sk_\(test\|live\)_\//);
 assert.match(checkout,/webhookSecretPresent:Boolean\(webhook\)/);
 assert.match(checkout,/webhookSigningSecretFormat:\/\^whsec_\//);
 assert.match(checkout,/liveActivationFlag:process\.env\.MEMBERSHIP_LIVE_CHECKOUT_ENABLED==="true"/);
 assert.doesNotMatch(checkout,/console\.(?:warn|error|log)\([^;]*\b(?:STRIPE_SECRET_KEY|STRIPE_WEBHOOK_SECRET)\b/);
});

test("restricted Stripe credentials cannot bypass production live approval",()=>{
 const payment=read("lib/server/membership-payment.ts");
 assert.match(payment,/const validSecret=\/\^\(\?:sk\|rk\)_\(\?:test\|live\)_\//);
 assert.match(payment,/const validWebhook=\/\^whsec_\//);
 assert.match(payment,/\^\(\?:sk\|rk\)_live_/);
 assert.match(payment,/MEMBERSHIP_LIVE_CHECKOUT_ENABLED!=="true"/);
 assert.match(payment,/VERCEL_ENV==="production"&&\/\^\(\?:sk\|rk\)_test_/);
});
