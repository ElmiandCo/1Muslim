import {NextResponse} from "next/server";
import {authenticatedUser,stripe} from "../../../../lib/stripe-unlocked";
import {fulfillPaidMembershipSession} from "../../../../lib/server/membership-payment";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const user=await authenticatedUser();
 if(!user)return NextResponse.json({status:"signin",error:"Sign in to verify your purchase"},{status:401,headers:{"Cache-Control":"no-store"}});
 const id=new URL(req.url).searchParams.get("session_id")||"";
 if(process.env.VERCEL_ENV!=="production"||!/^cs_live_[A-Za-z0-9]{8,}$/.test(id))
  return NextResponse.json({error:"Invalid checkout reference"},{status:400});
 try{
  const session=await stripe().checkout.sessions.retrieve(id);
  if(session.client_reference_id!==user.id||session.metadata?.membership_checkout!=="v1")
   return NextResponse.json({error:"Checkout does not belong to this member"},{status:403});
  if(session.status==="expired")return NextResponse.json({status:"expired"},{headers:{"Cache-Control":"no-store"}});
  if(session.status!=="complete"||session.payment_status!=="paid")
   return NextResponse.json({status:"pending",message:"Payment is awaiting verification. Your membership is not active yet."},{headers:{"Cache-Control":"no-store"}});
  const fulfilled=await fulfillPaidMembershipSession(session);
  if(!fulfilled)throw Error("Membership payment not fulfilled");
  return NextResponse.json({
   status:"paid",plan:session.metadata.plan,
   sponsorCount:Number(session.metadata.sponsor_count||0),amountPaidCents:session.amount_total
  },{headers:{"Cache-Control":"no-store"}});
 }catch(e){
  console.error("membership success verification failed",e instanceof Error?e.message:"unknown");
  return NextResponse.json({status:"pending",message:"Payment verification is still processing. If Stripe charged you, do not pay again."},{status:503,headers:{"Cache-Control":"no-store"}});
 }
}
