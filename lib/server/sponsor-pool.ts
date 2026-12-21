
import type Stripe from "stripe";
import {adminDb,stripe} from "../stripe-unlocked";

export const sponsorPoolEnabled=()=>process.env.SPONSOR_POOL_ENABLED==="true";
const objectId=(value:string|{id:string}|null|undefined)=>typeof value==="string"?value:value?.id||null;

export async function readSponsorPool(){
 const {data,error}=await adminDb().rpc("sponsor_pool_summary");
 if(error||!data||!Number.isSafeInteger(data.available)||data.available<0||
    !Number.isSafeInteger(data.claimed)||data.claimed<0)throw Error("Sponsorship pool unavailable");
 return {available:data.available as number,claimed:data.claimed as number};
}

async function reconcileFunding(sessionId:string,pi:Stripe.PaymentIntent,block=false){
 const charge=typeof pi.latest_charge==="string"?await stripe().charges.retrieve(pi.latest_charge):pi.latest_charge;
 if(pi.status!=="succeeded"||pi.currency!=="usd"||!charge||!charge.paid||!charge.captured||
    charge.currency!=="usd"||objectId(charge.payment_intent)!==pi.id||
    charge.amount!==pi.amount_received||charge.amount_captured!==charge.amount||
    !Number.isSafeInteger(charge.amount_refunded))
  throw Error("Unable to verify sponsorship funding");
 const {error}=await adminDb().rpc("sponsor_pool_reconcile",{
  p_session_id:sessionId,p_payment_intent_id:pi.id,p_gross_cents:charge.amount,
  p_refunded_cents:charge.amount_refunded,p_blocked:block||charge.disputed
 });
 if(error)throw Error("Sponsorship ledger reconciliation failed: "+error.code);
}

export async function reconcileSponsorSession(session:Stripe.Checkout.Session){
 if(session.metadata?.membership_checkout!=="v1"||session.metadata.plan!=="sponsor"||
    session.status!=="complete"||session.payment_status!=="paid"||session.mode!=="payment")return;
 const id=objectId(session.payment_intent);
 if(!id)throw Error("Paid sponsorship is missing its PaymentIntent");
 const pi=await stripe().paymentIntents.retrieve(id,{expand:["latest_charge"]});
 if(pi.amount_received!==session.amount_total)throw Error("Sponsorship payment total mismatch");
 await reconcileFunding(session.id,pi);
}

export async function reconcileSponsorChargeEvent(event:Stripe.Event){
 const object=event.data.object as unknown as {
  payment_intent?:string|{id:string}|null;charge?:string|{id:string}|null
 };
 let piId=objectId(object.payment_intent);
 if(!piId&&objectId(object.charge)){
  const charge=await stripe().charges.retrieve(objectId(object.charge)!);
  piId=objectId(charge.payment_intent);
 }
 if(!piId)return;
 const pi=await stripe().paymentIntents.retrieve(piId,{expand:["latest_charge"]});
 // Do not make an unrelated Stripe charge into sponsorship credit.
 if(pi.metadata.membership_checkout!=="v1"||pi.metadata.plan!=="sponsor")return;
 const db=adminDb();
 const {data:funding,error:fundingError}=await db.from("sponsor_pool_funding")
  .select("stripe_checkout_session_id").eq("stripe_payment_intent_id",piId).maybeSingle();
 if(fundingError)throw Error("Sponsorship funding lookup failed");
 let sessionId=funding?.stripe_checkout_session_id;
 if(!sessionId){
  const {data:order,error}=await db.from("membership_orders").select("stripe_checkout_session_id,plan,status")
   .eq("stripe_payment_intent_id",piId).maybeSingle();
  if(error||!order||order.plan!=="sponsor"||order.status!=="paid")
   throw Error("Sponsorship order not ready; retry event");
  sessionId=order.stripe_checkout_session_id;
 }
 if(!sessionId)throw Error("Sponsorship session missing");
 await reconcileFunding(sessionId,pi,event.type==="charge.dispute.created"||event.type==="charge.dispute.funds_withdrawn");
}
