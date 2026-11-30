/** Public welcome reminder frequency, NOT an authorization or payment gate.
 * A dismissal (or reaching the final welcome card) is remembered per browser
 * and signed-in profile. On the next Friday at local midnight it may show
 * again, then remains silent for the rest of that week after dismissal.
 * Never use localStorage as proof of payment or as a security entitlement. */
export const HUDHUD_WEEKLY_REMINDER_PREFIX="1muslim:hudhud-weekly-reminder:v1:";
export function hudHudReminderKey(memberId:string|null):string{
 return HUDHUD_WEEKLY_REMINDER_PREFIX+(memberId?"member:"+memberId:"guest");
}
export function nextFridayAfter(timestamp:number):number|null{
 if(!Number.isFinite(timestamp)||timestamp<=0)return null;
 const date=new Date(timestamp);
 if(Number.isNaN(date.getTime()))return null;
 date.setHours(0,0,0,0);
 const days=(5-date.getDay()+7)%7||7;
 date.setDate(date.getDate()+days);
 return date.getTime();
}
export function isHudHudReminderDue(now:Date,lastDismissed:number|null):boolean{
 if(!Number.isFinite(now.getTime()))return false;
 if(lastDismissed===null)return true;
 const next=nextFridayAfter(lastDismissed);
 if(next===null)return true;
 // A future timestamp is invalid; do not allow an arbitrarily long snooze.
 if(lastDismissed>now.getTime())return true;
 return now.getTime()>=next;
}
export function readHudHudReminderDismissal(key:string):number|null{
 if(typeof window==="undefined")return null;
 try{
  const raw=window.localStorage.getItem(key);
  if(!raw)return null;
  const number=Number(raw);
  return Number.isFinite(number)&&number>0?number:null;
 }catch{return null}
}
export function markHudHudReminderDismissed(key:string,now=Date.now()):void{
 if(typeof window==="undefined")return;
 try{window.localStorage.setItem(key,String(now))}catch{}
}
