/** Device-local ReCents metadata, never raw prompts, arbitrary URLs, form values,
 * message bodies, deleted content, credentials, payment/identity data or audio.
 * This is navigation/activity history, not HudHud personalization or analytics. */
export const ACCOUNT_RECENTS_MAX=50;
export const ACCOUNT_RECENTS_MAX_AGE=30*86400000;
export const ACCOUNT_RECENTS_CHANGED="1muslim:account-recents-changed";
export const ACCOUNT_RECENTS_ACTION="1muslim:account-recents-action";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const validRecentId=v=>typeof v==="string"&&uuid.test(v);
const pages={
 home:["Home","Home","/search"],
 hudhud:["HudHud","Conversation studio","/hudhud"],
 pulse:["1PuLsE","PuLsE","/pulse"],
 posts:["1PuLsE","Ummah posts","/posts"],
 community:["Ummah","Community","/community"],
 people:["Ummah","People directory","/profile?section=muslimeen"],
 profile:["Account","My profile","/profile"],
 messages:["Messages","Messenger","/messages"],
 groups:["Messages","Group chats","/messages/groups"],
 stories:["Stories","Stories studio","/stories"],
 shop:["1Shop","Shop","/shop"],
 news:["1News","News","/qibla/newsroom"],
 deepwatch:["DeepWatch","DeepWatch","/deepwatch"],
 quran:["Qur’an","Qur’an reader","/quran-library"],
 learning:["Learning","Elm Tent","/elm-tent"],
 settings:["Account","Settings","/settings"],
 notifications:["Account","Notifications","/notifications"],
 create:["1PuLsE","Creation studio","/create"],
 games:["1Play","Games","/games"],
 prayer:["Prayer","Prayer & Qibla","/qibla"]
};
const routes={
 "/":"home","/search":"home","/hudhud":"hudhud","/pulse":"pulse","/posts":"posts","/community":"community",
 "/ummah":"community","/profile":"profile","/messages":"messages","/messages/groups":"groups",
 "/stories":"stories","/shop":"shop","/qibla/newsroom":"news","/deepwatch":"deepwatch","/deep-watch":"deepwatch",
 "/quran":"quran","/quran-library":"quran","/quran-studio":"quran","/elm-tent":"learning","/settings":"settings",
 "/notifications":"notifications","/create":"create","/games":"games","/qibla":"prayer"
};
const typed={
 member:["Ummah","Member profile",id=>"/profile?section=muslimeen&member="+id],
 post:["1PuLsE","Opened PuLsE post",id=>"/pulse?post="+id],
 legacyPost:["1PuLsE","Opened post",id=>"/posts/"+id],
 thread:["Messages","Opened conversation",id=>"/messages?conversation="+id],
 messageSent:["Messages","Message sent",id=>"/messages?conversation="+id],
 messageDeleted:["Messages","Message deleted",id=>"/messages?conversation="+id],
 pulsePublished:["1PuLsE","Post published",id=>"/pulse?post="+id],
 conversation:["HudHud","Saved conversation",id=>"/hudhud?session="+id]
};
const basic={
 search:["HudHud","Submitted search","/search"],searchCompleted:["HudHud","Search completed","/search"],
 searchFailed:["HudHud","Search unsuccessful","/search"],searchCancelled:["HudHud","Search cancelled","/search"],
 pulsePublishedPage:["1PuLsE","Post published","/pulse"],profileSaved:["Account","Profile changes saved","/profile"],
 storySaved:["Stories","Story draft saved","/stories"]
};
export function decodeRecentTarget(value){
 if(!value||typeof value!=="object"||typeof value.kind!=="string")return null;
 if(value.kind==="page"&&typeof value.page==="string"&&Object.hasOwn(pages,value.page))return {kind:"page",page:value.page};
 if(Object.hasOwn(typed,value.kind)&&validRecentId(value.targetId))return {kind:value.kind,targetId:value.targetId.toLowerCase()};
 if(Object.hasOwn(basic,value.kind))return {kind:value.kind};
 return null;
}
export function recentTargetForLocation(path,search=""){
 // Do not persist path fragments, redirect targets, query strings or arbitrary IDs.
 // Auth, payment, recovery, identity vaults, calls and admin routes are excluded.
 if(typeof path!=="string"||typeof search!=="string"||search.length>2048)return null;
 const params=new URLSearchParams(search);
 if(path==="/profile"&&params.get("section")==="muslimeen"){
  const id=params.get("member");return validRecentId(id)?{kind:"member",targetId:id.toLowerCase()}:{kind:"page",page:"people"};
 }
 if(path==="/pulse"&&validRecentId(params.get("post")))return {kind:"post",targetId:params.get("post").toLowerCase()};
 if(path==="/messages"&&validRecentId(params.get("conversation")))return {kind:"thread",targetId:params.get("conversation").toLowerCase()};
 if(path==="/hudhud"&&validRecentId(params.get("session")))return {kind:"conversation",targetId:params.get("session").toLowerCase()};
 const legacy=path.match(/^\/(profile|posts)\/([0-9a-f-]{36})$/i);
 if(legacy&&validRecentId(legacy[2]))return {kind:legacy[1]==="profile"?"member":"legacyPost",targetId:legacy[2].toLowerCase()};
 if(Object.hasOwn(routes,path))return {kind:"page",page:routes[path]};
 return null;
}
export function recentTargetView(value){
 const target=decodeRecentTarget(value);if(!target)return null;
 const row=target.kind==="page"?pages[target.page]:Object.hasOwn(typed,target.kind)?typed[target.kind]:basic[target.kind];
 const [group,label,href]=row;return {group,label,href:typeof href==="function"?href(target.targetId):href,key:JSON.stringify(target)};
}
export const recentStorageKey=owner=>validRecentId(owner)?"1muslim:recents:device:v1:"+owner.toLowerCase():null;
export function readAccountRecents(raw,now=Date.now()){
 try{
  const rows=JSON.parse(raw||"[]");if(!Array.isArray(rows))return [];
  const ids=new Set();return rows.slice(0,100).flatMap(row=>{
   const target=decodeRecentTarget(row?.target);
   if(!target||!validRecentId(row?.id)||!Number.isSafeInteger(row.at)||row.at<now-ACCOUNT_RECENTS_MAX_AGE||row.at>now||ids.has(row.id))return [];
   ids.add(row.id);return [{id:row.id,at:row.at,target}];
  }).sort((a,b)=>b.at-a.at).slice(0,ACCOUNT_RECENTS_MAX);
 }catch{return []}
}
export function appendAccountRecent(rows,target,id,at){
 const safe=decodeRecentTarget(target);if(!safe||!validRecentId(id)||!Number.isSafeInteger(at)||at<0)return rows;
 const current=readAccountRecents(JSON.stringify(rows),at),view=recentTargetView(safe),last=current[0];
 // Re-render / repeated route notification is not a second user action.
 if(last&&last.target.kind==="page"&&safe.kind==="page"&&recentTargetView(last.target)?.key===view.key&&at-last.at<5000)return current;
 if(current.some(row=>row.id===id))return current;
 return [{id,at,target:safe},...current].slice(0,ACCOUNT_RECENTS_MAX);
}
export function groupAccountRecents(rows){
 const byGroup=new Map();for(const row of rows){const view=recentTargetView(row.target);if(!view)continue;const list=byGroup.get(view.group)||[];list.push({...row,...view});byGroup.set(view.group,list)}
 return [...byGroup].map(([group,items])=>({group,items}));
}
