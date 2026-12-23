// Topic hints classify the content, never the author's identity.
export const PULSE_TOPICS=[
 ["Qur’an","quran","#382c70","#a7a4e7",/qur[’'ʼ]?an|quran|koran|surah|ayah|qur’anic|قرآن/i],
 ["Hadith","hadith","#634527","#e3b67e",/hadith|hadeeth|sunnah|bukhari|muslim narrated|حديث/i],
 ["Tafsir","tafsir","#244e53","#9ccebf",/tafsir|exegesis|verse explanation|تفسير/i],
 ["Prophets","prophets","#645637","#d9c699",/prophet|messenger of (god|allah)|\b(?:musa|isa|ibrahim|yusuf|nuh|adam|yunus|ayyub|dawud|sulayman|muhammad|moses|jesus|abraham|joseph|noah|jonah)\b/i],
 ["Debate","debate","#63374e","#e6a1ba",/debate|disagree|counterargument|rebuttal/i],
 ["Apologetics","apologetics","#35467d","#a6b9f2",/apologetics|defen[cs]e of (?:islam|faith)|evidence for (?:islam|god)|christianity|atheism/i],
 ["Polemics","polemics","#71463c","#e8b6a1",/polemic|refutation|critique of|refut[ei]/i],
 ["Women","women","#85496c","#f0b4d1",/\b(?:woman|women|female|sisters|mother|mothers|hijab|niqab)\b/i],
 ["Family","family","#73523e","#f1ca95",/\b(?:family|families|marriage|parent|parents|children|husband|wife|parenting)\b/i],
 ["Shariah","shariah","#354e3d","#a1c8a8",/shari[’'a]?ah|sharia|islamic law|شريعة/i],
 ["Fiqh","fiqh","#425f64","#abd5d9",/fiqh|fatwa|madhhab|halal|haram|jurisprudence|فقه/i],
 ["Scholars","scholars","#534063","#c2addd",/\b(?:ulama|ulema|scholar|scholars|shaykh|sheikh|imam|mufti)\b/i],
 ["Animals","animals","#3d694d","#b4d6a0",/\b(?:animal|animals|elephant|elephants|cat|cats|dog|dogs|bird|birds|wildlife|lion|lions|whale|bees|camel|camels)\b/i],
 ["Food","food","#8c4d2f","#f1c88c",/\b(?:food|cooking|recipe|recipes|meal|meals|restaurant|iftar|suhoor|nutrition)\b/i],
 ["Space","space","#24284c","#887fdf",/\b(?:space|galaxy|galaxies|cosmos|planet|planets|astronomy|universe|orbit|stars|moon|solar|cosmic)\b/i],
 ["Prayer","prayer","#3c6078","#a8cde2",/\b(?:prayer|salah|salat|adhan|qibla|dua|du'a|supplication)\b/i],
 ["Community","community","#476c63","#bad8c5",/\b(?:ummah|community|mosque|masjid|neighbors|volunteer|charity)\b/i],
 ["Technology","technology","#344f79","#8cb7ef",/\b(?:technology|software|developer|programming|coding|artificial intelligence|ai|tech)\b/i],
 ["Business","business","#5b6444","#c5cf9a",/\b(?:business|startup|entrepreneur|finance|career|trade|workplace)\b/i],
 ["Sports","sports","#674c3c","#e6b88a",/\b(?:sports|soccer|football|basketball|training|athlete|fitness|running)\b/i],
 ["Daily life","daily-life","#555064","#d0c4dd",/(?!)/]
] as const;
export type PulseTopic=typeof PULSE_TOPICS[number][1];
export type PulsePost={id:string;author_id:string;author_name:string;author_handle:string;author_avatar_url?:string|null;body:string;created_at:string;media_url:string|null;media_type:string|null;post_type?:"pulse"|"community";pulse_title?:string|null;pulse_text?:string|null;pulse_tags?:string[]|null;pulse_entities?:string[]|null;pulse_tag_method?:string|null;view_count?:number|null};
export function pulseTags(body:string):PulseTopic[]{
 const matched=PULSE_TOPICS.filter(t=>t[4].test(body)).map(t=>t[1]);
 return matched.length?matched:["daily-life"];
}
export const validPulseTopic=(id:unknown):id is PulseTopic=>typeof id==="string"&&PULSE_TOPICS.some(t=>t[1]===id);
export function cleanPulseTags(value:unknown):PulseTopic[]{
 return Array.isArray(value)?[...new Set(value.filter(validPulseTopic))].slice(0,8):[];
}
export function pulsePostTags(post:PulsePost):PulseTopic[]{const stored=cleanPulseTags(post.pulse_tags);return stored.length?stored:pulseTags(post.body);}
export function pulsePostTitle(post:PulsePost){return post.pulse_title?.trim()||pulseTitle(post.body);}
export function pulsePostText(post:PulsePost){return post.pulse_text??post.body.trim();}
export const PULSE_PROPHETS=[
 ["adam","Adam"],["idris","Idris","Enoch"],["nuh","Nuh","Noah"],["hud","Hud"],["salih","Salih"],["ibrahim","Ibrahim","Abraham"],["lut","Lut","Lot"],["ismail","Ismail","Ishmael"],["ishaq","Ishaq","Isaac"],["yaqub","Yaqub","Jacob"],["yusuf","Yusuf","Joseph"],["ayyub","Ayyub","Job"],["shuayb","Shuayb"],["musa","Musa","Moses"],["harun","Harun","Aaron"],["dhul-kifl","Dhul Kifl"],["dawud","Dawud","David"],["sulayman","Sulayman","Solomon"],["ilyas","Ilyas","Elijah"],["alyasa","Alyasa","Elisha"],["yunus","Yunus","Jonah"],["zakariya","Zakariya","Zechariah"],["yahya","Yahya","John the Baptist"],["isa","Isa","Jesus"],["muhammad","Muhammad","Rasulullah"]
] as const;
export function pulseProphetEntities(body:string):string[]{
 if(!/prophet|qur[’'ʼ]?an|surah|messenger of (?:god|allah)|hadith|bible|\bjesus\b|\bmoses\b|\babraham\b/i.test(body))return [];
 const words=body.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
 return PULSE_PROPHETS.filter(t=>t.slice(1).some(name=>(" "+words+" ").includes(" "+name.toLowerCase()+" "))).map(t=>t[0]);
}
// Safe, fixed legacy lookup terms only; never interpolate user strings into a PostgREST OR.
export const PULSE_LEGACY_TERMS:Record<PulseTopic,readonly string[]>={
 quran:["quran","Qur’an","Qur'an","surah","ayah"],hadith:["hadith","sunnah","hadeeth"],tafsir:["tafsir","exegesis"],prophets:["prophet","Moses","Jesus","Ibrahim","Muhammad"],
 debate:["debate","rebuttal"],apologetics:["apologetics","defense of islam"],polemics:["polemic","refutation"],women:["women","woman","hijab"],family:["family","marriage","parenting"],shariah:["sharia","islamic law"],fiqh:["fiqh","fatwa","jurisprudence","halal"],scholars:["ulama","scholar","shaykh","sheikh"],animals:["animal","elephant","wildlife","camel","bees"],food:["food","cooking","recipe","iftar"],space:["space","galaxy","cosmos","astronomy","universe"],prayer:["prayer","salah","qibla","adhan"],community:["ummah","community","mosque","charity"],technology:["technology","software","developer","coding"],business:["business","startup","entrepreneur"],sports:["sports","soccer","football","basketball"],"daily-life":[]
};
export function pulseTopicFromSearch(q:string):PulseTopic|null{
 const text=q.trim().toLowerCase().replace(/[’'ʼ]/g,"");
 const t=PULSE_TOPICS.find(t=>t[0].toLowerCase().replace(/[’'ʼ]/g,"")===text||t[1]===text);
 return t?.[1]||null;
}
export function pulseTitle(body:string){
 const text=body.trim().replace(/^✦ DAILY UMMAH ✦\s*/,"").replace(/https?:\/\/\S+/g,"").trim();
 const first=text.split(/\r?\n/)[0]?.trim()||"Community post";
 return first.length<=84?first:first.slice(0,81).replace(/\s+\S*$/,"")+"…";
}
export function pulseBody(title:string,body:string){
 const heading=title.trim().replace(/\s+/g," ").slice(0,84);
 const text=body.trim();
 return heading&&heading!==text?heading+"\n\n"+text:text;
}
export function pulseExcerpt(body:string){
 const i=body.indexOf("\n\n");
 return i>0&&i<=84?body.slice(i+2).trim():body.trim();
}
export function pulseGradient(topic:string){
 const t=PULSE_TOPICS.find(item=>item[1]===topic)||PULSE_TOPICS[PULSE_TOPICS.length-1];
 return "radial-gradient(ellipse at 85% 12%,"+t[3]+" 0%, transparent 72%),linear-gradient(140deg,"+t[2]+" 24%,"+t[3]+" 165%)";
}
export function rankPulse<T extends PulsePost>(posts:T[],topics:readonly string[],following:readonly string[],savedIds:readonly string[],now=Date.now()){
 const likedTopics=new Set(topics);
 for(const post of posts)if(savedIds.includes(post.id))for(const tag of pulsePostTags(post))likedTopics.add(tag);
 const score=(p:T)=>{const age=Math.max(0,(now-Date.parse(p.created_at))/86400000);return (following.includes(p.author_id)?3:0)+pulsePostTags(p).filter(t=>likedTopics.has(t)).length*1.6+3/(1+age);};
 return [...posts].sort((a,b)=>score(b)-score(a)||b.created_at.localeCompare(a.created_at)||a.id.localeCompare(b.id));
}
// Closed first-party URLs; never publish directly from a spoken command.
export function pulseCommand(line:string):string|null{
 const value=line.trim().replace(/[.!?]+$/,"").replace(/^(?:(?:hey|hi|ok|okay)[,\s]+)?(?:hud[\s-]?hud)[,:\s]*/i,"").replace(/^(?:(?:can|could|would) (?:you|i|we) |i (?:want|need|would like) to |let['’]s |please )/i,"").trim();
 if(/^(?:open|launch|go to|take me to|show me|navigate to) (?:the )?pulse(?: app| page)?$/i.test(value))return "/pulse";
 if(/^(?:create|write|make|draft|start) (?:a |my |a new |new )?pulse (?:post|topic)(?:\s*[:–—]|\s+(?:about|on|saying|with)\b|$)/i.test(value))return "/pulse?compose=1";
 if(/^(?:show(?: me)?|see|read|pull up) (?:the )?(?:(?:latest|new|recent) )?pulse (?:post|posts|message|messages)(?: from (.+))?$/i.test(value)){
  const author=value.match(/ from (.+)$/i)?.[1]?.trim().slice(0,100);
  return "/pulse?latest=1"+(author?"&author="+encodeURIComponent(author):"");
 }
 const search=value.match(/^(?:search|find|look up) (?:pulse (?:for|about) |(?:on|in) pulse (?:for|about) )(.+)$/i);
 return search?"/pulse?q="+encodeURIComponent(search[1].slice(0,100)):null;
}

// A draft handoff is local to the current browser tab; never put unpublished text in URLs.
export function pulseDraftFromCommand(input:string):{title:string;body:string;imagePrompt:string}|null{
 if(pulseCommand(input)!=="/pulse?compose=1")return null;
 const match=input.match(/\b(?:create|write|make|draft|start) (?:a |my |a new |new )?pulse (?:post|topic)([\s\S]*)$/i);
 let rest=(match?.[1]||"").trim(),imagePrompt="";
 const art=rest.match(/(?:^|\s|[,.])(?:with|and add|add|and give me|give me)\s+(?:an?\s+)?(?:image|picture|photo)\s+of\s+([\s\S]+)$/i);
 if(art){imagePrompt=art[1].trim().replace(/[.!?]+$/,"").slice(0,300);rest=rest.slice(0,art.index).trim().replace(/[,.;]+$/,"")}
 const isBody=/^(?:[:–—]|saying\b)/i.test(rest);
 const text=rest.replace(/^(?:[:–—]\s*|(?:about|on|saying)\s+)/i,"").trim();
 return {title:isBody?"":text.slice(0,84),body:isBody?text.slice(0,1900):"",imagePrompt};
}
export function stagePulseHandoff(input:string,overlay=false):boolean{
 const draft=pulseDraftFromCommand(input);if(!draft||typeof window==="undefined")return false;
 if(draft.title||draft.body||draft.imagePrompt){try{sessionStorage.setItem("1muslim:pulse-handoff-v1",JSON.stringify(draft))}catch{}}
 return overlay&&!window.dispatchEvent(new CustomEvent("1muslim:pulse-compose",{cancelable:true}));
}
export function pulseEntityFromSearch(input:string){
 const text=input.trim().toLowerCase().replace(/^prophet\s+/,"");
 return PULSE_PROPHETS.find(t=>t[0]===text||t.slice(1).some(name=>name.toLowerCase()===text))||null;
}

/** Only one post opens at a time; selecting its header again collapses it. */
export function pulseToggleExpanded(current:string,id:string):string{return current===id?"":id;}
/** Small on-image teaser; the full original text remains in the post below. */
export function pulseImageTeaser(text:string):string{
 const compact=text.trim().replace(/\s+/g," ");
 if(compact.length<=110)return compact;
 const cut=compact.slice(0,107),space=cut.lastIndexOf(" ");
 return (space>70?cut.slice(0,space):cut)+"…";
}

// Presentation-only deduplication; never mutate stored post text.
export function pulseDisplayCopy(post:PulsePost):{title:string;body:string}{
 const heading=pulsePostTitle(post),text=pulsePostText(post).trim();
 const normalize=(s:string)=>s.trim().replace(/\s+/g," ").toLowerCase();
 if(!text)return {title:heading,body:""};
 if(normalize(heading)===normalize(text))return {title:heading,body:""};
 const [first,...rest]=text.split(/\r?\n/);
 if(normalize(first)===normalize(heading))return {title:heading,body:rest.join("\n").trim()};
 // A legacy auto-title may be a shortened first line. Show that line once,
 // untruncated in the opened card, and keep the rest of the original body.
 if(!post.pulse_title?.trim()&&heading.endsWith("…")&&normalize(first).startsWith(normalize(heading.slice(0,-1))))return {title:first.trim(),body:rest.join("\n").trim()};
 return {title:heading,body:text};
}
export function uniquePulsePosts<T extends {id:string}>(posts:readonly T[]):T[]{
 return [...new Map(posts.map(post=>[post.id,post])).values()];
}
export function pulseAuthorProfileHref(id:string){return "/profile?section=muslimeen&member="+encodeURIComponent(id);}

// Home discovery uses only real unique-view counts already returned by the
// permission-scoped feed. Unknown counts are not treated as evidence of popularity.
export function homePulseDiscovery<T extends Pick<PulsePost,"id"|"created_at"|"view_count">>(rows:readonly T[],now=Date.now()){
 const age=(p:T)=>now-Date.parse(p.created_at);
 const recent=uniquePulsePosts(rows).filter(p=>Number.isFinite(age(p))&&age(p)>=0).sort((a,b)=>b.created_at.localeCompare(a.created_at)||a.id.localeCompare(b.id));
 const viewed=recent.filter(p=>age(p)<=7*86400000&&typeof p.view_count==="number"&&Number.isFinite(p.view_count)&&p.view_count>0);
 const score=(p:T)=>(p.view_count||0)/(1+age(p)/86400000);
 return viewed.length?{kind:"trending" as const,posts:viewed.sort((a,b)=>score(b)-score(a)||b.created_at.localeCompare(a.created_at)||a.id.localeCompare(b.id)).slice(0,6)}:{kind:"recent" as const,posts:recent.slice(0,6)};
}

/** Existing permission-scoped feed attachments only; prefer actual images, never invent covers. */
export function pulsePublicImage(row:Record<string,unknown>):string|null{
 const items:unknown[]=Array.isArray(row.media_items)?row.media_items:[];
 for(const candidate of [{url:row.media_url,type:row.media_type},...items]){
  if(!candidate||typeof candidate!=="object")continue;
  const item=candidate as Record<string,unknown>;
  if(typeof item.type!=="string"||!item.type.startsWith("image/")||typeof item.url!=="string")continue;
  try{const url=new URL(item.url);if(url.protocol==="https:"&&!url.username&&!url.password)return url.href}catch{}
 }
 return null;
}

/** Exact public category-label equivalence; never interpolate a raw query into a feed URL. */
export function homePulseCategoryId(label:string):PulseTopic|"all"|null{
 const clean=label.trim();return clean.toLowerCase()==="all"?"all":pulseTopicFromSearch(clean);
}
