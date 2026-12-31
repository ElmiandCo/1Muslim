/** Exact UTC return-day retention. Incomplete days and days outside the
 * telemetry window cannot be counted as churn. */
export function utcDayPlus(day:string,offset:number):string{
 const date=new Date(day+"T00:00:00Z");
 date.setUTCDate(date.getUTCDate()+offset);
 return date.toISOString().slice(0,10);
}
export function exactDayCohort(
 accounts:readonly {id:string;created_at:string}[],
 activity:ReadonlyMap<string,ReadonlySet<string>>,
 days:number,
 observationStart:string,
 today:string
){
 let eligible=0,retained=0;
 for(const account of accounts){
  const joined=account.created_at.slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(joined)||joined<observationStart)continue;
  const target=utcDayPlus(joined,days);
  if(target<observationStart||target>=today)continue;
  eligible++;
  if(activity.get(account.id)?.has(target))retained++;
 }
 return {eligible,retained,rate:eligible?Math.round(retained/eligible*1000)/10:null};
}
