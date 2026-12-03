import {NextResponse} from "next/server";
// Legacy $3.99 checkout is retired. Existing subscriptions continue and can be
// managed via /api/stripe/portal. All new payments must use the guarded,
// server-verified $1 / $5.99-$9.99 / $100 flow at /api/membership/checkout.
export const runtime="nodejs";
export async function POST(){
 return NextResponse.json({
  error:"Legacy membership checkout is retired. Please choose one of the current 1Muslim.Live plans.",
  membershipUrl:"/membership?plan=unlocked"
 },{status:410,headers:{"Cache-Control":"no-store"}});
}
