import {NextResponse} from "next/server";
import {adminDb,authenticatedUser,stripe,origin} from "../../../../lib/stripe-unlocked";
export const runtime="nodejs";
export async function POST(req:Request) {
 try {const user=await authenticatedUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const db=adminDb();
 const [{data:legacy,error:legacyError},{data:entitlements,error:entitlementsError}]=await Promise.all([
  db.from("unlocked_subscriptions").select("stripe_customer_id").eq("user_id",user.id).maybeSingle(),
  db.from("membership_entitlements").select("stripe_customer_id").eq("user_id",user.id).limit(1)
 ]);
 if(legacyError||entitlementsError)throw legacyError||entitlementsError;
 const customer=legacy?.stripe_customer_id||entitlements?.[0]?.stripe_customer_id;
 if(!customer)return NextResponse.json({error:"No billing account"},{status:404});
 const session=await stripe().billingPortal.sessions.create({customer,return_url:origin(req)+"/membership"});
 return NextResponse.json({url:session.url});
 }catch(e){console.error("billing portal",e);return NextResponse.json({error:"Billing portal unavailable"},{status:500});}
}
