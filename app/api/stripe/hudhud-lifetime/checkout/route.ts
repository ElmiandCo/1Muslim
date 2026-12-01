import {NextResponse} from "next/server";
import {adminDb,authenticatedUser,stripe,origin} from "../../../../../lib/stripe-unlocked";
import {LIFETIME_PRICE,isLifetimePrice} from "../../../../../lib/hudhud-lifetime";
export const runtime="nodejs";
export async function POST(req:Request){
 try{
  const requestOrigin=req.headers.get("origin");
  if(requestOrigin&&new URL(requestOrigin).origin!==new URL(req.url).origin)
   return NextResponse.json({error:"Request origin not allowed"},{status:403});
  const user=await authenticatedUser();
  if(!user)return NextResponse.json({error:"Sign in to purchase Lifetime Basic",signInRequired:true},{status:401});
  if(!process.env.STRIPE_WEBHOOK_SECRET)
   return NextResponse.json({error:"Secure activation is not yet configured. No charge was made."},{status:503});
  const db=adminDb();
  const {data:existing,error}=await db.from("membership_entitlements")
   .select("status").eq("user_id",user.id).eq("plan","lifetime").maybeSingle();
  if(error)throw error;
  if(existing?.status==="paid")return NextResponse.json({alreadyPaid:true},{status:409});
  const s=stripe();
  const price=await s.prices.retrieve(LIFETIME_PRICE);
  if(!isLifetimePrice(price))
   return NextResponse.json({error:"The verified $1 lifetime price is unavailable. No charge was made."},{status:503});
  const customer=await s.customers.create({
   email:user.email||undefined,metadata:{supabase_user_id:user.id}
  },{idempotencyKey:"hudhud-lifetime-customer-v1-"+user.id});
  const session=await s.checkout.sessions.create({
   mode:"payment",
   customer:customer.id,
   client_reference_id:user.id,
   metadata:{supabase_user_id:user.id,membership_plan:"lifetime"},
   line_items:[{price:price.id,quantity:1}],
   success_url:origin(req)+"/hudhud?checkout=success&session_id={CHECKOUT_SESSION_ID}",
   cancel_url:origin(req)+"/hudhud?checkout=cancel",
   allow_promotion_codes:false
  });
  if(!session.url)throw Error("Missing Stripe checkout URL");
  return NextResponse.json({url:session.url},{headers:{"Cache-Control":"no-store"}});
 }catch(e){
  console.error("HudHud lifetime checkout error",e);
  return NextResponse.json({error:"Secure checkout is currently unavailable. No charge was made."},{status:503});
 }
}
