export type StoriesLaunchMode="studio"|"character"|"video";
export type StoriesLaunch={mode:StoriesLaunchMode;prompt:string};
export function storiesLaunchMode(value:unknown):StoriesLaunchMode{
 return value==="character"||value==="video"?value:"studio";
}
export function parseStoriesLaunch(input:string):StoriesLaunch|null{
 const text=input.trim().replace(/^(?:hey\s+)?hudhud[,:\s]+/i,"").replace(/^please\s+/i,"").trim();
 if(/^(?:open|launch|show me|go to)\s+(?:the\s+|my\s+)?(?:stories by hudhud|hudhud stories|(?:hudhud\s+)?(?:creator|creation|creative)\s+studio)[.!?]*$/i.test(text))
  return {mode:"studio",prompt:""};
 const character=text.match(/^(?:create|make|generate)\s+(?:me\s+)?(?:an?\s+)?(?:new\s+|ai\s+)?character(?:\s+(.+))?[.!?]*$/i);
 if(character)return {mode:"character",prompt:(character[1]||"").trim().slice(0,400)};
 const video=text.match(/^(?:create|make|generate)\s+(?:me\s+)?(?:an?\s+)?(?:\d+[- ]second\s+)?(?:ai\s+)?(?:video|movie|film)(?:\s+(.+))?[.!?]*$/i);
 if(video)return {mode:"video",prompt:(video[1]||"").trim().slice(0,1200)};
 return null;
}
export function storiesHandoffKey(memberId:string):string{return "1muslim:stories:launch:v1:"+memberId}
export function readStoriesHandoff(raw:string|null,nonce:string,mode:StoriesLaunchMode,now:number):StoriesLaunch|null{
 try{
  if(!raw||!nonce||!/^[a-zA-Z0-9-]{1,80}$/.test(nonce))return null;
  const item=JSON.parse(raw);
  if(item.nonce!==nonce||item.mode!==mode||typeof item.prompt!=="string"||typeof item.createdAt!=="number"||!Number.isFinite(item.createdAt)||item.createdAt>now||now-item.createdAt>120000)return null;
  return {mode,prompt:item.prompt.slice(0,mode==="character"?400:1200)};
 }catch{return null}
}
