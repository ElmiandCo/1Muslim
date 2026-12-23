import {pulseCommand} from "./pulse.ts";
/** Explicit first-party HudHud actions. Recognize only commands, never
 * informational questions or model-produced links. Destinations are a closed
 * allowlist so speech cannot become an open redirect. */
export type HudHudLocalAction=
 | {kind:"navigate";href:("/pulse"|`/pulse?${string}`|"/quran-library"|"/quran-practice"|"/quran-studio"|"/quran-recitals"|"/messages"|"/qibla/newsroom"|"/deepwatch"|"/profile"|"/analytics"|"/hudhud"|"/search")}
 | {kind:"my-avatar"};

export function parseHudHudLocalAction(input:string):HudHudLocalAction|null{
 const pulse=pulseCommand(input);
 if(pulse)return {kind:"navigate",href:pulse as "/pulse"|`/pulse?${string}`};
 const trimmed=input.trim().replace(/[.!?]+$/g,"").replace(/\s+/g," ");
 if(!trimmed||trimmed.length>180)return null;
 const line=trimmed
  .replace(/^(?:(?:hey|hi|okay|ok)[,\s]+)?(?:hud[\s-]?hud)[,:\s]*/i,"")
  .replace(/^(?:please\s+)?(?:can|could|would|will)\s+you\s+/i,"")
  .replace(/^(?:i (?:want|need|would like) you to|i (?:want|need|would like) to|let\x27s)\s+/i,"")
  .replace(/^(?:please\s+)?/i,"").trim().toLowerCase();
 if(/^(?:show(?:\s+me)?|display|pull\s+up|let\s+me\s+see|i\s+want\s+to\s+see)\s+(?:a\s+)?(?:picture|photo|avatar)\s+of\s+(?:me|my\s+profile|my\s+account)$/.test(line)
  ||/^(?:show(?:\s+me)?|display|pull\s+up|let\s+me\s+see|i\s+want\s+to\s+see|see)\s+(?:my|the\s+photo\s+on\s+my)\s+(?:(?:profile|account)\s+)?(?:photo|picture|avatar)(?:\s+(?:please|now))?$/.test(line)
  ||/^(?:show(?:\s+me)?|display|pull\s+up|let\s+me\s+see|i\s+want\s+to\s+see)\s+my\s+(?:profile|account)\s+(?:photo|picture|avatar)(?:\s+(?:please|now))?$/.test(line)){
  return {kind:"my-avatar"};
 }
 const intent=/^(?:open|launch|navigate\s+to|go\s+to|switch\s+to|take\s+me\s+to|bring\s+me\s+to|show\s+me|pull\s+up)\s+(?:the\s+|my\s+|our\s+)?(.+?)(?:\s+please|\s+now)?$/.exec(line);
 if(!intent)return null;
 const subject=intent[1].replace(/^the\s+/,"").replace(/\s+(?:app|application|page|tab|section|screen)$/,"").trim();
 if(/^(?:1\s*news|one\s*muslim\s*news|one\s*news|newsroom)$/.test(subject))return {kind:"navigate",href:"/qibla/newsroom"};
 if(/^pulse$/.test(subject))return {kind:"navigate",href:"/pulse"};
 if(/^qur['’]?an(?: (?:reader|library))?$/.test(subject))return {kind:"navigate",href:"/quran-library"};
 if(/^qur['’]?an (?:practice|memorization)$/.test(subject))return {kind:"navigate",href:"/quran-practice"};
 if(/^qur['’]?an studio$/.test(subject))return {kind:"navigate",href:"/quran-studio"};
 if(/^qur['’]?an (?:recitals|recitations)$/.test(subject))return {kind:"navigate",href:"/quran-recitals"};
 if(/^(?:analytics|my analytics|analytics dashboard)$/.test(subject))
  return {kind:"navigate",href:"/analytics"};
 if(/^(?:hudhud|hud hud|hudhud command center|command center|ai companion)$/.test(subject))
  return {kind:"navigate",href:"/hudhud"};
 if(/^(?:home|search|search home|homepage|home screen)$/.test(subject))
  return {kind:"navigate",href:"/search"};
 if(/^(?:messenger|messages|my\s+messages|inbox|direct\s+messages|dms|dm|chat|chats)$/.test(subject))
  return {kind:"navigate",href:"/messages"};
 if(/^(?:deep[\s-]?watch|deepwatch\s+videos|deep[\s-]?watch\s+movies)$/.test(subject))
  return {kind:"navigate",href:"/deepwatch"};
 if(/^(?:my\s+profile|profile|my\s+account\s+profile)$/.test(subject))
  return {kind:"navigate",href:"/profile"};
 return null;
}

export type HudHudOwnAvatar={displayName:string;initials:string;src:string|null};
export type HudHudOwnProfileRow={
 display_name?:string|null;first_name?:string|null;last_name?:string|null;
 username?:string|null;avatar_url?:string|null;avatar_config?:Record<string,unknown>|null;
};
export function hudHudOwnAvatar(row:HudHudOwnProfileRow,backupName="Member"):HudHudOwnAvatar{
 const displayName=(row.display_name?.trim()
  ||[row.first_name,row.last_name].filter(Boolean).join(" ").trim()
  ||row.username?.trim()||backupName.trim()||"Member").slice(0,100);
 const words=displayName.split(/\s+/).filter(Boolean);
 const initials=(words.length>1?words[0][0]+words[words.length-1][0]:words[0]?.slice(0,2)||"M").toLocaleUpperCase();
 const values=row.avatar_config||{};
 const options=[values.selectedAvatarUrl,values.adminAvatarUrl,values.customAvatarUrl,
  values.avatarUrl,row.avatar_url];
 const src=options.find((url):url is string=>{
  if(typeof url!=="string"||url.length>2048)return false;
  if(/^\/assets\/avatars\/[a-z0-9/_%.-]+\.(?:png|jpg|jpeg|webp)$/i.test(url))return true;
  try{const parsed=new URL(url);return parsed.protocol==="https:"&&!parsed.username&&!parsed.password}catch{return false}
 })||null;
 return {displayName,initials,src};
}
