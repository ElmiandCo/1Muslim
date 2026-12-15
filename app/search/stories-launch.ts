export type StoriesLaunchMode="studio"|"character"|"video";
export type StoriesLaunch={mode:StoriesLaunchMode;prompt:string};
export function storiesLaunchMode(value:unknown):StoriesLaunchMode{
 return value==="character"||value==="video"?value:"studio";
}
export function parseStoriesLaunch(input:string):StoriesLaunch|null{
 const text=input.trim().replace(/\s+/g," ").replace(/^(?:hey\s+)?hud\s*hud[,:\s]+/i,"").replace(/^please\s+/i,"").trim();
 if(/^(?:open|launch|show me|go to)\s+(?:the\s+|my\s+)?(?:stories(?: by hudhud)?|hudhud stories|(?:hudhud\s+)?(?:creator|creation|creative)\s+studio)[.!?]*$/i.test(text))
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

/** Unauthenticated requests must not pretend to perform private generation. */
export function guestStoriesAction(input:string,previousReply=""):boolean{
 if(parseStoriesLaunch(input))return true;
 const text=input.trim().replace(/\s+/g," ").replace(/^(?:hey\s+)?hud\s*hud[,:\s]+/i,"");
 if(/^(?:generate|create|make)\s+(?:the\s+)?[\w’'-]+[’']s\s+(?:character\s+)?portrait\b/i.test(text))return true;
 return /^(?:yes|yeah|yep|sure|go ahead|please do)[.!?]*$/i.test(text)&&/\b(?:would you like me to|shall i|should i|do you want me to)\s+(?:generate|create|make)\b[^?]{0,160}\b(?:character portrait|portrait)\b[^?]{0,40}\?/i.test(previousReply.slice(-450));
}
export function storiesGuestNotice(maintenance:boolean):string{
 return maintenance?"Stories by HudHud requires an account. Account services are temporarily under maintenance. No character or portrait has been saved.":"Stories by HudHud is available to signed-in members. Sign in, then say, open Stories, to create private characters and portraits. No character or portrait has been saved.";
}
