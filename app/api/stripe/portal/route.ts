import {NextResponse} from "next/server";
import {adminDb,authenticatedUser,stripe,origin} from "../../../../lib/stripe-unlocked";
export const runtime="nodejs";
export async function POST(req:Request){
 try{
  const user=await authenticatedUser();
  if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
  const db=adminDb();
  const [{data:newMember,error:memberError},{data:legacy,error:legacyError}]=await Promise.all([
   db.from("membership_access").select("stripe_customer_id").eq("user_id",user.id).maybeSingle(),
   db.from("unlocked_subscriptions").select("stripe_customer_id").eq("user_id",user.id).maybeSingle()
  ]);
  if(memberError||legacyError)throw Error("Unable to verify Stripe customer");
  const customer=newMember?.stripe_customer_id||legacy?.stripe_customer_id;
  if(!customer)return NextResponse.json({error:"No billing account for this member"},{status:404});
  const session=await stripe().billingPortal.sessions.create({
   customer,return_url:origin(req)+"/membership"
  });
  return NextResponse.json({url:session.url},{headers:{"Cache-Control":"no-store"}});
 }catch(e){
  console.error("billing portal",e instanceof Error?e.message:"unknown");
  return NextResponse.json({error:"Billing portal unavailable"},{status:503});
 }
}
