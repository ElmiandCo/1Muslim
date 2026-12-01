/** Local Friday (00:00–23:59) is the one-day celebration window.
 * Remember a click on this device, not a login or account-level fact.
 * The explicit ?intro=1&celebration=1 preview is available on other days.
 */
export const FRIDAY_CELEBRATION_CLICK_KEY="1muslim:friday-celebration:ownership-demo:v1";

export function fridayLocalDate(now:Date):string|null{
 if(now.getDay()!==5)return null;
 const pad=(value:number)=>String(value).padStart(2,"0");
 return [now.getFullYear(),pad(now.getMonth()+1),pad(now.getDate())].join("-");
}
export function shouldOfferFridayCelebration(now:Date,lastClicked:string|null):boolean{
 const friday=fridayLocalDate(now);
 return friday!==null&&lastClicked!==friday;
}
