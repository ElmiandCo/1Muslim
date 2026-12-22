import Stripe from "stripe";
import {createHash,randomBytes} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {GUEST_TEST_PLANS,guestTestPreviewEnabled,guestTestKeyAllowed,guestTestPlan,guestTestSessionState} from "../../../../lib/server/membership-guest-test.mjs";
import {MEMBERSHIP_LOOKUP_KEYS,verifyMembershipCatalog} from "../../../../lib/server/membership-catalog.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"no-store"};
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers});
const COOKIE="__Host-1m_guest_test_v1";
const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
const token=(req:NextRequest)=>{const value=req.cookies.get(COOKIE)?.value||"";return /^[0-9a-f]{64}$/.test(value)?value:null};
const testStripe=()=>{
 // No fallback to the live application Stripe key, even when the preview is misconfigured.
 if(!guestTestKeyAllowed(process.env))throw Error("Isolated Stripe test key not configured");
 return new Stripe(process.env.MEMBERSHIP_STRIPE_TEST_KEY!);
};
function previewOrigin(req:NextRequest){
 if(!guestTestPreviewEnabled(process.env))return null;
 const url=new URL(req.url);
 if(url.protocol!=="https:"||!url.hostname.endsWith(".vercel.app")||
  !process.env.VERCEL_URL||url.host!==process.env.VERCEL_URL)return null;
 return url.origin;
}
async function catalog(s:Stripe){
 const prices=await s.prices.list({active:true,lookup_keys:Object.values(MEMBERSHIP_LOOKUP_KEYS),limit:10,expand:["data.product"]});
 if(prices.has_more)throw Error("Ambiguous test prices");
 const ids=verifyMembershipCatalog(prices.data,GUEST_TEST_PLANS,false);
 const coupon=await s.coupons.retrieve("1muslim_unlocked_first_month_500_v2",{expand:["applies_to"]});
 const monthly=prices.data.find(p=>p.id===ids.unlocked);
 const product=monthly&&(typeof monthly.product==="string"?monthly.product:monthly.product.id);
 if(!coupon.valid||coupon.livemode!==false||coupon.amount_off!==500||coupon.currency!=="usd"||
  coupon.duration!=="once"||!product||coupon.applies_to?.products?.length!==1||coupon.applies_to.products[0]!==product)throw Error("Test introductory offer mismatch");
 return {ids,coupon:coupon.id};
}
export async function GET(req:NextRequest){
 if(!previewOrigin(req))return reply({error:"Not found"},404);
 if(!guestTestKeyAllowed(process.env))return reply({enabled:false,testMode:true,reason:"Connect the Stripe test key to this preview. Live payments are not enabled."});
 const id=req.nextUrl.searchParams.get("session_id");
 try{
  const s=testStripe();
  if(id){
   const claim=token(req);
   if(!claim||!/^cs_test_[A-Za-z0-9]+$/.test(id))return reply({error:"This test receipt belongs to another browser or has expired."},403);
   const result=guestTestSessionState(await s.checkout.sessions.retrieve(id),hash(claim));
   if(!result)return reply({error:"This is not a verified guest test receipt."},403);
   return reply({enabled:true,...result});
  }
  await catalog(s);
  const response=reply({enabled:true,testMode:true,plans:GUEST_TEST_PLANS});
  if(!token(req))response.cookies.set(COOKIE,randomBytes(32).toString("hex"),{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:86400});
  return response;
 }catch{return reply({enabled:false,testMode:true,reason:"Stripe test mode or its membership catalog could not be verified."},503)}
}
export async function POST(req:NextRequest){
 const origin=previewOrigin(req);
 if(!origin)return reply({error:"Not found"},404);
 if(req.headers.get("origin")!==origin||!req.headers.get("content-type")?.includes("application/json"))
  return reply({error:"Use the same preview page to start the test."},403);
 if(!guestTestKeyAllowed(process.env))return reply({error:"The isolated Stripe test key is not configured."},503);
 const claim=token(req);
 if(!claim)return reply({error:"Reload the test page before starting checkout."},409);
 const raw=await req.json().catch(()=>null);
 const plan=guestTestPlan(raw?.plan);
 if(!plan)return reply({error:"Choose a test membership plan."},400);
 try{
  const s=testStripe();
  const verified=await catalog(s),terms=GUEST_TEST_PLANS[plan],claimHash=hash(claim);
  // The only state is Stripe test-mode data; no user id, real account, or
  // production fulfillment marker is accepted or written by this diagnostic.
  const metadata={guest_payment_diagnostic:"v1",browser_claim:claimHash,plan};
  const session=await s.checkout.sessions.create({
   mode:plan==="security"?"payment":"subscription",
   line_items:[{price:verified.ids[plan],quantity:1}],
   allow_promotion_codes:false,
   ...(plan==="unlocked"?{discounts:[{coupon:verified.coupon}]}:{}),
   ...(plan==="security"?{customer_creation:"always" as const}:{}),
   metadata,
   success_url:origin+"/membership/guest-test?session_id={CHECKOUT_SESSION_ID}",
   cancel_url:origin+"/membership/guest-test?plan="+plan+"&canceled=1"
  },{idempotencyKey:"1muslim-guest-diagnostic-v1:"+claimHash+":"+plan});
  const result=guestTestSessionState(session,claimHash);
  if(!result)return reply({error:"Stripe did not return an exact test-mode quote."},503);
  if(result.state==="paid")return reply({testMode:true,receiptUrl:"/membership/guest-test?session_id="+encodeURIComponent(session.id),amountCents:terms.firstCents});
  if(session.status!=="open"||!session.url)return reply({error:"This test session is no longer open. Open the preview in a new private browser session to retry."},409);
  const url=new URL(session.url);
  if(url.protocol!=="https:"||url.hostname!=="checkout.stripe.com"||url.username||url.password||url.port)
   return reply({error:"Stripe returned an unexpected checkout destination."},503);
  return reply({testMode:true,url:session.url,amountCents:terms.firstCents});
 }catch{return reply({error:"Stripe test checkout could not be prepared. No live payment has been initiated."},503)}
}
