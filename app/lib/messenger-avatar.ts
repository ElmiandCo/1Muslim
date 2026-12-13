/** Preserve an explicitly selected profile picture; use only approved local
 * avatar assets or public HTTPS URLs. No name-based guessing for real users. */
export function messengerAvatarUrl(profile:{avatar_url?:unknown;avatar_config?:unknown;avatar_gender?:unknown;gender?:unknown}){
 const config=(profile.avatar_config&&typeof profile.avatar_config==="object"?profile.avatar_config:{}) as Record<string,unknown>;
 const safe=(value:unknown)=>{
  if(typeof value!=="string")return "";
  if(/^\/assets\/avatars\/[a-zA-Z0-9._-]+$/.test(value))return value;
  try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password?value:""}catch{return ""}
 };
 return [config.adminAvatarUrl,config.customAvatarUrl,config.selectedAvatarUrl,config.avatarUrl,profile.avatar_url].map(safe).find(Boolean)||
  (String(config.gender||profile.avatar_gender||profile.gender||"").toLowerCase()==="female"?"/assets/avatars/Default-women.png":"/assets/avatars/default-male.jpg");
}
export function messengerInitials(name:string){
 return name.trim().split(/\s+/).filter(Boolean).slice(0,2).map(word=>Array.from(word)[0]||"").join("").toLocaleUpperCase()||"M";
}
