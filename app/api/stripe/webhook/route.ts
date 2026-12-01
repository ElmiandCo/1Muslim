import Stripe from "stripe";
import {NextResponse} from "next/server";
import {adminDb,PRICE_ID,stripe} from "../../../../lib/stripe-unlocked";
import {LIFETIME_PRICE,isLifetimePrice} from "../../../../lib/hudhud-lifetime";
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
  if(session.mode==="payment"&&session.payment_status==="paid")await syncHudHudLifetime(session,db);
  if(session.mode==="subscription"&&session.subscription&&session.client_reference_id){
   const sub=await s.subscriptions.retrieve(String(session.subscription));
   await sync(sub,session.client_reference_id,String(session.customer),db);
  }
 }
 if(event.type==="checkout.session.async_payment_succeeded"){
  await syncHudHudLifetime(event.data.object as Stripe.Checkout.Session,db);
 }
 if(["customer.subscription.created","customer.subscription.updated","customer.subscription.deleted"].includes(event.type)){
  const sub=event.data.object as Stripe.Subscription;
  let userId=sub.metadata.supabase_user_id;
  if(!userId){const {data}=await db.from("unlocked_subscriptions").select("user_id").eq("stripe_subscription_id",sub.id).maybeSingle();userId=data?.user_id;}
  if(userId)await sync(sub,userId,String(sub.customer),db);
 }
 if(event.type==="invoice.paid"||event.type==="invoice.payment_failed"){
  const invoice=event.data.object as Stripe.Invoice;
  const customerId=typeof invoice.customer==="string"?invoice.customer:invoice.customer?.id;
  if(customerId){const {data}=await db.from("unlocked_subscriptions").select("stripe_subscription_id").eq("stripe_customer_id",customerId).maybeSingle();
   if(data?.stripe_subscription_id){const sub=await s.subscriptions.retrieve(data.stripe_subscription_id);const userId=sub.metadata.supabase_user_id;if(userId)await sync(sub,userId,customerId,db);}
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

async function syncHudHudLifetime(session:Stripe.Checkout.Session,db:ReturnType<typeof adminDb>){
 if(session.mode!=="payment"||session.payment_status!=="paid"||
  session.metadata?.membership_plan!=="lifetime"||!session.client_reference_id||
  session.metadata?.supabase_user_id!==session.client_reference_id||
  session.currency!=="usd"||session.amount_total!==100)return;
 if(!/^[a-f0-9-]{36}$/i.test(session.client_reference_id))return;
 const customer=typeof session.customer==="string"?session.customer:session.customer?.id;
 if(!customer)return;
 const items=await stripe().checkout.sessions.listLineItems(session.id,{limit:10});
 if(items.data.length!==1||items.data[0].quantity!==1||!isLifetimePrice(items.data[0].price)|| 
  items.data[0].price?.id!==LIFETIME_PRICE)return;
 const {error}=await db.from("membership_entitlements").upsert({
  user_id:session.client_reference_id,plan:"lifetime",status:"paid",
  stripe_customer_id:customer,stripe_price_id:LIFETIME_PRICE,
  stripe_checkout_session_id:session.id,updated_at:new Date().toISOString()
 },{onConflict:"user_id,plan"});
 if(error)throw error;
}
