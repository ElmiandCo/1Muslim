
import {NextResponse} from "next/server";
import {adminDb,authenticatedUser,origin,stripe} from "../../../../lib/stripe-unlocked";
import {membershipConfig,fulfillPaidMembershipSession} from "../../../../lib/server/membership-payment";
import {readSponsorPool,sponsorPoolEnabled} from "../../../../lib/server/sponsor-pool";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"no-store"};
const json=(body:object,status=200)=>NextResponse.json(body,{status,headers});

export async function GET(){
 // The public aggregate is a read-only live preview, even before payments/claims are enabled.
 const enabled=sponsorPoolEnabled();
 try{return json({enabled,checkoutEnabled:enabled&&membershipConfig().enabled,...await readSponsorPool()})}
 catch{return json({enabled:false,checkoutEnabled:false,available:null,claimed:null},503)}
}

export async function POST(req:Request){
 if(req.headers.get("origin")!==origin(req))return json({error:"Request must originate from 1Muslim.Live."},403);
 const user=await authenticatedUser();
 if(!user)return json({signinRequired:true,error:"Sign in to claim one sponsored place."},401);
 if(user.is_anonymous||(!user.email_confirmed_at&&!user.phone_confirmed_at))
  return json({error:"Verify your account before claiming sponsored access."},403);
 if(!sponsorPoolEnabled())return json({error:"Sponsored access is not yet available."},503);
 try{
  const db=adminDb();
  // A pending direct payment must be resolved before using a sponsored place.
  // Expired sessions are reconciled; never cancel a live checkout silently.
  const {data:pending,error}=await db.from("membership_orders").select("stripe_checkout_session_id")
   .eq("user_id",user.id).eq("status","pending").neq("plan","sponsor").limit(25);
  if(error)throw Error("Pending checkout lookup failed");
  for(const row of pending||[]){
   const session=await stripe().checkout.sessions.retrieve(row.stripe_checkout_session_id);
   if(session.client_reference_id!==user.id)throw Error("Checkout ownership mismatch");
   if(session.status==="expired"){
    const {error:updateError}=await db.from("membership_orders").update({status:"expired",updated_at:new Date().toISOString()})
     .eq("stripe_checkout_session_id",session.id).eq("user_id",user.id).eq("status","pending");
    if(updateError)throw Error("Checkout expiry reconciliation failed");
   }else if(session.status==="complete"&&session.payment_status==="paid"){
    await fulfillPaidMembershipSession(session);
   }else return json({status:"pending_checkout",error:"A personal checkout is still open. Complete it or let it expire before claiming sponsored access."},409);
  }
  const {data,error:claimError}=await db.rpc("sponsor_pool_claim",{p_user_id:user.id});
  if(claimError)throw Error("Sponsored access claim failed");
  if(data==="claimed"||data==="already_access")return json({status:data,securityAccess:true});
  if(data==="empty")return json({status:data,error:"No sponsored places are available right now."},409);
  if(data==="pending_checkout")return json({status:data,error:"A personal checkout is still open."},409);
  throw Error("Unexpected sponsorship claim outcome");
 }catch(e){
  console.error("sponsor pool claim unavailable",e instanceof Error?e.message:"unknown");
  return json({error:"Unable to verify sponsored access right now. Please retry."},503);
 }
}
