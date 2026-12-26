// Offline aggregate-only reconciliation. No network or account access.
export function summarizePilotWindow(input) {
 const assert=(ok,message)=>{if(!ok)throw new Error(message)};
 const shape=(v,keys)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
 const day=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 const instant=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/.test(v)&&day(v.slice(0,10))&&Number.isFinite(Date.parse(v));
 const amount=v=>Number.isSafeInteger(v)&&Math.abs(v)<=1_000_000_000;
 const count=v=>amount(v)&&v>=0;
 assert(shape(input,["start","end","snapshots","cost"]),"Expected one aggregate reporting window");
 const {start,end,snapshots,cost}=input;
 assert(day(start)&&day(end)&&start<=end,"Invalid reporting window");
 assert(Array.isArray(snapshots)&&snapshots.length<=100,"Invalid snapshots");
 const latest=new Map(), seen=new Map();
 for(const s of snapshots){
  assert(shape(s,["kind","trackingId","start","end","asOf","values"]),"Unexpected snapshot field");
  assert(s.trackingId==="1muslimshop-20"&&s.start===start&&s.end===end&&instant(s.asOf),"Wrong tracking scope, period or snapshot time");
  const v=s.values;
  if(s.kind==="orders"){
   assert(shape(v,["clicks","orderedItems"])&&count(v.clicks)&&count(v.orderedItems),"Invalid order aggregate");
  }else if(s.kind==="earnings"){
   assert(shape(v,["shippedItems","returnedItems","productRevenueCents","netCommissionCents","bountyCents"])&&count(v.shippedItems)&&(v.returnedItems===null||count(v.returnedItems))&&amount(v.productRevenueCents)&&amount(v.netCommissionCents)&&amount(v.bountyCents),"Invalid earnings aggregate");
  }else throw Error("Unknown report kind");
  const timestamp=Date.parse(s.asOf), key=s.kind+":"+timestamp;
  const duplicate=seen.get(key);
  if(duplicate)assert(Object.keys(v).every(k=>v[k]===duplicate[k]),"Conflicting snapshots at same timestamp");
  else seen.set(key,v);
  const old=latest.get(s.kind);
  if(!old||Date.parse(s.asOf)>Date.parse(old.asOf))latest.set(s.kind,s);
 }
 if(cost!==null)assert(shape(cost,["start","end","apiCents","otherCents"])&&cost.start===start&&cost.end===end&&count(cost.apiCents)&&count(cost.otherCents),"Costs must be actual aggregate amounts for same window");
 const o=latest.get("orders"),e=latest.get("earnings");
 const totalCostCents=cost===null?null:cost.apiCents+cost.otherCents;
 const netProfitCents=e&&totalCostCents!==null?e.values.netCommissionCents-totalCostCents:null;
 return {start,end,trackingId:"1muslimshop-20",orders:o?{asOf:o.asOf,...o.values}:null,earnings:e?{asOf:e.asOf,...e.values}:null,totalCostCents,netProfitCents,netDefinition:"Reported net product commissions minus actual pilot costs; bounties separate; not a payout reconciliation.",itemOrdersPerClick:o&&o.values.clicks>0?o.values.orderedItems/o.values.clicks:null,paidModeEnabled:false,attribution:"Imported aggregate snapshots, not independently verified or agent-attributed; no unique visitor inference."};
}
