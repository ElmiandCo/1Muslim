import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {MEMBERSHIP_LOOKUP_KEYS,verifyMembershipCatalog} from "../lib/server/membership-catalog.mjs";
import {membershipPlanState,selectMembershipPlan} from "../app/lib/membership-plan-options.mjs";
import {adjustSponsorCount,canClaimSponsoredAccess,parseSponsorIntent,sponsorDragPose,sponsorReleaseTarget,stepSponsorSpring,isSponsorSpringResting} from "../app/lib/sponsor-card-interaction.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("approved server-owned $1/$5.99-first/$10.99-month/$100-year and separate sponsorship",()=>{
 const payment=read("lib/server/membership-payment.ts");
 const checkout=read("app/api/membership/checkout/route.ts");
 assert.match(payment,/security:\{name:"1Muslim\.Live Security Access",cents:100,interval:null\}/);
 assert.match(payment,/unlocked:\{name:"HudHud Unlocked",cents:1099,interval:"month"\}/);
 assert.match(payment,/pro:\{name:"HudHud Pro",cents:10000,interval:"year"\}/);
 assert.match(payment,/membershipAmount\(plan:MembershipPlan,count:number,welcome=false\)/);
 assert.match(checkout,/const expected=membershipAmount\(plan,sponsorCount,welcome\)/);
 assert.match(checkout,/session\.amount_total!==expected/);
 assert.match(checkout,/allow_promotion_codes:false/);
 assert.match(payment,/FIRST_MONTH_DISCOUNT=500/);
 assert.match(payment,/coupon\.duration!=="once"/);
 assert.match(payment,/coupon\.applies_to\.products\[0\]!==productId/);
 assert.match(checkout,/plan==="unlocked"&&await firstMonthEligible\(user\.id\)/);
 assert.match(checkout,/discounts:\[\{coupon:couponId\}\]/);
 assert.match(payment,/plan!=="sponsor"&&count!==0/);
 assert.match(payment,/plan==="sponsor"\?count\*100:MEMBERSHIP_PRICES\[plan\].cents/);
 assert.match(checkout,/plan!=="sponsor"&&sponsorCount!==0/);
 assert.doesNotMatch(checkout,/\bpayment_method_types\s*:/);
 assert.doesNotMatch(checkout,/\bcustom_text\s*:/);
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
 assert.match(ui,/FOR ME/i);
 assert.match(ui,/Visit the sponsor pool/);
 assert.match(ui,/sponsorCount/);
 assert.match(read("app/membership/sponsor/SponsorProduct.tsx"),/data.amountCents!==count\*100/);
 assert.match(ui,/validStripeCheckout\(result\.url\)/);
 assert.ok(ui.includes("MembershipAccountGate"));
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

