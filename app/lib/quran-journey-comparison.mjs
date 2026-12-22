function dayNumber(value){if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN;const t=Date.parse(value+"T00:00:00Z");return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===value?t/86400000:NaN}

function journeyMetrics(run,readings,today,counts){
 if(!run)return [];
 const start=dayNumber(run.started_on),end=dayNumber(run.ended_on??today),now=dayNumber(today);
 if(!Number.isFinite(start)||!Number.isFinite(end)||!Number.isFinite(now)||end<start||end>now||end-start>20000)throw Error("Invalid journey date coverage");
 const total=counts.reduce((a,b)=>a+b,0),days=new Map();
 for(const row of readings){
  const date=dayNumber(row.read_on),m=/^([1-9]\d{0,2}):([1-9]\d{0,2})$/.exec(row.verse_key);
  if(!Number.isFinite(date)||date<start||date>end||!m)continue;
  const c=Number(m[1]),v=Number(m[2]);if(c>counts.length||v>counts[c-1])continue;
  if(!days.has(date))days.set(date,new Set());
  days.get(date).add(row.verse_key);
 }
 const all=new Set(),result=[];
 for(let date=start;date<=end;date++){
  const visits=days.get(date)??new Set(),before=all.size;
  for(const k of visits)all.add(k);
  result.push({elapsedDay:date-start+1,date:new Date(date*86400000).toISOString().slice(0,10),unique:all.size,completion:total>0?100*all.size/total:0,visits:visits.size,newVerses:all.size-before});
 }
 return result;
}

function compareJourneys(current,currentEvents,previous,previousEvents,today,counts){
 const a=journeyMetrics(current,currentEvents,today,counts),b=journeyMetrics(previous,previousEvents,today,counts);
 return Array.from({length:Math.max(a.length,b.length)},(_,i)=>({elapsedDay:i+1,current:a[i]??null,previous:b[i]??null}));
}
export {journeyMetrics,compareJourneys};
