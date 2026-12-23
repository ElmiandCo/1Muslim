import {NextResponse} from "next/server";
import {stripe} from "../../../../lib/stripe-unlocked";
import {MEMBERSHIP_PRICES,FIRST_MONTH_DISCOUNT,membershipConfig,resolveMembershipCatalog,firstMonthCoupon} from "../../../../lib/server/membership-payment";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function GET(){
 const config=membershipConfig();
 let enabled=config.enabled,reason=config.reason;
 if(enabled){try{const s=stripe();const catalog=await resolveMembershipCatalog(s);await firstMonthCoupon(s,catalog.unlocked);}
 catch{enabled=false;reason="Secure checkout is awaiting catalog verification.";}}
 return NextResponse.json({enabled,reason,currency:"usd",
  plans:(["unlocked","pro"] as const).map(id=>({id,cents:MEMBERSHIP_PRICES[id].cents,interval:MEMBERSHIP_PRICES[id].interval,
   firstMonthCents:id==="unlocked"?MEMBERSHIP_PRICES[id].cents-FIRST_MONTH_DISCOUNT:null}))},
  {headers:{"Cache-Control":"no-store"}});
}