test("sponsorship is paid, reconciled and redeemable exactly once by a verified account",()=>{
 const sql=read("docs/engineering/sponsor-pool-migration.sql");
 const server=read("lib/server/sponsor-pool.ts");
 const api=read("app/api/membership/sponsor/route.ts");
 const checkout=read("app/api/membership/checkout/route.ts");
 const hook=read("app/api/stripe/webhook/route.ts");
 const ui=read("app/membership/sponsor/SponsorProduct.tsx");
 assert.match(sql,/stripe_payment_intent_id text not null unique/);
 assert.match(sql,/recipient_id uuid unique references auth.users\(id\) on delete set null/);
 assert.match(sql,/alter table public.sponsor_pool_funding enable row level security/);
 assert.match(sql,/alter table public.sponsor_pool_claims enable row level security/);
 assert.match(sql,/revoke all on function public.sponsor_pool_claim\(uuid\) from public,anon,authenticated/);
 assert.match(sql,/grant execute on function public.sponsor_pool_claim\(uuid\) to service_role/);
 assert.match(sql,/greatest\(funded-claimed,0\)/);
 assert.match(sql,/pg_advisory_xact_lock\(hashtextextended\('1muslim-sponsor-pool-v1',0\)\)/);
 assert.match(sql,/order_row.status<>'paid' or order_row.plan<>'sponsor'/);
 assert.match(sql,/order_row.sponsor_count\*100<>p_gross_cents/);
 assert.match(sql,/least\(public.sponsor_pool_funding.eligible_places,excluded.eligible_places\)/);
 assert.match(sql,/Previous checkout still pending/);
 assert.match(sql,/return 'already_access'/);
 assert.match(sql,/return 'empty'/);
 assert.match(sql,/insert into public.sponsor_pool_claims\(recipient_id\) values\(p_user_id\)/);
 assert.match(sql,/security_access=true,security_verified_at=/);
 assert.doesNotMatch(sql,/grant execute on function public.sponsor_pool_claim\(uuid\) to authenticated/);
 assert.match(server,/pi.status!=="succeeded"/);
 assert.match(server,/charge.amount_refunded/);
 assert.match(server,/block\|\|charge.disputed/);
 assert.match(server,/session.payment_status!=="paid"/);
 assert.match(hook,/charge\.refunded/);
 assert.match(hook,/charge\.dispute\.created/);
 assert.match(api,/req.headers.get\("origin"\)!==origin\(req\)/);
 assert.match(api,/await authenticatedUser\(\)/);
 assert.match(api,/user.is_anonymous/);
 assert.match(api,/user.email_confirmed_at/);
 assert.match(api,/p_user_id:user.id/);
 assert.match(api,/available:null/);
 assert.match(checkout,/plan==="sponsor"&&!sponsorPoolEnabled\(\)/);
 assert.match(ui,/plan:"sponsor",sponsorCount:count/);
 assert.match(ui,/data.amountCents!==count\*100/);
 assert.match(ui,/Claim Free Lifetime Access/);
 assert.match(ui,/Pay the \$1 yourself instead/);
 assert.match(ui,/cannot buy HudHud monthly or annual subscriptions/);
 assert.doesNotMatch(ui,/SUPABASE_SERVICE_ROLE_KEY|STRIPE_SECRET_KEY/);
});

const catalogTerms={
 security:{cents:100,interval:null},unlocked:{cents:1099,interval:"month"},pro:{cents:10000,interval:"year"}
};
const fixtureCatalog=(liveMode=true)=>Object.entries(MEMBERSHIP_LOOKUP_KEYS).map(([plan,key])=>{
 const rule=catalogTerms[plan];
 return {id:"price_"+plan,lookup_key:key,active:true,livemode:liveMode,currency:"usd",
  unit_amount:rule.cents,billing_scheme:"per_unit",custom_unit_amount:null,transform_quantity:null,
  type:rule.interval?"recurring":"one_time",recurring:rule.interval?
   {interval:rule.interval,interval_count:1,usage_type:"licensed"}:null,
  product:{id:"prod_"+plan,active:true,livemode:liveMode,default_price:"price_"+plan}};
});
test("Stripe catalog validation accepts exact active default prices in the selected mode",()=>{
 assert.deepEqual(verifyMembershipCatalog(fixtureCatalog(),catalogTerms,true),
  {security:"price_security",unlocked:"price_unlocked",pro:"price_pro"});
 assert.deepEqual(verifyMembershipCatalog(fixtureCatalog(false),catalogTerms,false),
  {security:"price_security",unlocked:"price_unlocked",pro:"price_pro"});
});
test("catalog drift, missing prices, wrong interval, inactive products and wrong mode fail closed",()=>{
 const mutations=[
  p=>p.pop(),p=>p.push({...p[0]}),p=>p[1].unit_amount=999,
  p=>p[1].recurring.interval="year",p=>p[1].recurring.interval_count=2,
  p=>p[1].recurring.usage_type="metered",p=>p[1].currency="eur",
  p=>p[0].active=false,p=>p[0].livemode=false,
  p=>p[0].product.active=false,p=>p[0].product.default_price="price_old",
  p=>p[0].product.livemode=false,p=>p[0].product="prod_unexpanded",
  p=>p[2].product.id=p[0].product.id,p=>p[0].custom_unit_amount={minimum:100},
  p=>p[1].transform_quantity={divide_by:2,round:"up"}
 ];
 for(const mutate of mutations){const prices=fixtureCatalog();mutate(prices);
  assert.throws(()=>verifyMembershipCatalog(prices,catalogTerms,true),/Membership catalog/);}
 assert.throws(()=>verifyMembershipCatalog(fixtureCatalog(false),catalogTerms,true),/Membership catalog/);
});
test("checkout resolves the real catalog and never creates inline prices or reuses stale offers",()=>{
 const server=read("lib/server/membership-payment.ts");
 const route=read("app/api/membership/checkout/route.ts");
 assert.ok(server.includes("lookup_keys:Object.values(MEMBERSHIP_LOOKUP_KEYS)"));
 assert.ok(server.includes('expand:["data.product"]'));
 assert.ok(server.includes('price,quantity:plan==="sponsor"?sponsorCount:1'));
 assert.doesNotMatch(server,/price_data|product_data/);
 assert.ok(route.includes("await resolveMembershipCatalog(s)"));
 assert.ok(route.includes("const catalog=await resolveMembershipCatalog(s)"));
 assert.ok(route.indexOf("const catalog=await resolveMembershipCatalog(s)")<route.indexOf("s.checkout.sessions.create("));
 assert.ok(route.includes('prior.metadata?.catalog_price_id===catalogPriceId'));
 assert.ok(route.includes('prior.metadata?.membership_catalog==="v1"'));
 assert.ok(route.includes("catalogPriceId,expected,"));
 assert.ok(route.includes("This does not purchase a personal subscription."));
});

