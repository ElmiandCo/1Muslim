/** Only server-confirmed image quota notices; never infer exhaustion from a
 * generic 429, missing image or an unrelated conversation allowance. */
export type ImageQuotaScope="shared-daily"|"owner-daily"|"visitor-window";
export type ImageQuotaNotice={scope:ImageQuotaScope;limit:number;resetAt:string|null};
export const IMAGE_QUOTA_CODE="HUDHUD_IMAGE_QUOTA_REACHED";
export const IMAGE_QUOTA_EVENT="1muslim:hudhud-image-quota";
export function parseImageQuotaNotice(input:unknown):ImageQuotaNotice|null{
 if(!input||typeof input!=="object")return null;
 const v=input as Partial<ImageQuotaNotice>;
 const expected=v.scope==="shared-daily"?1000:v.scope==="owner-daily"?1000:v.scope==="visitor-window"?15:0;
 if(!expected||v.limit!==expected)return null;
 if(v.resetAt!==null&&(typeof v.resetAt!=="string"||!Number.isFinite(Date.parse(v.resetAt))))return null;
 return {scope:v.scope!,limit:expected,resetAt:v.resetAt??null};
}
export function imageQuotaMessage(notice:ImageQuotaNotice,timeZone?:string){
 const opening=notice.scope==="shared-daily"?"Today's shared image-search limit of 1,000 has been reached.":
  notice.scope==="owner-daily"?"Your daily image-search limit of 1,000 has been reached.":
  "You've reached the short-term image-search limit of 15.";
 const reset=notice.resetAt?new Date(notice.resetAt):null;
 if(!reset||!Number.isFinite(reset.getTime())||reset.getTime()<=Date.now())
  return opening+" The reset time is not available yet. Please try again later.";
 const when=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit",
  timeZoneName:"short",...(timeZone?{timeZone}:{})}).format(reset);
 return opening+" Your next image-search quota reset is "+when+".";
}
export function publishImageQuotaNotice(payload:unknown,signal?:AbortSignal):string|null{
 if(signal?.aborted||!payload||typeof payload!=="object")return null;
 const notice=parseImageQuotaNotice((payload as {imageQuota?:unknown}).imageQuota);
 if(!notice)return null;
 const message=imageQuotaMessage(notice);
 if(typeof window!=="undefined"&&typeof window.dispatchEvent==="function"&&typeof CustomEvent!=="undefined")
  window.dispatchEvent(new CustomEvent(IMAGE_QUOTA_EVENT,{detail:notice}));
 return message;
}
