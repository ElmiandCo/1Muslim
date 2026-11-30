import {NextResponse} from "next/server";
import {adminDb,authenticatedUser} from "../../../../lib/stripe-unlocked";
export const runtime="nodejs";
export async function GET(){
 const user=await authenticatedUser();
 if(!user)return NextResponse.json({authenticated:false,plans:[]},{status:401,headers:{"Cache-Control":"no-store"}});
 try{
  const {data,error}=await adminDb().from("membership_entitlements")
   .select("plan,status,stripe_price_id").eq("user_id",user.id);
  if(error)throw error;
  return NextResponse.json({authenticated:true,plans:data||[]},{headers:{"Cache-Control":"no-store"}});
 }catch(error){
  console.error("membership status failed",error);
  return NextResponse.json({error:"Membership status temporarily unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
}
