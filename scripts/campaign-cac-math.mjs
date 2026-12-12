// Aggregate only. First observed currently-paid v1 membership, not legacy history.
export function summarizeCampaign(rows,campaigns,campaign,from,to,spendCents){
 const start=Date.parse(from),end=Date.parse(to);
 const inside=value=>{const time=Date.parse(value||"");return time>=start&&time<end};
 const paid=rows.filter(row=>row.status==="paid"&&row.paid_at&&Date.parse(row.paid_at)<end);
 const first=new Map(),firstSubscriber=new Map();
 const memberPlans=new Set(["security","unlocked","pro"]);
 for(const row of paid.filter(row=>memberPlans.has(row.plan)).sort((a,b)=>Date.parse(a.paid_at)-Date.parse(b.paid_at)||a.id.localeCompare(b.id))){
  if(!first.has(row.user_id))first.set(row.user_id,row.id);
  if((row.plan==="unlocked"||row.plan==="pro")&&!firstSubscriber.has(row.user_id))firstSubscriber.set(row.user_id,row.id);
 }
 const attributed=row=>campaigns.get(row.id)===campaign;
 const purchases=paid.filter(row=>inside(row.paid_at)&&attributed(row));
 const newPayers=purchases.filter(row=>first.get(row.user_id)===row.id).length;
 const newSubscribers=purchases.filter(row=>firstSubscriber.get(row.user_id)===row.id).length;
 const unattributedPaid=paid.filter(row=>inside(row.paid_at)&&!campaigns.get(row.id)).length;
 return {ad_spend_cents:spendCents,checkout_sessions_started:rows.filter(row=>inside(row.created_at)&&attributed(row)).length,paid_checkout_sessions:purchases.length,first_observed_paid_v1_members:newPayers,first_observed_paid_v1_subscribers:newSubscribers,subscription_cac_cents:spendCents===null||!newSubscribers?null:Math.round(spendCents/newSubscribers),gross_checkout_receipts_cents:purchases.reduce((sum,row)=>sum+(row.amount_paid_cents||0),0),unattributed_paid_checkout_sessions_all_campaigns:unattributedPaid,paid_cac_cents:spendCents===null||!newPayers?null:Math.round(spendCents/newPayers),scope:"Opt-in same-tab campaign attribution; first observed non-sponsor paid v1 order only. Excludes renewals, legacy customer history, refunds and unattributed conversions; receipts are not net profit."};
}
