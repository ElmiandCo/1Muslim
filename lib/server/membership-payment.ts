import type Stripe from "stripe";
import {adminDb} from "../stripe-unlocked";
import {reconcileSponsorSession} from "./sponsor-pool";
import {MEMBERSHIP_LOOKUP_KEYS,verifyMembershipCatalog,verifyLiveMembershipPriceIds,isLiveMembershipReceipt,type CatalogPlan} from "./membership-catalog.mjs";

export type MembershipPlan="security"|"unlocked"|"pro"|"sponsor";
export const MEMBERSHIP_PRICES={
 security:{name:"1Muslim.Live Security Access",cents:100,interval:null},
 unlocked:{name:"HudHud Unlocked",cents:1099,interval:"month"},
 pro:{name:"HudHud Pro",cents:10000,interval:"year"},
 sponsor:{name:"Sponsor 1Muslim.Live Security Access",cents:100,interval:null}
} as const;
export const FIRST_MONTH_DISCOUNT=500;
export const FIRST_MONTH_COUPON_ID="1muslim_unlocked_first_month_500_v2";

export async function firstMonthEligible(userId:string){
 const db=adminDb();
 const [{data:prior,error},{data:legacy,error:legacyError}]=await Promise.all([
  db.from("membership_orders").select("id").eq("user_id",userId).in("plan",["unlocked","pro"]).in("status",["paid","refunded"]).limit(1),
  db.from("unlocked_subscriptions").select("user_id").eq("user_id",userId).limit(1)
 ]);
 if(error||legacyError)throw Error("Unable to verify introductory offer eligibility");
 return !(prior?.length||legacy?.length);
}

export async function firstMonthCoupon(s:Stripe,monthlyPriceId:string){
 const [coupon,price]=await Promise.all([
  s.coupons.retrieve(FIRST_MONTH_COUPON_ID,{expand:["applies_to"]}),
  s.prices.retrieve(monthlyPriceId)
 ]);
 const productId=typeof price.product==="string"?price.product:price.product.id;
 if(!coupon.valid||coupon.amount_off!==FIRST_MONTH_DISCOUNT||coupon.currency!=="usd"||
   coupon.duration!=="once"||coupon.applies_to?.products?.length!==1||
   coupon.applies_to.products[0]!==productId||coupon.livemode!==price.livemode)
  throw Error("Stripe signup offer does not match approved monthly terms");
 return coupon.id;
}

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
 // Ordinary membership routes share the real ledger. The separate guest
 // diagnostic uses a dedicated test key and does not write this ledger.
 if(process.env.VERCEL_ENV!=="production")return {enabled:false,reason:"Use the isolated guest test checkout in preview."};
 return {enabled:true,reason:null};
}
export function validateMembershipPlan(value:unknown):MembershipPlan|null{
 return value==="security"||value==="unlocked"||value==="pro"||value==="sponsor"?value:null;
}
export function membershipAmount(plan:MembershipPlan,count:number,welcome=false){
 if(!Number.isInteger(count)||count<0||count>100||plan==="sponsor"&&count<1||plan!=="sponsor"&&count!==0)
  throw Error("Sponsorships must be separate one-time purchases of 1–100 places");
 return plan==="sponsor"?count*100:MEMBERSHIP_PRICES[plan].cents-(plan==="unlocked"&&welcome?FIRST_MONTH_DISCOUNT:0);
}
export async function resolveMembershipCatalog(s:Stripe){
 const liveMode=/^(?:sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY||"");
 const result=await s.prices.list({
  active:true,lookup_keys:Object.values(MEMBERSHIP_LOOKUP_KEYS),limit:10,expand:["data.product"]
 });
 if(result.has_more)throw Error("Membership catalog returned too many prices");
 const ids=verifyMembershipCatalog(result.data,MEMBERSHIP_PRICES,liveMode);
 return liveMode?verifyLiveMembershipPriceIds(ids):ids;
}
export function buildMembershipCheckoutItems(plan:MembershipPlan,sponsorCount:number,catalog:Record<CatalogPlan,string>){
 membershipAmount(plan,sponsorCount);
 // A sponsor funds the same $1 lifetime access unit for another member.
 // The checkout plan/quantity and separate sponsor ledger determine ownership.
 const price=catalog[plan==="sponsor"?"security":plan];
 if(!price)throw Error("Missing verified membership price");
 const lines:Stripe.Checkout.SessionCreateParams.LineItem[]=[{
  price,quantity:plan==="sponsor"?sponsorCount:1
 }];
 return lines;
}
export function isRecurring(plan:MembershipPlan){return plan==="unlocked"||plan==="pro"}
export async function fulfillPaidMembershipSession(session:Stripe.Checkout.Session){
 if(session.metadata?.membership_checkout!=="v1")return false;
 if(session.payment_status!=="paid")return false;
 if(process.env.VERCEL_ENV!=="production"||!isLiveMembershipReceipt(session)||session.status!=="complete")
  throw Error("Non-live or incomplete receipt cannot mutate the real membership ledger");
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
 const fulfilled=data==="fulfilled"||data==="already_paid";
 if(fulfilled&&plan==="sponsor")await reconcileSponsorSession(session);
 return fulfilled;
}
export async function syncNewMembershipSubscription(sub:Stripe.Subscription){
 if(sub.metadata?.membership_checkout!=="v1")return;
 if(process.env.VERCEL_ENV!=="production"||sub.livemode!==true)throw Error("Non-live membership subscription cannot mutate the real ledger");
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
