import {NextResponse} from "next/server";
import {adminDb,authenticatedUser} from "../../../../lib/stripe-unlocked";
import {firstMonthEligible} from "../../../../lib/server/membership-payment";
import {createClient} from "../../../../utils/supabase/server";
export const dynamic="force-dynamic";
export async function GET(){
 const user=await authenticatedUser();
 if(!user)return NextResponse.json({unlocked:false,securityAccess:false},{status:401});
 const db=await createClient();
 const [{data:unlocked,error:legacyError},{data:access,error:accessError}]=await Promise.all([
  db.rpc("has_1muslim_unlocked"),
  db.from("membership_access").select("security_access,security_verified_at,plan,subscription_status,sponsor_credits")
   .eq("user_id",user.id).maybeSingle()
 ]);
 if(legacyError||accessError){
  console.error("membership status error",legacyError?.code||accessError?.code);
  return NextResponse.json({error:"Membership status unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
 const isUnlocked=unlocked===true;
 const securityAccess=access?.security_access===true||isUnlocked;
 const welcomeEligible=await firstMonthEligible(user.id).catch(()=>null);
 // Payment provenance is read from the member-owned paid ledger, not a client flag.
 // Access and payment status are separate: a sponsor or subscription may cover the fee.
 let securityFeePaid:boolean|null=null;
 let securitySource:"self_paid"|"included"|"sponsored"|"legacy"|null=null;
 try{
  const {data:personal,error:personalError}=await db.from("membership_orders").select("paid_at").eq("user_id",user.id).eq("plan","security").eq("status","paid").order("paid_at",{ascending:true}).limit(1);
  if(personalError)throw personalError;
  securityFeePaid=Boolean(personal?.length);
  if(securityAccess&&securityFeePaid)securitySource="self_paid";
  else if(securityAccess){
   const [{data:sub,error:subError},{data:claim,error:claimError}]=await Promise.all([
    db.from("membership_orders").select("paid_at").eq("user_id",user.id).in("plan",["unlocked","pro"]).eq("status","paid").limit(1),
    // The private claims ledger is read only for this already authenticated member.
    adminDb().from("sponsor_pool_claims").select("claimed_at").eq("recipient_id",user.id).maybeSingle()
   ]);
   if(subError||claimError)throw Error("Entitlement source unavailable");
   securitySource=claim?"sponsored":sub?.length?"included":"legacy";
  }
 }catch{ /* Unknown provenance is not a reason to grant or revoke access. */ }
 return NextResponse.json({
  unlocked:isUnlocked,securityAccess,securityFeePaid,securitySource,securityVerifiedAt:access?.security_verified_at||null,
  plan:access?.plan||null,subscriptionStatus:access?.subscription_status||null,
  sponsorCredits:access?.sponsor_credits||0,welcomeEligible
 },{headers:{"Cache-Control":"no-store"}});
}
