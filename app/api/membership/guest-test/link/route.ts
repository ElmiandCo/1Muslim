import Stripe from "stripe";
import {createHash,timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {createClient} from "../../../../../utils/supabase/server";
import {guestTestKeyAllowed,guestTestReceiptLink} from "../../../../../lib/server/membership-guest-test.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"no-store"};
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers});
const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
const validHash=(s:unknown):s is string=>typeof s==="string"&&/^[0-9a-f]{64}$/.test(s);
const equalHash=(a:unknown,b:unknown)=>validHash(a)&&validHash(b)&&timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));
const objectId=(obj:string|{id:string}|null|undefined)=>typeof obj==="string"?obj:obj?.id||null;
function previewOrigin(req:NextRequest){
 if(!guestTestKeyAllowed(process.env))return null;
 const url=new URL(req.url);
 return url.protocol==="https:"&&url.hostname.endsWith(".vercel.app")&&url.host===process.env.VERCEL_URL?url.origin:null;
}
// The merchant-authorized, expiring recovery ticket is scoped to one paid TEST receipt.
// Its raw value stays in the browser fragment and POST body, not request URLs.
function recoveryMatches(id:string,token:unknown){
 if(!validHash(token))return false;
 try{
  const ticket=JSON.parse(process.env.MEMBERSHIP_GUEST_TEST_RECOVERY||"null");
  return ticket?.sessionId===id&&Number.isSafeInteger(ticket.expiresAt)&&Date.now()<ticket.expiresAt&&equalHash(ticket.tokenHash,hash(token));
 }catch{return false}
}
async function account(){
 const db=await createClient();
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user||user.is_anonymous||(!user.email_confirmed_at&&!user.phone_confirmed_at))return null;
 return {fingerprint:hash("1muslim:guest-test-account:v1:"+user.id),email:user.email_confirmed_at?user.email||null:null};
}
// Real test-mode reads, including charge validity. Never write production
// Supabase profiles, membership_orders, membership_access or quotas.
async function paidTestPayment(s:Stripe,session:Stripe.Checkout.Session,plan:string,amount:number){
 if(session.livemode!==false||session.status!=="complete"||session.payment_status!=="paid"||session.amount_total!==amount)return false;
 const customer=objectId(session.customer);
 if(!customer)return false;
 if(plan==="security"){
  const intentId=objectId(session.payment_intent);
  if(!intentId)return false;
  const intent=await s.paymentIntents.retrieve(intentId,{expand:["latest_charge"]});
  const charge=intent.latest_charge;
  return intent.livemode===false&&intent.status==="succeeded"&&intent.currency==="usd"&&intent.amount_received===amount&&
   objectId(intent.customer)===customer&&!!charge&&typeof charge!=="string"&&charge.livemode===false&&
   charge.paid===true&&!charge.refunded&&!charge.disputed&&charge.amount_refunded===0&&charge.amount===amount&&charge.currency==="usd";
 }
 const subId=objectId(session.subscription);
 if(!subId)return false;
 const sub=await s.subscriptions.retrieve(subId);
 return sub.livemode===false&&objectId(sub.customer)===customer&&sub.status==="active";
}
export async function POST(req:NextRequest){
 const origin=previewOrigin(req);
 if(!origin)return reply({error:"Test account linking is unavailable."},404);
 if(req.headers.get("origin")!==origin||!req.headers.get("content-type")?.includes("application/json"))return reply({error:"Use the same preview page."},403);
 const body=await req.json().catch(()=>null);
 const id=body?.session_id;
 if(typeof id!=="string"||!/^cs_test_[A-Za-z0-9]+$/.test(id)||!["inspect","link"].includes(body?.action))return reply({error:"Invalid test receipt."},400);
 const browser=req.cookies.get("__Host-1m_guest_test_v1")?.value;
 const claimHash=validHash(browser)?hash(browser):null;
 const recovery=recoveryMatches(id,body?.recovery);
 try{
  const s=new Stripe(process.env.MEMBERSHIP_STRIPE_TEST_KEY!);
  const member=await account();
  const proof={claimHash,accountFingerprint:member?.fingerprint||null,verifiedEmail:member?.email||null,recoveryMatches:recovery};
  let session=await s.checkout.sessions.retrieve(id);
  let decision=guestTestReceiptLink(session,proof);
  if(!decision)return reply({error:"Sign in with the account matching this test receipt, or open your authorized recovery link.",signinRequired:!member},403);
  if(decision.conflict){
   if(!member)return reply({error:"Sign in to the account linked to this test receipt.",signinRequired:true},401);
   return reply({error:"This test receipt is already linked to another account."},409);
  }
  if(body.action==="link"){
   if(!member)return reply({error:"Sign in to an existing verified 1Muslim account to link this test receipt.",signinRequired:true},401);
   if(decision.state!=="paid")return reply({error:"Stripe has not confirmed this test payment."},409);
   if(!decision.linked&&!decision.canLink)return reply({error:"Test receipt cannot be linked."},409);
  }
  const paid=decision.state==="paid"&&await paidTestPayment(s,session,decision.plan,decision.amountCents);
  if(decision.state==="paid"&&!paid)return reply({error:"This test payment is no longer eligible for activation."},409);
  if(body.action==="link"&&member&&!decision.linked){
   const access=decision.plan==="security"?"lifetime":"unlimited";
   // Deterministic idempotency key PER receipt, not per claimant.
   // Different simultaneous claimants cannot silently overwrite one another.
   try{
    await s.checkout.sessions.update(id,{metadata:{guest_test_account:member.fingerprint,guest_test_access:access}},{idempotencyKey:"1muslim-test-account-link-v1:"+id});
   }catch{
    // A concurrent or retried request may already have linked the receipt.
    // Re-read and verify the stored owner; never overwrite another claimant.
   }
   session=await s.checkout.sessions.retrieve(id);
   decision=guestTestReceiptLink(session,proof);
   if(!decision?.linked||decision.conflict)return reply({error:"The test receipt could not be linked to this account. Retry or check test-key permissions."},409);
  }
  return reply({enabled:true,testMode:true,state:decision.state,plan:decision.plan,amountCents:decision.amountCents,
   signedIn:Boolean(member),linked:decision.linked,canLink:decision.canLink,
   testAccess:paid&&decision.linked?{securityAccess:true,allowance:decision.access==="lifetime"?150:null,unlocked:decision.access==="unlimited"}:null});
 }catch{
  return reply({error:"Unable to verify test account linking. Check the test key's Checkout, PaymentIntent and Subscription permissions."},503);
 }
}
