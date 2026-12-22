const DAY=86400000,MAX_DAYS=20000;
function dayNumber(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN;
 const n=Date.parse(value+"T00:00:00Z");
 return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===value?n/DAY:NaN;
}

function dateAt(n){return new Date(n*DAY).toISOString().slice(0,10);}

function shiftDate(value,offset){const n=dayNumber(value);return Number.isFinite(n)&&Number.isInteger(offset)?dateAt(n+offset):"";}

function validRange(start,end){const a=dayNumber(start),b=dayNumber(end);return Number.isFinite(a)&&Number.isFinite(b)&&b>=a&&b-a+1<=MAX_DAYS;}

function presetRange(preset,today,earliest){
 const n=dayNumber(today);
 if(!Number.isFinite(n))return null;
 const starts={"Today":today,"7D":dateAt(n-6),"14D":dateAt(n-13),"30D":dateAt(n-29),"90D":dateAt(n-89),"1Y":dateAt(n-364),"Month":today.slice(0,7)+"-01","Year":today.slice(0,4)+"-01-01","All":earliest||today};
 const start=starts[preset];
 return start&&validRange(start,today)?{start,end:today}:null;
}

function dateBuckets(start,end,granularity){
 if(!validRange(start,end))return [];
 const first=dayNumber(start),last=dayNumber(end),result=[];
 for(let n=first;n<=last;){
  let through=n;
  if(granularity==="week")through=n+(6-((new Date(n*DAY).getUTCDay()+6)%7));
  else if(granularity==="month"){const d=new Date(n*DAY);d.setUTCMonth(d.getUTCMonth()+1,0);through=d.getTime()/DAY;}
  through=Math.min(last,through);
  result.push({start:dateAt(n),end:dateAt(through)});
  n=through+1;
 }
 return result;
}

function summarize(rows,start,end,key,aggregation){
 if(!validRange(start,end))return null;
 let sum=0,last=null;
 for(let n=dayNumber(start);n<=dayNumber(end);n++){
  const value=rows.get(dateAt(n))?.[key];
  if(typeof value!=="number"||!Number.isFinite(value))return null;
  sum+=value;last=value;
 }
 const value=aggregation==="sum"?sum:last;
 return typeof value==="number"&&Number.isFinite(value)?value:null;
}

function compareBuckets(rows,start,end,granularity,key,aggregation,compare){
 if(!validRange(start,end))return [];
 const length=dayNumber(end)-dayNumber(start)+1;
 return dateBuckets(start,end,granularity).map(bucket=>{
  const previousStart=shiftDate(bucket.start,-length),previousEnd=shiftDate(bucket.end,-length);
  return {...bucket,current:summarize(rows,bucket.start,bucket.end,key,aggregation),previous:compare?summarize(rows,previousStart,previousEnd,key,aggregation):null,previousStart,previousEnd};
 });
}

function buildQuranTimeline(readings,today,verseCounts,total){
 const byDate=new Map(), seenFirst=new Map();
 if(!Number.isFinite(dayNumber(today))||!Number.isFinite(total)||total<=0)return [];
 for(const item of readings){
  if(!item||!Number.isFinite(dayNumber(item.read_on))||item.read_on>today||typeof item.verse_key!=="string")continue;
  const m=/^([1-9]\d{0,2}):([1-9]\d{0,2})$/.exec(item.verse_key);
  if(!m)continue;
  const chapter=Number(m[1]),verse=Number(m[2]);
  if(chapter<1||chapter>verseCounts.length||verse>verseCounts[chapter-1])continue;
  const old=seenFirst.get(item.verse_key);
  if(!old||item.read_on<old)seenFirst.set(item.verse_key,item.read_on);
  if(!byDate.has(item.read_on))byDate.set(item.read_on,new Set());
  byDate.get(item.read_on).add(item.verse_key);
 }
 const dates=[...byDate.keys()].sort();
 if(!dates.length||!validRange(dates[0],today))return [];
 const increments=new Map();
 for(const date of seenFirst.values())increments.set(date,(increments.get(date)||0)+1);
 let unique=0;const output=[];
 for(let n=dayNumber(dates[0]);n<=dayNumber(today);n++){
  const date=dateAt(n);unique+=increments.get(date)||0;
  output.push({date,completion:100*unique/total,unique,visits:byDate.get(date)?.size||0,newVerses:increments.get(date)||0});
 }
 return output;
}
function compareJourneyBuckets(rows,reference,start,end,granularity,key,aggregation,currentStart,previousStart){
 const offset=dayNumber(previousStart)-dayNumber(currentStart);
 if(!Number.isFinite(offset)||!validRange(start,end))return [];
 const first=start<currentStart?currentStart:start;
 return compareBuckets(rows,first,end,granularity,key,aggregation,false).map(p=>{
  const previousStart=shiftDate(p.start,offset),previousEnd=shiftDate(p.end,offset);
  return {...p,previousStart,previousEnd,previous:summarize(reference,previousStart,previousEnd,key,aggregation)};
 });
}
export {dayNumber,shiftDate,validRange,presetRange,dateBuckets,summarize,compareBuckets,compareJourneyBuckets,buildQuranTimeline};