test("focused checkout hides the complete floating launcher and preserves authenticated plan selection",()=>{
 const ui=read("app/membership/MembershipCheckoutPreview.tsx");
 const page=read("app/membership/page.tsx");
 const css=read("app/membership/membership-product.css");
 const launcher=read("app/components/HudHudChatLauncher.tsx");
 assert.ok(launcher.includes('if(route==="/membership"||route?.startsWith("/membership/"))return null'));
 assert.ok(launcher.includes("return <HudHudChatLauncherActive/>"));
 assert.ok(page.includes("mp-checkoutPage"));
 assert.ok(css.includes(".mp-planSelector{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))"));
 assert.ok(ui.includes('if(r.status===401){setAuth("guest");return}'));
 assert.ok(ui.includes('auth==="guest"?<button type="button" className="mp-primary" aria-expanded={signinOpen}'));
 assert.ok(ui.includes('"/membership?plan="+tier'));
 assert.ok(ui.includes('auth==="member"&&checkoutReady===true&&!owns&&quoteKnown&&!busy'));
 assert.ok(ui.includes('JSON.stringify({plan:tier,sponsorCount:0})'));
 assert.ok(ui.includes('result.amountCents!==plan.cents||result.currency!=="usd"'));
 assert.ok(ui.includes('checkoutReady===false&&'));
 assert.ok(ui.includes('setRefreshKey(n=>n+1)'));
});

test("guests can browse public membership and sponsorship pricing, but payment and completion stay authenticated",()=>{
 const middleware=read("utils/supabase/proxy.ts");
 const checkout=read("app/api/membership/checkout/route.ts");
 const sponsor=read("app/api/membership/sponsor/route.ts");
 assert.ok(middleware.includes('pathname === "/membership" || pathname === "/membership/sponsor"'));
 assert.ok(!middleware.includes('pathname.startsWith("/membership")'));
 assert.ok(!middleware.includes('pathname === "/membership/complete"'));
 assert.ok(checkout.includes('if(!user)return NextResponse.json'));
 assert.ok(sponsor.includes('if(!user)return json'));
});

