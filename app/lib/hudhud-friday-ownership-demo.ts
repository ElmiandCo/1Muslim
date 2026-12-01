/** Friday-only, opt-in HudHud celebration demo.
 * America/Chicago defines the entire campaign day so "one day" does not
 * depend on a visitor's device timezone or an arbitrary 24-hour timer.
 * Never changes authentication, billing, or account entitlements.
 */
export const HUDHUD_FRIDAY_TIME_ZONE="America/Chicago";
const PREFIX="1muslim:hudhud-friday-ownership-demo:v1:";

export function hudHudFridayDateKey(at:Date):string|null{
 const parts=new Intl.DateTimeFormat("en-US",{
  timeZone:HUDHUD_FRIDAY_TIME_ZONE,weekday:"short",year:"numeric",month:"2-digit",day:"2-digit"
 }).formatToParts(at);
 const value=(name:string)=>parts.find(part=>part.type===name)?.value||"";
 if(value("weekday")!=="Fri")return null;
 return [value("year"),value("month"),value("day")].join("-");
}

/** Local-only acknowledgement: never stores personal identifiers or remote analytics. */
export function fridayHudHudShouldShow(storage:Pick<Storage,"getItem">,at=new Date()):boolean{
 const friday=hudHudFridayDateKey(at);
 if(!friday)return false;
 try{return storage.getItem(PREFIX+friday)!=="clicked"}catch{return false}
}

export function markFridayHudHudClicked(storage:Pick<Storage,"setItem">,at=new Date()):void{
 const friday=hudHudFridayDateKey(at);
 if(!friday)return;
 try{storage.setItem(PREFIX+friday,"clicked")}catch{}
}
