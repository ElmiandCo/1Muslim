import {NextResponse} from "next/server";
import {authenticatedUser,adminDb} from "../../../../../lib/stripe-unlocked";
export const runtime="nodejs";
export async function GET(){
 const user=await authenticatedUser();
 if(!user)return NextResponse.json({authenticated:false,lifetime:false},{status:401,headers:{"Cache-Control":"no-store"}});
 try{
  const {data,error}=await adminDb().from("membership_entitlements")
   .select("status").eq("user_id",user.id).eq("plan","lifetime").maybeSingle();
  if(error)throw error;
  return NextResponse.json({authenticated:true,lifetime:data?.status==="paid"},{headers:{"Cache-Control":"no-store"}});
 }catch(e){
  console.error("HudHud lifetime status unavailable",e);
  return NextResponse.json({error:"Unable to verify lifetime membership"},{status:503,headers:{"Cache-Control":"no-store"}});
 }
}
