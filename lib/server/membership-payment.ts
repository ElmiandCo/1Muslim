import type Stripe from "stripe";
import {adminDb,stripe} from "../stripe-unlocked";

export type MembershipPlan="security"|"unlocked"|"pro"|"sponsor";
const USD="usd";
export const MEMBERSHIP_PRICES={
 security:{name:"1Muslim.Live Security Access",cents:100,interval:null},
 unlocked:{name:"HudHud Unlocked",cents:999,interval:"month"},
 pro:{name:"HudHud Pro",cents:10000,interval:"year"},
 sponsor:{name:"Sponsor 1Muslim.Live Security Access",cents:100,interval:null}
} as const;
const COUPON_ID="1muslim_unlocked_first_month_400_v1";
const FIRST_MONTH_DISCOUNT=400;

export function membershipConfig(){
 const key=process.env.STRIPE_SECRET_KEY||"";
 // Stripe supports standard sk_* and permission-scoped rk_* secret keys.
 // An rk_* key only works if the merchant granted the required Customers,
 // Checkout Sessions, Coupons, Subscriptions and Billing Portal permissions.
 const validSecret=/^(?:sk|rk)_(?:test|live)_/.test(key);
 const validWebhook=/^whsec_/.test(process.env.STRIPE_WEBHOOK_SECRET||"");
 if(!validSecret||!validWebhook)
  return {enabled:false,reason:"Secure Stripe checkout is not yet configured."};
 // IMPORTANT: restricted live keys must never bypass the same operator
 // approval required for standard live keys.
 if(/^(?:sk|rk)_live_/.test(key)&&process.env.MEMBERSHIP_LIVE_CHECKOUT_ENABLED!=="true")
  return {enabled:false,reason:"Live membership checkout is awaiting verification."};
 if(process.env.VERCEL_ENV==="production"&&/^(?:sk|rk)_test_/.test(key))
  return {enabled:false,reason:"Live Stripe keys are required for production checkout."};
 return {enabled:true,reason:null};
}
export function validateMembershipPlan(value:unknown):MembershipPlan|null{
 return value==="security"||value==="unlocked"||value==="pro"||value==="sponsor"?value:null;
}
export function membershipAmount(plan:MembershipPlan,count:number,firstMonth:boolean){
 if(!Number.isInteger(count)||count<0||count>100||plan==="sponsor"&&count<1)
  throw Error("Invalid number of sponsored memberships");
 const base=plan==="sponsor"?0:plan==="unlocked"?(firstMonth?599:999):MEMBERSHIP_PRICES[plan].cents;
 return base+count*100;
}
export async function firstMonthEligible(userId:string){
 const db=adminDb();
 const [{data:prior,error},{data:legacy,error:legacyError}]=await Promise.all([
  db.from("membership_orders").select("id").eq("user_id",userId).eq("plan","unlocked").eq("status","paid").limit(1),
  db.from("unlocked_subscriptions").select("user_id").eq("user_id",userId).limit(1)
 ]);
 if(error||legacyError)throw Error("Unable to verify existing membership billing");
 return !(prior?.length||legacy?.length);
}
export async function firstMonthCoupon(s:Stripe){
 let coupon:Stripe.Coupon;
 try{
  coupon=await s.coupons.retrieve(COUPON_ID) as Stripe.Coupon;
  if("deleted" in coupon&&coupon.deleted)throw Error("Membership first-month coupon deleted");
 }catch(e){
  const code=e&&typeof e==="object"&&"code" in e?String(e.code):"";
  if(code!=="resource_missing")throw e;
  try{
   coupon=await s.coupons.create({
    id:COUPON_ID,amount_off:FIRST_MONTH_DISCOUNT,currency:USD,duration:"once",
    name:"1Muslim.Live Unlocked · first month only"
   },{idempotencyKey:"membership-welcome-coupon-v1"});
  }catch(err){
   if(err&&typeof err==="object"&&"code" in err&&String(err.code)==="resource_already_exists")
    coupon=await s.coupons.retrieve(COUPON_ID) as Stripe.Coupon;
   else throw err;
  }
 }
 if(!coupon.valid||coupon.amount_off!==400||coupon.currency!=="usd"||coupon.duration!=="once")
  throw Error("First-month Stripe discount does not match the advertised plan");
 return coupon.id;
}
export function buildMembershipCheckoutItems(plan:MembershipPlan,sponsorCount:number){
 const lines:Stripe.Checkout.SessionCreateParams.LineItem[]=[];
 if(plan!=="sponsor"){
  const details=MEMBERSHIP_PRICES[plan];
  lines.push({quantity:1,price_data:{
   currency:USD,unit_amount:details.cents,
   product_data:{name:details.name,description:plan==="security"?
    "One-time, lifetime 1Muslim.Live Security Access":plan==="unlocked"?
    "First month $5.99 with a $4 one-time discount; then $9.99 every month":
    "Annual premium HudHud membership; $100 per year"},
   ...(details.interval?{recurring:{interval:details.interval}}:{})
  }});
 }
 if(sponsorCount){
  lines.push({quantity:sponsorCount,price_data:{
   currency:USD,unit_amount:100,
   product_data:{name:"Sponsor another member · lifetime access",
    description:"Each $1 funds one additional lifetime Security Access place"}
  }});
 }
 return lines;
}
export function isRecurring(plan:MembershipPlan){return plan==="unlocked"||plan==="pro"}
export async function fulfillPaidMembershipSession(session:Stripe.Checkout.Session){
 if(session.metadata?.membership_checkout!=="v1")return false;
 if(session.payment_status!=="paid")return false;
 const userId=session.client_reference_id;
 const customer=typeof session.customer==="string"?session.customer:session.customer?.id;
 const subscription=typeof session.subscription==="string"?session.subscription:session.subscription?.id||null;
 const paymentIntent=typeof session.payment_intent==="string"?session.payment_intent:session.payment_intent?.id||null;
 const plan=validateMembershipPlan(session.metadata?.plan);
 if(!userId||!customer||!plan||session.currency!=="usd"||
  session.amount_total===null||session.amount_total===undefined||
  (isRecurring(plan)!==(session.mode==="subscription")))
  throw Error("Stripe membership session failed server verification");
 const db=adminDb();
 const {data,error}=await db.rpc("fulfill_membership_checkout",{
  p_session_id:session.id,p_user_id:userId,p_customer_id:customer,
  p_subscription_id:subscription,p_payment_intent_id:paymentIntent,
  p_amount_paid:session.amount_total
 });
 if(error)throw Error("Membership fulfillment database rejected payment: "+error.code);
 return data==="fulfilled"||data==="already_paid";
}
export async function syncNewMembershipSubscription(sub:Stripe.Subscription){
 if(sub.metadata?.membership_checkout!=="v1")return;
 const db=adminDb();
 const allowed=["incomplete","incomplete_expired","trialing","active","past_due","canceled","unpaid","paused"];
 const status=allowed.includes(sub.status)?sub.status:"inactive";
 // Never create access from a subscription.created webhook before Checkout
 // has been paid and atomically fulfilled. Match the paid subscription ID.
 const {error}=await db.from("membership_access")
  .update({subscription_status:status,updated_at:new Date().toISOString()})
  .eq("stripe_subscription_id",sub.id);
 if(error)throw Error("Subscription access synchronization failed: "+error.code);
}
