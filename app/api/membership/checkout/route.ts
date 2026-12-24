import type Stripe from "stripe";
import {NextResponse} from "next/server";
import {adminDb,authenticatedUser,stripe,origin} from "../../../../lib/stripe-unlocked";
import {readSponsorPool,sponsorPoolEnabled} from "../../../../lib/server/sponsor-pool";
import {buildMembershipCheckoutItems,resolveMembershipCatalog,firstMonthCoupon,firstMonthEligible,
 fulfillPaidMembershipSession,isRecurring,membershipAmount,membershipConfig,validateMembershipPlan} from "../../../../lib/server/membership-payment";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const noStore={"Cache-Control":"no-store"};
let checkoutSetupLogged=false;

// Do not expose or record secret values. This log is intended to distinguish
// incorrect Stripe credential formats from missing webhook setup in Vercel.
function logUnavailableCheckoutConfiguration(){
 if(checkoutSetupLogged)return;
 checkoutSetupLogged=true;
 const key=process.env.STRIPE_SECRET_KEY||"";
 const webhook=process.env.STRIPE_WEBHOOK_SECRET||"";
 console.warn("[1muslim:membership-checkout] configuration disabled",{
  apiKeyPresent:Boolean(key),
  apiKeyAcceptedFormat:/^sk_(test|live)_/.test(key),
  apiKeyRestrictedFormat:/^rk_(test|live)_/.test(key),
  webhookSecretPresent:Boolean(webhook),
  webhookSigningSecretFormat:/^whsec_/.test(webhook),
  liveActivationFlag:process.env.MEMBERSHIP_LIVE_CHECKOUT_ENABLED==="true",
  vercelEnvironment:process.env.VERCEL_ENV||"unknown"
 });
}
export async function GET(req:Request){
 const config=membershipConfig();
 // Read-only live-catalog preflight. Report only booleans; never start
 // checkout, disclose credentials, or modify the payment switch.
 if((process.env.VERCEL_ENV==="production"||
    process.env.VERCEL_ENV==="preview"&&process.env.MEMBERSHIP_GUEST_TEST_ENABLED==="true")&&
    new URL(req.url).searchParams.get("readiness")==="1"){
  try{
   if(!/^(?:sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY||"")||!/^whsec_/.test(process.env.STRIPE_WEBHOOK_SECRET||""))throw Error("Live configuration missing");
   const s=stripe();const catalog=await resolveMembershipCatalog(s);
   await firstMonthCoupon(s,catalog.unlocked);
   const db=adminDb();const [orders,access,pool]=await Promise.all([
    db.from("membership_orders").select("id",{head:true,count:"exact"}).limit(1),
    db.from("membership_access").select("user_id",{head:true,count:"exact"}).limit(1),
    db.rpc("sponsor_pool_summary")]);
   if(orders.error||access.error||pool.error)throw Error("Ledger unavailable");
   return NextResponse.json({enabled:config.enabled,liveCatalogVerified:true,ledgerReachable:true,webhookSecretConfigured:true},{headers:noStore});
  }catch{return NextResponse.json({enabled:false,liveCatalogVerified:false,reason:"Live payment readiness could not be verified."},{status:503,headers:noStore});}
 }
 if(!config.enabled){logUnavailableCheckoutConfiguration();return NextResponse.json({enabled:false,reason:config.reason},{headers:noStore});}
 try{
  const s=stripe();const catalog=await resolveMembershipCatalog(s);
  await firstMonthCoupon(s,catalog.unlocked);
  return NextResponse.json({enabled:true,reason:null},{headers:noStore});
 }catch{
  return NextResponse.json({enabled:false,reason:"Secure checkout is awaiting catalog verification."},{headers:noStore});
 }
}
export async function POST(req:Request){
 // Explicit same-origin POST: no externally supplied price, customer, or
 // success URL ever reaches Stripe. User identity comes from verified cookies.
 const browserOrigin=req.headers.get("origin");
 if(browserOrigin&&browserOrigin!==origin(req))
  return NextResponse.json({error:"This checkout request must originate from 1Muslim.Live."},{status:403,headers:noStore});
 const user=await authenticatedUser();
 if(!user)return NextResponse.json({error:"Sign in to your 1Muslim.Live account to pay securely.",signinRequired:true},{status:401,headers:noStore});
 if(user.is_anonymous||(!user.email_confirmed_at&&!user.phone_confirmed_at))return NextResponse.json({error:"Verify your account contact before paying.",signinRequired:true},{status:403,headers:noStore});
 const config=membershipConfig();
 if(!config.enabled)return NextResponse.json({error:config.reason},{status:503,headers:noStore});
 let body:unknown;
 try{body=await req.json()}catch{return NextResponse.json({error:"Invalid checkout request"},{status:400,headers:noStore})}
 if(!body||typeof body!=="object"||Array.isArray(body))
  return NextResponse.json({error:"Invalid checkout request"},{status:400,headers:noStore});
 const params=body as Record<string,unknown>;
 const plan=validateMembershipPlan(params.plan);
 const sponsorCount=params.sponsorCount;
 if(!plan||!Number.isInteger(sponsorCount)||typeof sponsorCount!=="number"||
   sponsorCount<0||sponsorCount>100||plan==="sponsor"&&sponsorCount===0||plan!=="sponsor"&&sponsorCount!==0)
  return NextResponse.json({error:"Select a personal plan or a separate sponsorship of 1–100 lifetime places."},{status:400,headers:noStore});
 if(plan==="sponsor"&&!sponsorPoolEnabled())return NextResponse.json({error:"Sponsorship checkout is awaiting verification."},{status:503,headers:noStore});
 try{
  if(plan==="sponsor")await readSponsorPool();
  const db=adminDb();
  const [{data:access,error:accessError},{data:legacy,error:legacyError}]=await Promise.all([
   db.from("membership_access").select("security_access,stripe_customer_id,subscription_status").eq("user_id",user.id).maybeSingle(),
   db.from("unlocked_subscriptions").select("stripe_customer_id,status").eq("user_id",user.id).maybeSingle()
  ]);
  if(accessError||legacyError)throw Error("Cannot check existing memberships");
  const active=access?.subscription_status==="active"||access?.subscription_status==="trialing"||
   legacy?.status==="active"||legacy?.status==="trialing";
  if(isRecurring(plan)&&active)
   return NextResponse.json({error:"You already have an active membership. Use Manage billing instead of buying the same access twice.",alreadyMember:true},{status:409,headers:noStore});
  if(plan==="security"&&(access?.security_access||active))
   return NextResponse.json({error:"Security Access is already yours for life. You can sponsor another member without paying for yourself again.",alreadyMember:true},{status:409,headers:noStore});

  const welcome=plan==="unlocked"&&await firstMonthEligible(user.id);
  const expected=membershipAmount(plan,sponsorCount,welcome);
  const s=stripe();
  // Validate all three active Stripe catalog entries before opening or reusing any payment.
  const catalog=await resolveMembershipCatalog(s);
  const items=buildMembershipCheckoutItems(plan,sponsorCount,catalog);
  const catalogPriceId=items[0].price!;
  const couponId=welcome?await firstMonthCoupon(s,catalog.unlocked):null;
  // Reuse the member's still-open session. Without this, two browser tabs
  // can create multiple payable links before the first Stripe webhook lands.
  const {data:pending,error:pendingError}=await db.from("membership_orders")
   .select("stripe_checkout_session_id,plan,sponsor_count,amount_expected_cents")
   .eq("user_id",user.id).eq("status","pending")
   .order("created_at",{ascending:false}).limit(6);
  if(pendingError)throw Error("Unable to check pending payment sessions");
  for(const order of pending||[]){
   try{
    const prior=await s.checkout.sessions.retrieve(order.stripe_checkout_session_id);
    if(prior.status==="complete"&&prior.payment_status==="paid"){
     await fulfillPaidMembershipSession(prior);
     return NextResponse.json({error:"Your previous payment was completed. Refresh your membership before attempting another purchase.",alreadyMember:true},{status:409,headers:noStore});
    }
    if(prior.status==="expired"){
     const {error}=await db.from("membership_orders").update({status:"expired",updated_at:new Date().toISOString()}).eq("stripe_checkout_session_id",prior.id).eq("status","pending");
     if(error)throw Error("Unable to reconcile expired checkout");
     continue;
    }
    if(prior.status!=="open"||!prior.url)throw Error("Previous checkout is still processing");
    if(order.plan===plan&&order.sponsor_count===sponsorCount&&
      order.amount_expected_cents===expected&&prior.amount_total===expected&&prior.currency==="usd"&&
      prior.mode===(isRecurring(plan)?"subscription":"payment")&&
      prior.metadata?.membership_catalog==="v1"&&prior.metadata?.catalog_price_id===catalogPriceId&&prior.metadata?.welcome_offer===(welcome?"yes":"no"))
     return NextResponse.json({url:prior.url,amountCents:expected,currency:"usd",mode:prior.mode,reused:true},{headers:noStore});
    // Only one payable offer at a time for this member. If they choose a new
    // plan or sponsorship count, expire the older unpaid Stripe session.
    await s.checkout.sessions.expire(prior.id);
    const {error:expiryError}=await db.from("membership_orders").update({status:"expired",updated_at:new Date().toISOString()})
     .eq("stripe_checkout_session_id",prior.id).eq("status","pending");
    if(expiryError)throw Error("Could not reconcile previous checkout");
   }catch(e){
    throw Error("Previous checkout could not be verified or expired");
   }
  }
  let customer=access?.stripe_customer_id||legacy?.stripe_customer_id;
  if(!customer){
   const created=await s.customers.create({
    ...(user.email?{email:user.email}:{}),
    metadata:{supabase_user_id:user.id,site:"1Muslim.Live"}
   },{idempotencyKey:"1muslim-membership-customer-"+user.id});
   customer=created.id;
  }
  const metadata={membership_checkout:"v1",membership_catalog:"v1",catalog_price_id:catalogPriceId,welcome_offer:welcome?"yes":"no",plan,user_id:user.id,sponsor_count:String(sponsorCount),expected_cents:String(expected)};
  const recurring=isRecurring(plan);
  const checkoutParams:Stripe.Checkout.SessionCreateParams={
   mode:recurring?"subscription":"payment",customer,client_reference_id:user.id,
   line_items:items,metadata,
   // Stripe rejects allow_promotion_codes and discounts in the same session,
   // even when promotion codes are explicitly false. The eligible $5 welcome
   // discount is server-controlled; never allow customer-entered coupons.
   ...(couponId?{discounts:[{coupon:couponId}]}:{allow_promotion_codes:false}),
   // Stripe Managed Payments uses dynamic payment methods. A static card
   // list and custom submit message are both rejected by its Checkout API.
   // Preserve the merchant's existing Managed Payments settings; no
   // account-wide payment method, tax, or price settings are modified.
   // Sponsor copy stays on the product page: This does not purchase a personal subscription.
   billing_address_collection:"auto",
   ...(recurring?{subscription_data:{metadata}}:{payment_intent_data:{metadata}}),
   success_url:origin(req)+"/membership/complete?session_id={CHECKOUT_SESSION_ID}",
   cancel_url:origin(req)+(plan==="sponsor"?"/membership/sponsor?count="+sponsorCount:"/membership?plan="+encodeURIComponent(plan))+"&checkout=cancel"
  };
  const idempotencyKey=["1muslim-membership-v3",user.id,plan,sponsorCount,
   catalogPriceId,expected,Math.floor(Date.now()/30000)].join(":");
  const session=await s.checkout.sessions.create(checkoutParams,{idempotencyKey});
  if(session.livemode!==true||session.status!=="open"||!session.url||session.currency!=="usd"||session.amount_total!==expected||
   session.mode!==(recurring?"subscription":"payment")){
   try{await s.checkout.sessions.expire(session.id)}catch{}
   throw Error("Stripe's total did not match the advertised price");
  }
  const {error}=await db.from("membership_orders").insert({
   user_id:user.id,stripe_checkout_session_id:session.id,
   stripe_customer_id:customer,plan,sponsor_count:sponsorCount,
   amount_expected_cents:expected,currency:"usd",status:"pending"
  });
  if(error){
   // The same idempotency key may have been returned to a concurrent request.
   // Never expire a session already recorded for this member and exact quote.
   const {data:recorded,error:lookupError}=await db.from("membership_orders")
    .select("user_id,plan,sponsor_count,amount_expected_cents,status").eq("stripe_checkout_session_id",session.id).maybeSingle();
   if(!lookupError&&recorded?.user_id===user.id&&recorded.plan===plan&&recorded.sponsor_count===sponsorCount&&recorded.amount_expected_cents===expected&&recorded.status==="pending")
    return NextResponse.json({url:session.url,amountCents:expected,currency:"usd",mode:session.mode,reused:true},{headers:noStore});
   try{await s.checkout.sessions.expire(session.id)}catch{}
   throw Error("Checkout ledger storage failed: "+error.code);
  }
  return NextResponse.json({url:session.url,amountCents:expected,currency:"usd",mode:session.mode},{headers:noStore});
 }catch(e){
  console.error("1Muslim secure membership checkout creation failed",e instanceof Error?e.message:"unknown");
  return NextResponse.json({error:"Secure checkout could not be prepared. No payment has been taken. Please try again or contact support."},{status:503,headers:noStore});
 }
}
