import {NextResponse} from "next/server";
// Retired the $3.99 legacy checkout. Current plans are sold only through
// /api/stripe/membership-checkout where all Stripe prices are verified.
export const runtime="nodejs";
export async function POST(){
 return NextResponse.json({
  error:"Please select a current membership. No charge has been made.",
  membership_url:"/membership"
 },{status:410,headers:{"Cache-Control":"no-store"}});
}
