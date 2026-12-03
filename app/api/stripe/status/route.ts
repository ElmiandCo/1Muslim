import {NextResponse} from "next/server";
import {authenticatedUser} from "../../../../lib/stripe-unlocked";
import {firstMonthEligible} from "../../../../lib/server/membership-payment";
import {createClient} from "../../../../utils/supabase/server";
export const dynamic="force-dynamic";
export async function GET(){
 const user=await authenticatedUser();
 if(!user)return NextResponse.json({unlocked:false,securityAccess:false},{status:401});
 const db=await createClient();
 const [{data:unlocked,error:legacyError},{data:access,error:accessError}]=await Promise.all([
  db.rpc("has_1muslim_unlocked"),
  db.from("membership_access").select("security_access,plan,subscription_status,sponsor_credits")
   .eq("user_id",user.id).maybeSingle()
 ]);
 if(legacyError||accessError){
  console.error("membership status error",legacyError?.code||accessError?.code);
  return NextResponse.json({error:"Membership status unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
 const isUnlocked=unlocked===true;
 const welcomeEligible=await firstMonthEligible(user.id).catch(()=>false);
 return NextResponse.json({
  unlocked:isUnlocked,securityAccess:access?.security_access===true||isUnlocked,
  plan:access?.plan||null,subscriptionStatus:access?.subscription_status||null,
  sponsorCredits:access?.sponsor_credits||0,welcomeEligible
 },{headers:{"Cache-Control":"no-store"}});
}
