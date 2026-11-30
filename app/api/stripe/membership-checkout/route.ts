import Stripe from "stripe";
import {NextResponse} from "next/server";
import {adminDb,authenticatedUser,stripe,origin} from "../../../../lib/stripe-unlocked";

export const runtime="nodejs";

export type MembershipPlan="lifetime"|"unlocked"|"business";
const PRODUCTS={
 lifetime:{product:"prod_ViyyPyiOWgTsHP",cents:100,interval:null,tax:"inclusive"},
 unlocked:{product:"prod_Viz7UmFNXYvTwi",cents:999,interval:"month",tax:"inclusive"},
 business:{product:"prod_VizBGSVCtQKfZj",cents:10000,interval:"year",tax:"exclusive"}
} as const;
const isPlan=(value:unknown):value is MembershipPlan=>typeof value==="string"&&Object.prototype.hasOwnProperty.call(PRODUCTS,value);
const positive=(status:string)=>status==="active"||status==="trialing"||status==="paid";

async function verifiedPrice(s:Stripe,plan:MembershipPlan):Promise<Stripe.Price|null>{
 const spec=PRODUCTS[plan];
 // Resolve by product and VERIFY exact amount, type, tax and interval on the Stripe server.
 // Never accept a price ID or amount from a browser. If $9.99 does not exist, fail closed.
 const list=await s.prices.list({product:spec.product,active:true,limit:100});
 return list.data.find(price=>price.active&&price.currency==="usd"&&price.unit_amount===spec.cents&&
  price.product===spec.product&&
  price.tax_behavior===spec.tax&&
  (spec.interval===null?(price.type==="one_time"&&!price.recurring):
    (price.type==="recurring"&&price.recurring?.interval===spec.interval&&price.recurring.interval_count===1)))||null;
}

export async function POST(req:Request){
 try{
  const requestOrigin=req.headers.get("origin");
  if(requestOrigin&&new URL(requestOrigin).origin!==new URL(req.url).origin)
   return NextResponse.json({error:"Request origin not allowed"},{status:403});
  let data:unknown;
  try{data=await req.json()}catch{return NextResponse.json({error:"Choose a membership"},{status:400})}
  const plan=typeof data==="object"&&data!==null&&"plan" in data?(data as {plan:unknown}).plan:null;
  if(!isPlan(plan))return NextResponse.json({error:"Invalid membership selection"},{status:400});
  const user=await authenticatedUser();
  if(!user)return NextResponse.json({error:"Sign in or join before checkout",signInRequired:true},{status:401});
  const db=adminDb();
  const [{data:memberships,error:membershipError},{data:legacy,error:legacyError}]=await Promise.all([
   db.from("membership_entitlements").select("plan,status,stripe_customer_id").eq("user_id",user.id),
   db.from("unlocked_subscriptions").select("status,stripe_customer_id").eq("user_id",user.id).maybeSingle()
  ]);
  if(membershipError||legacyError)throw membershipError||legacyError;
  if(memberships?.some(record=>record.plan===plan&&positive(record.status)))
   return NextResponse.json({error:"You already have this membership. Open your billing page to manage it."},{status:409});
  if(plan!=="lifetime"&&(legacy&&positive(legacy.status)||memberships?.some(record=>
      (record.plan==="unlocked"||record.plan==="business")&&positive(record.status))))
   return NextResponse.json({error:"You already have a premium subscription. Manage it before purchasing another."},{status:409});
  // Never collect real money until the signed Stripe webhook can record entitlements.
  if(!process.env.STRIPE_WEBHOOK_SECRET)
   return NextResponse.json({error:"Secure membership activation is not configured. No charge was made."},{status:503});
  const s=stripe();
  const price=await verifiedPrice(s,plan);
  if(!price)return NextResponse.json({error:"This membership is not ready for checkout at the advertised price. No charge has been made."},{status:503});
  const customerId=memberships?.find(x=>x.stripe_customer_id)?.stripe_customer_id||legacy?.stripe_customer_id;
  const customer=customerId||(
   await s.customers.create({email:user.email??undefined,metadata:{supabase_user_id:user.id}},
    {idempotencyKey:"1muslim-membership-customer-"+user.id})
  ).id;
  const mode=plan==="lifetime"?"payment":"subscription";
  const common={supabase_user_id:user.id,membership_plan:plan};
  const session=await s.checkout.sessions.create({
   mode,customer,line_items:[{price:price.id,quantity:1}],
   client_reference_id:user.id,
   metadata:common,
   ...(mode==="subscription"?{subscription_data:{metadata:common}}:{}),
   success_url:origin(req)+"/membership?checkout=success&session_id={CHECKOUT_SESSION_ID}",
   cancel_url:origin(req)+"/membership?checkout=cancel",
   allow_promotion_codes:false
  });
  if(!session.url)throw new Error("Stripe session did not return a checkout URL");
  return NextResponse.json({url:session.url},{headers:{"Cache-Control":"no-store"}});
 }catch(error){
  console.error("membership checkout failed",error);
  return NextResponse.json({error:"Secure checkout is temporarily unavailable. No charge was made."},{status:503});
 }
}
