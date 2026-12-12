// Read-only, owner-side cohort report. No user-level output, no ads API calls.
// Run from the repo using Node 22: see docs/campaign-cac.md.
import {createClient} from "@supabase/supabase-js";
import Stripe from "stripe";
import {campaignCode} from "../lib/campaign-attribution.ts";
import {summarizeCampaign} from "./campaign-cac-math.mjs";
const args=process.argv.slice(2);
function arg(key){const i=args.indexOf(key);return i<0?undefined:args[i+1]}
function day(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value||""))throw Error("Use YYYY-MM-DD");const d=new Date(value+"T00:00:00.000Z");if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==value)throw Error("Invalid day");return d.toISOString()}
const campaign=campaignCode(arg("--campaign")),from=day(arg("--from")),to=day(arg("--to"));
const spendArg=arg("--spend-cents"),spend=spendArg===undefined?null:Number(spendArg);
if(!campaign||from>=to||spend!==null&&(!/^\d+$/.test(spendArg)||!Number.isSafeInteger(spend)||spend<0))throw Error("Invalid campaign, date window, or ad spend");
if(Date.parse(to)-Date.parse(from)>92*86400000)throw Error("Use a reporting window of at most 92 days");
const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY,stripeKey=process.env.STRIPE_SECRET_KEY;
if(!url||!key||!stripeKey)throw Error("Server-only Supabase and Stripe credentials required");
const live=/^(sk|rk)_live_/.test(stripeKey);
if(live&&!args.includes("--live"))throw Error("Pass --live for an intentional read-only live report");
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),stripe=new Stripe(stripeKey);
const rows=[];
const limit=1000,maxRows=50000;
for(let offset=0;;offset+=limit){
 const {data,error}=await db.from("membership_orders").select("id,user_id,stripe_checkout_session_id,plan,status,created_at,paid_at,amount_paid_cents").lt("created_at",to).order("created_at").order("id").range(offset,offset+limit-1);
 if(error)throw Error("Membership ledger read failed: "+error.code);
 if(!data?.length)break;
 if(rows.length+data.length>maxRows)throw Error("History exceeds bounded scan; implement indexed cohort aggregation before reporting");
 rows.push(...data);
 if(data.length<limit)break;
}
const time=value=>value?Date.parse(value):NaN;
const inWindow=value=>time(value)>=Date.parse(from)&&time(value)<Date.parse(to);
const candidates=rows.filter(row=>inWindow(row.created_at)||row.status==="paid"&&inWindow(row.paid_at));
if(candidates.length>5000)throw Error("Window exceeds bounded Stripe reads; use a shorter report window");
const campaigns=new Map();
for(const row of candidates){
 const session=await stripe.checkout.sessions.retrieve(row.stripe_checkout_session_id);
 if(session.livemode!==live)throw Error("Stripe environment mismatch");
 if(row.status==="paid"&&session.payment_status!=="paid")throw Error("Stripe payment and ledger mismatch; reconcile first");
 campaigns.set(row.id,campaignCode(session.metadata?.acquisition_campaign));
}
console.log(JSON.stringify({campaign,from,to,environment:live?"live":"test",...summarizeCampaign(rows,campaigns,campaign,from,to,spend)},null,2));
