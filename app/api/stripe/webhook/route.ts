import Stripe from "stripe";
import {NextResponse} from "next/server";
import {adminDb,PRICE_ID,stripe} from "../../../../lib/stripe-unlocked";
export const runtime="nodejs";
export async function POST(req:Request) {
 const signature=req.headers.get("stripe-signature"), secret=process.env.STRIPE_WEBHOOK_SECRET;
 if(!signature||!secret)return NextResponse.json({error:"Webhook configuration missing"},{status:400});
 let event:Stripe.Event;
 try {event=stripe().webhooks.constructEvent(await req.text(),signature,secret);}catch{return NextResponse.json({error:"Invalid signature"},{status:400});}
 try {
 const db=adminDb(), s=stripe();
 if(event.type==="checkout.session.completed"){
  const session=event.data.object as Stripe.Checkout.Session;
  if(session.mode==="subscription"&&session.subscription&&session.client_reference_id){
   const sub=await s.subscriptions.retrieve(String(session.subscription));
   await sync(sub,session.client_reference_id,String(session.customer),db);
   await syncMembershipSubscription(sub,session.client_reference_id,String(session.customer),db,session.id);
  }
  if(session.mode==="payment"&&session.payment_status==="paid"){
   await syncLifetimeCheckout(session,db);
  }
 }
 if(event.type==="checkout.session.async_payment_succeeded"){
  await syncLifetimeCheckout(event.data.object as Stripe.Checkout.Session,db);
 }
 if(["customer.subscription.created","customer.subscription.updated","customer.subscription.deleted"].includes(event.type)){
  const sub=event.data.object as Stripe.Subscription;
  let userId=sub.metadata.supabase_user_id;
  if(!userId){const {data}=await db.from("unlocked_subscriptions").select("user_id").eq("stripe_subscription_id",sub.id).maybeSingle();userId=data?.user_id;}
  if(userId){
   await sync(sub,userId,String(sub.customer),db);
   await syncMembershipSubscription(sub,userId,String(sub.customer),db);
  }
 }
 if(event.type==="invoice.paid"||event.type==="invoice.payment_failed"){
  const invoice=event.data.object as Stripe.Invoice;
  const customerId=typeof invoice.customer==="string"?invoice.customer:invoice.customer?.id;
  if(customerId){const {data}=await db.from("unlocked_subscriptions").select("stripe_subscription_id").eq("stripe_customer_id",customerId).maybeSingle();
   if(data?.stripe_subscription_id){const sub=await s.subscriptions.retrieve(data.stripe_subscription_id);const userId=sub.metadata.supabase_user_id;if(userId){await sync(sub,userId,customerId,db);await syncMembershipSubscription(sub,userId,customerId,db);}}
  }
 }
 return NextResponse.json({received:true});
 }catch(e){console.error("stripe webhook processing failed",event.id,e);return NextResponse.json({error:"Retry webhook"},{status:500});}
}
async function sync(sub:Stripe.Subscription,userId:string,customerId:string,db:ReturnType<typeof adminDb>){
 if(!sub.items.data.some(item=>item.price.id===PRICE_ID))return;
 const {error}=await db.from("unlocked_subscriptions").upsert({user_id:userId,stripe_customer_id:customerId,stripe_subscription_id:sub.id,stripe_price_id:PRICE_ID,status:sub.status,cancel_at_period_end:sub.cancel_at_period_end,updated_at:new Date().toISOString()},{onConflict:"user_id"});
 if(error)throw error;
}

type BillingDb=ReturnType<typeof adminDb>;
const membershipPlans=["unlocked","business"] as const;
async function syncMembershipSubscription(sub:Stripe.Subscription,userId:string,customerId:string,db:BillingDb,sessionId?:string){
 const plan=sub.metadata?.membership_plan;
 if(!plan||!membershipPlans.includes(plan as typeof membershipPlans[number]))return;
 const item=sub.items.data.find(item=>item.price.product===
  (plan==="unlocked"?"prod_Viz7UmFNXYvTwi":"prod_VizBGSVCtQKfZj"));
 if(!item)return;
 const expected=plan==="unlocked"?999:10000;
 if(item.price.unit_amount!==expected||item.price.currency!=="usd"||
    item.price.recurring?.interval!==(plan==="unlocked"?"month":"year"))return;
 // A renewal or cancellation changes status, never claims entitlement from a browser.
 const {data:previous,error:lookupError}=await db.from("membership_entitlements")
  .select("stripe_subscription_id").eq("user_id",userId).eq("plan",plan).maybeSingle();
 if(lookupError)throw lookupError;
 // An out-of-order event for a replaced subscription cannot overwrite a newer purchase.
 if(previous?.stripe_subscription_id&&previous.stripe_subscription_id!==sub.id&&!sessionId)return;
 const values={user_id:userId,plan,status:sub.status,
  stripe_customer_id:customerId,stripe_subscription_id:sub.id,stripe_price_id:item.price.id,
  ...(sessionId?{stripe_checkout_session_id:sessionId}:{}),updated_at:new Date().toISOString()};
 const {error}=await db.from("membership_entitlements").upsert(values,{onConflict:"user_id,plan"});
 if(error)throw error;
}
async function syncLifetimeCheckout(session:Stripe.Checkout.Session,db:BillingDb){
 if(session.mode!=="payment"||session.payment_status!=="paid"||
    session.metadata?.membership_plan!=="lifetime"||!session.client_reference_id)return;
 const customer=typeof session.customer==="string"?session.customer:session.customer?.id;
 if(!customer)return;
 // Check the Stripe session's actual line items; never grant access on return URL alone.
 const items=await stripe().checkout.sessions.listLineItems(session.id,{limit:30});
 if(!items.data.some(item=>item.price?.id==="price_1UhX0EKDZ06Dc8d46GJhsw3V"&&
   item.price.unit_amount===100&&item.price.currency==="usd"))return;
 const {error}=await db.from("membership_entitlements").upsert({
   user_id:session.client_reference_id,plan:"lifetime",status:"paid",
   stripe_customer_id:customer,stripe_price_id:"price_1UhX0EKDZ06Dc8d46GJhsw3V",
   stripe_checkout_session_id:session.id,updated_at:new Date().toISOString()
 },{onConflict:"user_id,plan"});
 if(error)throw error;
}
