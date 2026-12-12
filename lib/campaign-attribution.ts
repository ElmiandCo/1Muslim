// Neutral campaign IDs only. No search terms, click IDs, email or religious activity.
export const CAMPAIGN_STORAGE_KEY="1muslim:campaign-consent:v1";
export const CAMPAIGN_CHANGE_EVENT="1muslim:campaign-measurement-changed";
export const CAMPAIGN_TTL_MS=24*60*60*1000;
export function campaignCode(value:unknown):string|null{
 return typeof value==="string"&&/^c_[a-z0-9]{4,32}$/.test(value)?value:null;
}
export function campaignFromSearch(search:string):string|null{
 return campaignCode(new URLSearchParams(search).get("utm_campaign"));
}
export function readCampaignRecord(raw:string|null,now=Date.now()):string|null{
 if(!raw)return null;
 try{
  const record=JSON.parse(raw);
  return Number.isSafeInteger(record.expiresAt)&&record.expiresAt>now&&
   record.expiresAt<=now+CAMPAIGN_TTL_MS?campaignCode(record.code):null;
 }catch{return null}
}
export function readBrowserCampaign():string|null{
 try{const raw=window.sessionStorage.getItem(CAMPAIGN_STORAGE_KEY);const code=readCampaignRecord(raw);if(raw&&!code)window.sessionStorage.removeItem(CAMPAIGN_STORAGE_KEY);return code}catch{return null}
}
export function saveBrowserCampaign(code:string){
 const valid=campaignCode(code);
 if(!valid)return;
 try{window.sessionStorage.setItem(CAMPAIGN_STORAGE_KEY,JSON.stringify({code:valid,expiresAt:Date.now()+CAMPAIGN_TTL_MS}));window.dispatchEvent(new Event(CAMPAIGN_CHANGE_EVENT))}catch{}
}
export function clearBrowserCampaign(){
 try{window.sessionStorage.removeItem(CAMPAIGN_STORAGE_KEY);window.dispatchEvent(new Event(CAMPAIGN_CHANGE_EVENT))}catch{}
}
