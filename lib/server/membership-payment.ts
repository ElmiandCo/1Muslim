import type Stripe from "stripe";
import {adminDb} from "../stripe-unlocked";
import {reconcileSponsorSession} from "./sponsor-pool";

export type MembershipPlan="security"|"unlocked"|"pro"|"sponsor";
const USD="usd";
export const MEMBERSHIP_PRICES={
 security:{name:"1Muslim.Live Security Access",cents:100,interval:null},
 unlocked:{name:"HudHud Unlocked",cents:1099,interval:"month"},
 pro:{name:"HudHud Pro",cents:10000,interval:"year"},
 sponsor:{name:"Sponsor 1Muslim.Live Security Access",cents:100,interval:null}
} as const;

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
export function membershipAmount(plan:MembershipPlan,count:number){
 if(!Number.isInteger(count)||count<0||count>100||plan==="sponsor"&&count<1||plan!=="sponsor"&&count!==0)
  throw Error("Sponsorships must be separate one-time purchases of 1–100 places");
 return plan==="sponsor"?count*100:MEMBERSHIP_PRICES[plan].cents;
}
export function buildMembershipCheckoutItems(plan:MembershipPlan,sponsorCount:number){
 membershipAmount(plan,sponsorCount);
 const lines:Stripe.Checkout.SessionCreateParams.LineItem[]=[];
 if(plan!=="sponsor"){
  const details=MEMBERSHIP_PRICES[plan];
  lines.push({quantity:1,price_data:{
   currency:USD,unit_amount:details.cents,
   product_data:{name:details.name,description:plan==="security"?
    "One-time, lifetime 1Muslim.Live Security Access":plan==="unlocked"?
    "$10.99 every month; lifetime Security Access included":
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
 const fulfilled=data==="fulfilled"||data==="already_paid";
 if(fulfilled&&plan==="sponsor")await reconcileSponsorSession(session);
 return fulfilled;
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