test("focused payment routes hide the dock and use accessible plan icons",()=>{
 const nav=read("app/components/GlobalNavigation.tsx");
 const ui=read("app/membership/MembershipCheckoutPreview.tsx");
 assert.ok(nav.includes('if(pathname==="/membership"||pathname?.startsWith("/membership/"))return null;'));
 assert.ok(nav.indexOf('if(pathname==="/membership"')<nav.indexOf("return <GlobalNavigationActive/>"));
 assert.ok(ui.includes("<PlanIcon tier={option.id}/>"));
 assert.doesNotMatch(ui,/icon:"(?:◇|H|✦)"/);
 assert.ok(ui.includes("Card payments are temporarily unavailable. No payment has been taken."));
});
test("sponsor heart adds only to the chosen quantity; real pool changes only after verified payment",()=>{
 const ui=read("app/membership/sponsor/SponsorProduct.tsx");
 const css=read("app/membership/membership-product.css");
 assert.ok(ui.includes("useState(0)"));
 assert.ok(ui.includes("onClick={addPlace}"));
 assert.ok(ui.includes("setCount(n=>adjustSponsorCount(n,delta))"));
 assert.ok(ui.includes("const addPlace=()=>changeContribution(1)"));
 assert.ok(ui.includes("setHeartPulse(n=>n+1)"));
 assert.ok(ui.includes("one eligible Muslim lifetime basic access"));
 assert.ok(ui.includes("count<1||!pool?.checkoutEnabled"));
 assert.ok(ui.includes('pool?.available==null?"—":pool.available.toLocaleString("en-US")'));
 assert.ok(css.includes("@keyframes mp-heart-bounce"));
 assert.ok(css.includes(".mp-heartBounce{animation:none!important}"));
 const action=ui.slice(ui.indexOf("const changeContribution="),ui.indexOf("const signin="));
 assert.doesNotMatch(action,/setPool|fetch\(/);
});

test("purple membership keeps authentication local and retains payment provenance",()=>{
 const ui=read("app/membership/MembershipCheckoutPreview.tsx");
 const gate=read("app/membership/MembershipAccountGate.tsx");
 const sponsor=read("app/membership/sponsor/SponsorProduct.tsx");
 const status=read("app/api/stripe/status/route.ts");
 const callback=read("app/auth/callback/route.ts");
 const page=read("app/membership/page.tsx");
 assert.ok(page.includes("mp-checkoutPage"));
 assert.doesNotMatch(page,/membership2026|MembershipCommercialPreview/);
 assert.ok(ui.includes("returnTo={returnPath}"));
 assert.ok(ui.includes("securityFeePaid===true"));
 assert.ok(sponsor.includes('returnTo={"/membership/sponsor?count="+count+"&intent="+intent}'));
 assert.ok(gate.includes("SearchAuthFlow"));
 assert.ok(gate.includes("window.location.replace(localReturn())"));
 assert.ok(gate.includes("url.origin!==window.location.origin"));
 assert.ok(gate.includes("shahada_verified_at"));
 assert.ok(status.includes('.eq("user_id",user.id).eq("plan","security").eq("status","paid")'));
 assert.ok(status.includes('.eq("recipient_id",user.id).maybeSingle()'));
 assert.ok(status.includes("securityVerifiedAt:access?.security_verified_at||null"));
 assert.ok(callback.includes('target.searchParams.set("signin","1")'));
 assert.doesNotMatch(gate,/1muslim\.live|STRIPE_SECRET_KEY|service_role/);
});

test("signed-in plan options reflect existing lifetime and recurring entitlements without another charge",()=>{
 const unpaid={securityAccess:false,unlocked:false};
 const lifetime={securityAccess:true,unlocked:false};
 const monthly={securityAccess:true,unlocked:true,plan:"unlocked"};
 const annual={securityAccess:true,unlocked:true,plan:"pro"};
 const legacy={securityAccess:true,unlocked:true,plan:null};
 assert.equal(selectMembershipPlan(unpaid,null),"security");
 assert.equal(selectMembershipPlan(lifetime,null),"unlocked");
 assert.equal(selectMembershipPlan(monthly,null),"unlocked");
 assert.equal(selectMembershipPlan(annual,null),"pro");
 assert.equal(selectMembershipPlan(unpaid,"pro"),"pro");
 assert.equal(selectMembershipPlan(lifetime,"security"),"security");
 assert.equal(membershipPlanState(lifetime,"security"),"included");
 assert.equal(membershipPlanState(lifetime,"pro"),"available");
 assert.equal(membershipPlanState(monthly,"unlocked"),"current");
 assert.equal(membershipPlanState(monthly,"pro"),"manage");
 assert.equal(membershipPlanState(annual,"pro"),"current");
 assert.equal(membershipPlanState(annual,"unlocked"),"manage");
 assert.equal(membershipPlanState(legacy,"unlocked"),"manage");
 assert.equal(membershipPlanState(legacy,"pro"),"manage");
 assert.equal(membershipPlanState(unpaid,"security"),"available");
});
test("same-screen sign-in reverses into verified plan choices with distinct accessible lighting",()=>{
 const ui=read("app/membership/MembershipCheckoutPreview.tsx");
 const gate=read("app/membership/MembershipAccountGate.tsx");
 const css=read("app/membership/membership-product.css");
 assert.ok(ui.includes("onVerified={onVerifiedSignin}"));
 assert.ok(ui.includes("selectMembershipPlan(member,new URLSearchParams(window.location.search).get"));
 assert.ok(ui.includes('owns?"$0.00"'));
 assert.ok(ui.includes('data-plan={option.id}'));
 assert.ok(gate.includes("if(onVerified)onVerified();else window.location.replace(localReturn())"));
 assert.ok(css.includes("ease-in reverse both"));
 for(const id of ["security","unlocked","pro"])assert.ok(css.includes('.mp-choice[data-plan="'+id+'"]'));
 assert.ok(css.includes("prefers-reduced-motion:reduce"));
});

test("sponsorship card resists ordinary dragging and a strong flick completes a spin then settles forward",()=>{
 const gentle=sponsorDragPose(55,30,320);
 assert.ok(gentle.yaw>0&&gentle.yaw<45);
 assert.ok(gentle.pitch<0&&gentle.pitch>-14);
 assert.ok(Math.abs(sponsorDragPose(2000,2000,320).yaw)<=78);
 assert.equal(sponsorReleaseTarget(0,55,.2,320),0);
 assert.equal(sponsorReleaseTarget(0,80,1.1,320),360);
 assert.equal(sponsorReleaseTarget(0,-80,-1.1,320),-360);
 assert.equal(sponsorReleaseTarget(0,260,.1,320),360);
 for(const target of [-360,0,180,360]){
  let state={position:37,velocity:250};
  for(let i=0;i<240;i++)state=stepSponsorSpring(state,target,1000/60);
  assert.ok(isSponsorSpringResting(state,target));
 }
});
test("free shortcut selects the receiving action without paying or claiming and preserves intent across sign-in",()=>{
 const ui=read("app/membership/sponsor/SponsorProduct.tsx");
 const card=read("app/membership/sponsor/SponsorBalanceCard.tsx");
 const page=read("app/membership/sponsor/page.tsx");
 const css=read("app/membership/membership-product.css");
 assert.equal(parseSponsorIntent("receive"),"receive");
 assert.equal(parseSponsorIntent("external"),"give");
 assert.equal(canClaimSponsoredAccess({enabled:true,available:1}),true);
 for(const pool of [null,{enabled:false,available:2},{enabled:true,available:0},{enabled:true,available:null},{enabled:true,available:1.2}])assert.equal(canClaimSponsoredAccess(pool),false);
 assert.ok(ui.includes('onClick={()=>chooseIntent("receive",true)}'));
 assert.ok(ui.includes('freeAvailable?"Free":"Get sponsored"'));
 assert.ok(ui.includes('returnTo={"/membership/sponsor?count="+count+"&intent="+intent}'));
 assert.ok(ui.includes('scrollIntoView({behavior:'));
 assert.ok(ui.indexOf('<SponsorBalanceCard availableLabel=')<ui.indexOf('<SponsorLearningCarousel/>'));
 assert.ok(ui.indexOf('<SponsorLearningCarousel/>')<ui.indexOf('className="mp-primary mp-sponsorPay"'));
 assert.ok(ui.indexOf('<SponsorBalanceCard availableLabel=')<ui.indexOf('id="receive-access"'));
 assert.ok(ui.includes('Claim Free Lifetime Access'));
 assert.ok(page.includes("mp-sponsorPage"));
 assert.ok(card.includes("setPointerCapture"));
 assert.ok(card.includes("suppressClick"));
 assert.ok(card.includes('aria-label="Refresh confirmed sponsorship balance"'));
 assert.ok(card.includes("prefers-reduced-motion: reduce"));
 assert.ok(css.includes("backface-visibility:hidden"));
 assert.ok(css.includes("touch-action:pan-y"));
 const pick=ui.slice(ui.indexOf("const chooseIntent="),ui.indexOf("const refresh="));
 assert.doesNotMatch(pick,/fetch\(|\/api\/|void buy|void claim/);
 assert.doesNotMatch(card,/fetch\(|\/api\/|setPool/);
});

test("guest diagnostic cannot use a live key or run in production and never fulfills a real membership",async()=>{
 const {guestTestPreviewEnabled,guestTestKeyAllowed,guestTestSessionState}=await import("../lib/server/membership-guest-test.mjs");
 const preview={VERCEL_ENV:"preview",MEMBERSHIP_GUEST_TEST_ENABLED:"true",MEMBERSHIP_STRIPE_TEST_KEY:"rk_test_fixture"};
 assert.equal(guestTestPreviewEnabled(preview),true);
 assert.equal(guestTestKeyAllowed(preview),true);
 assert.equal(guestTestKeyAllowed({...preview,VERCEL_ENV:"production"}),false);
 assert.equal(guestTestKeyAllowed({...preview,MEMBERSHIP_GUEST_TEST_ENABLED:"false"}),false);
 assert.equal(guestTestKeyAllowed({...preview,MEMBERSHIP_STRIPE_TEST_KEY:"rk_live_fixture"}),false);
 assert.equal(guestTestKeyAllowed({...preview,MEMBERSHIP_STRIPE_TEST_KEY:"",STRIPE_SECRET_KEY:"sk_live_fixture"}),false);
 const claim="a".repeat(64);
 const paid={id:"cs_test_fixture",livemode:false,metadata:{guest_payment_diagnostic:"v1",browser_claim:claim,plan:"security"},currency:"usd",amount_total:100,mode:"payment",status:"complete",payment_status:"paid"};
 assert.deepEqual(guestTestSessionState(paid,claim),{state:"paid",plan:"security",amountCents:100,testMode:true});
 assert.equal(guestTestSessionState(paid,"b".repeat(64)),null);
 assert.equal(guestTestSessionState({...paid,livemode:true},claim),null);
 assert.equal(guestTestSessionState({...paid,id:"cs_live_fixture"},claim),null);
 assert.equal(guestTestSessionState({...paid,amount_total:99},claim),null);
 assert.equal(guestTestSessionState({...paid,metadata:{...paid.metadata,membership_checkout:"v1"}},claim),null);
 assert.equal(guestTestSessionState({...paid,payment_status:"unpaid"},claim).state,"pending");
 const route=read("app/api/membership/guest-test/route.ts");
 const page=read("app/membership/guest-test/page.tsx");
 const proxy=read("utils/supabase/proxy.ts");
 assert.ok(route.includes("new Stripe(process.env.MEMBERSHIP_STRIPE_TEST_KEY!)"));
 assert.ok(route.includes('req.headers.get("origin")!==origin'));
 assert.ok(route.includes("url.host!==process.env.VERCEL_URL"));
 assert.ok(route.includes("httpOnly:true"));
 assert.doesNotMatch(route,/adminDb\(|fulfillPaidMembershipSession|\.from\("membership_|auth\.signUp/);
 assert.ok(page.includes("if(!guestTestPreviewEnabled(process.env))notFound()"));
 assert.ok(proxy.includes('process.env.MEMBERSHIP_GUEST_TEST_ENABLED==="true"&&pathname === "/membership/guest-test"'));
});

test("paid guest test receipt binds to a verified account without modifying real membership",async()=>{
 const {guestTestReceiptLink}=await import("../lib/server/membership-guest-test.mjs");
 const browser="a".repeat(64),member="b".repeat(64),other="c".repeat(64);
 const paid={id:"cs_test_receipt",livemode:false,metadata:{guest_payment_diagnostic:"v1",browser_claim:browser,plan:"security"},currency:"usd",amount_total:100,mode:"payment",status:"complete",payment_status:"paid",customer_details:{email:"test@example.invalid"}};
 assert.equal(guestTestReceiptLink(paid,{}),null);
 assert.equal(guestTestReceiptLink(paid,{claimHash:browser}).canLink,false);
 assert.equal(guestTestReceiptLink(paid,{accountFingerprint:member,recoveryMatches:true}).canLink,true);
 assert.equal(guestTestReceiptLink(paid,{accountFingerprint:member,verifiedEmail:"TEST@example.invalid"}).canLink,true);
 assert.equal(guestTestReceiptLink(paid,{accountFingerprint:member,verifiedEmail:"wrong@example.invalid"}),null);
 assert.equal(guestTestReceiptLink({...paid,livemode:true},{accountFingerprint:member,recoveryMatches:true}),null);
 assert.equal(guestTestReceiptLink({...paid,payment_status:"unpaid"},{accountFingerprint:member,recoveryMatches:true}).canLink,false);
 const linked={...paid,metadata:{...paid.metadata,guest_test_account:member,guest_test_access:"lifetime"}};
 assert.equal(guestTestReceiptLink(linked,{accountFingerprint:member}).linked,true);
 assert.equal(guestTestReceiptLink(linked,{accountFingerprint:member}).access,"lifetime");
 assert.equal(guestTestReceiptLink(linked,{accountFingerprint:other,recoveryMatches:true}).conflict,true);
 assert.equal(guestTestReceiptLink(linked,{accountFingerprint:other,recoveryMatches:true}).access,null);
 const route=read("app/api/membership/guest-test/link/route.ts");
 assert.ok(route.includes("db.auth.getUser()"));
 assert.ok(route.includes("user.email_confirmed_at"));
 assert.ok(route.includes("timingSafeEqual"));
 assert.ok(route.includes("guestTestKeyAllowed(process.env)"));
 assert.ok(route.includes("intent.amount_received===amount"));
 assert.ok(route.includes("!charge.refunded&&!charge.disputed"));
 assert.ok(route.includes('idempotencyKey:"1muslim-test-account-link-v1:"+id'));
 assert.ok(route.includes("decision?.linked"));
 // The route uses Buffer.from only to perform constant-time token verification.
 assert.ok(route.includes('timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"))'));
 const withoutHashDecoding=route.replace('timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"))','constantTimeHashCompare(a,b)');
 assert.doesNotMatch(withoutHashDecoding,/adminDb\(|fulfillPaidMembershipSession|\.from\(|auth\.signUp|\.auth\.admin|\.rpc\(|\.auth\.updateUser/);
});

test("production checkout pins the correct live merchant catalog and rejects test ledger writes",async()=>{
 const {MEMBERSHIP_LIVE_PRICE_IDS,verifyLiveMembershipPriceIds,isLiveMembershipReceipt}=await import("../lib/server/membership-catalog.mjs");
 assert.deepEqual(verifyLiveMembershipPriceIds({...MEMBERSHIP_LIVE_PRICE_IDS}),MEMBERSHIP_LIVE_PRICE_IDS);
 for(const plan of ["security","unlocked","pro"])assert.throws(()=>verifyLiveMembershipPriceIds({...MEMBERSHIP_LIVE_PRICE_IDS,[plan]:"price_other_account"}),/merchant catalog mismatch/);
 assert.equal(isLiveMembershipReceipt({id:"cs_live_fixture",livemode:true}),true);
 for(const bad of [{id:"cs_test_fixture",livemode:false},{id:"cs_test_fixture",livemode:true},{id:"cs_live_fixture",livemode:false},null])assert.equal(isLiveMembershipReceipt(bad),false);
 const payment=read("lib/server/membership-payment.ts"),checkout=read("app/api/membership/checkout/route.ts");
 const hook=read("app/api/stripe/webhook/route.ts"),status=read("app/api/membership/status/route.ts");
 assert.ok(payment.includes("liveMode?verifyLiveMembershipPriceIds(ids):ids"));
 assert.ok(payment.includes('process.env.VERCEL_ENV!=="production"||!isLiveMembershipReceipt(session)'));
 assert.ok(payment.includes('process.env.VERCEL_ENV!=="production"||sub.livemode!==true'));
 assert.ok(hook.includes('process.env.VERCEL_ENV!=="production"||event.livemode!==true'));
 assert.ok(status.includes('process.env.VERCEL_ENV!=="production"||!/^cs_live_'));
 assert.ok(checkout.includes('session.livemode!==true||session.status!=="open"'));
 assert.ok(checkout.includes('user.is_anonymous||(!user.email_confirmed_at&&!user.phone_confirmed_at)'));
 const preflight=checkout.slice(checkout.indexOf("// Read-only live-catalog preflight."),checkout.indexOf("if(!config.enabled){logUnavailableCheckoutConfiguration"));
 assert.ok(preflight.includes("liveCatalogVerified:true,ledgerReachable:true"));
 assert.doesNotMatch(preflight,/checkout\.sessions\.create|\.insert\(|\.update\(|\.delete\(|fulfillPaidMembershipSession\(/);
});

test("Managed Payments checkout omits unsupported overrides and preserves quote and ledger safeguards",()=>{
 const route=read("app/api/membership/checkout/route.ts");
 const params=route.slice(route.indexOf("const checkoutParams:"),route.indexOf("const idempotencyKey="));
 assert.ok(params.includes("line_items:items,metadata,"));
 assert.ok(params.includes("...(couponId?{discounts:[{coupon:couponId}]}:{allow_promotion_codes:false})"));
 assert.doesNotMatch(params,/line_items:items,metadata,allow_promotion_codes:false/);
 assert.ok(params.includes("billing_address_collection:\"auto\""));
 assert.ok(params.includes("subscription_data:{metadata}"));
 assert.ok(params.includes("payment_intent_data:{metadata}"));
 assert.doesNotMatch(params,/\b(payment_method_types|payment_method_configuration|excluded_payment_method_types|adaptive_pricing|automatic_tax|custom_text|managed_payments)\s*:/);
 assert.match(route,/session\.amount_total!==expected/);
 assert.match(route,/session\.livemode!==true/);
 assert.match(route,/s\.checkout\.sessions\.expire\(session\.id\)/);
 assert.ok(route.indexOf('const {error}=await db.from("membership_orders").insert(')<route.lastIndexOf('return NextResponse.json({url:session.url,amountCents:expected'));
});

test("HudHud welcomes only a confirmed member with the correct purchased benefits",async()=>{
 const {membershipWelcome}=await import("../app/membership/complete/membership-welcome.mjs");
 for(const status of ["checking","pending","signin","expired","error"])assert.equal(membershipWelcome("security",status),null);
 const lifetime=membershipWelcome("security","paid");
 assert.match(lifetime,/Lifetime Security Access is now active/);
 assert.match(lifetime,/no recurring payment for Security Access/);
 assert.match(lifetime,/total allowance of 150 HudHud responses, including your previous usage/);
 assert.doesNotMatch(lifetime,/unlimited/i);
 assert.match(membershipWelcome("unlocked","paid"),/while your subscription stays active/);
 assert.match(membershipWelcome("pro","paid"),/annual HudHud Pro/);
 assert.match(membershipWelcome("sponsor","paid",3),/3 lifetime Security Access places/);
 assert.equal(membershipWelcome("sponsor","paid",0),null);
 assert.equal(membershipWelcome("unknown","paid"),null);
 const ui=read("app/membership/complete/MembershipCompleteClient.tsx"),voice=read("app/membership/complete/MembershipWelcome.tsx");
 assert.ok(ui.includes('response.ok&&payload.status==="paid"'));
 assert.ok(ui.includes("{speech&&<MembershipWelcome"));
 assert.ok(voice.includes("hudHudSpeakerOptedIn()"));
 assert.ok(voice.includes("if(manual)voice.prime()"));
 assert.ok(voice.includes("allowNativeFallback:false"));
 assert.ok(voice.includes("onOutput:"));
 assert.ok(voice.includes("player.current?.dispose()"));
 assert.ok(voice.includes('window.addEventListener("pagehide",stop)'));
 assert.doesNotMatch(voice,/getUserMedia|MediaRecorder|SpeechRecognition|api\/membership\/checkout|stripe\.|setHudHudVoiceEnabled/);
});

test("sponsor preset taps accumulate, minus decrements and reset clears without changing confirmed balance",()=>{
 let count=0;
 for(const delta of [1,3,5,10,5,3,1])count=adjustSponsorCount(count,delta);
 assert.equal(count,28);
 assert.equal(adjustSponsorCount(count,-1),27);
 assert.equal(adjustSponsorCount(count,"reset"),0);
 assert.equal(adjustSponsorCount(0,-1),0);
 assert.equal(adjustSponsorCount(99,5),100);
 assert.equal(adjustSponsorCount(100,1),100);
 assert.equal(adjustSponsorCount(12,NaN),12);
 const ui=read("app/membership/sponsor/SponsorProduct.tsx");
 assert.ok(ui.includes("onClick={()=>changeContribution(n)}"));
 assert.ok(ui.includes('onClick={()=>changeContribution("reset")}'));
 assert.ok(ui.includes("count+n>100"));
 assert.doesNotMatch(ui,/setCount\(n\);chooseIntent/);
 const gallery=read("app/membership/sponsor/SponsorLearningCarousel.tsx");
 assert.match(gallery,/onPointerDown/);
 assert.match(gallery,/onPointerUp/);
 assert.match(gallery,/not 1Muslim members or recipients/);
 const checkout=read("app/membership/MembershipCheckoutPreview.tsx");
 assert.match(checkout,/className="mp-sponsorStrip mp-sponsorPremium" data-plan=\{tier\}/);
 const css=read("app/membership/membership-product.css");
 assert.match(css,/mp-sponsorPremium\[data-plan="unlocked"\]/);
 assert.match(css,/mp-sponsorPremium\[data-plan="pro"\]/);
 assert.match(css,/mp-contribution-spring \.5s/);
});
