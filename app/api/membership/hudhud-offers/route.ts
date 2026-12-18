import {NextResponse} from "next/server";
import {MEMBERSHIP_PRICES,membershipConfig} from "../../../../lib/server/membership-payment";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function GET(){
 const config=membershipConfig();
 return NextResponse.json({enabled:config.enabled,reason:config.reason,currency:"usd",
  plans:(["unlocked","pro"] as const).map(id=>({id,cents:MEMBERSHIP_PRICES[id].cents,interval:MEMBERSHIP_PRICES[id].interval}))},
  {headers:{"Cache-Control":"no-store"}});
}
