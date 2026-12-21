/** Private, per-viewer interest signals for the Search Home discovery reel.
 * Never send this history to an AI model or to another account.
 * Percentages are selection weights, not a claim about someone's preferences.
 */
export type InterestCategory="Animals"|"Wildlife"|"Cars"|"Technology"|"Astronomy"|"Movies"|"Sports"|"Nature"|"Cities"|"Community"|"Qibla"|"Qur’an"|"Other";
export type InterestEntry={query:string;category:InterestCategory;firstAt:number;lastAt:number;searches:number;watched:number};
export type InterestImage={query:string;title:string;imageUrl:string;pageUrl:string;source:string;at:number;attribution?:string;photographerUrl?:string;downloadLocation?:string};
export type InterestMemory={version:1;firstQuery:string;interests:InterestEntry[];watchedImages:InterestImage[]};
export type InterestSlide={title:string;imageUrl:string;pageUrl:string;source:string;topic:string;query:string;origin:"search"|"watched"|"original"|"related";attribution?:string;photographerUrl?:string;downloadLocation?:string};
export type SearchImage={title:string;imageUrl:string;pageUrl:string;source:string;topic:string;attribution?:string;photographerUrl?:string;downloadLocation?:string};

export const INTEREST_MAX_SEARCHES=8;
export const INTEREST_MAX_WATCHED=12;
export const INTEREST_MAX_AGE_MS=45*24*60*60*1000;
export const INTEREST_REEL_MIX={search:0.4,watched:0.3,original:0.3} as const;
export const emptyInterestMemory=():InterestMemory=>({version:1,firstQuery:"",interests:[],watchedImages:[]});
export function tidyInterestQuery(input:string):string{
 return input.replace(/[\u0000-\u001f\u007f<>]/g," ").replace(/\s+/g," ").trim().slice(0,110);
}
export function interestCategory(query:string):InterestCategory{
 const q=query.toLowerCase();
 if(/\b(qur.?an|quran|surah|ayah|verse|tafsir|recit|hadith)\b/.test(q))return "Qur’an";
 if(/\b(mosque|salah|prayer|qibla|allah|prophet|islam|kaaba|hajj|umrah)\b/.test(q))return "Qibla";
 if(/\b(avengers?|movies?|films?|cinema|actors?|marvel|dc comics|television|shows?|series|hollywood|anime|trailers?)\b/.test(q))return "Movies";
 if(/\b(astronaut|stars?|galax|planets?|rocket|space|moon|mars|universe|astronom)\w*/.test(q))return "Astronomy";
 if(/\b(ai|artificial intelligence|code|software|python|computer|laptop|robot|technology|engineer|program)\w*/.test(q))return "Technology";
 if(/\b(car|mustang|lamborghini|ferrari|tesla|automotive|vehicle|truck|mercedes|bmw|porsche|driving)\b/.test(q))return "Cars";
 if(/\b(cats?|kittens?|dogs?|pupp(?:y|ies)|pandas?|pets?|hamsters?|rabbits?)\b/.test(q))return "Animals";
 if(/\b(hyenas?|elephants?|lions?|tigers?|cheetahs?|giraffes?|zebras?|wildlife|safari|whales?|sharks?|birds?|fox(?:es)?|wolves|bears?)\b/.test(q))return "Wildlife";
 if(/\b(football|soccer|basketball|nba|nfl|baseball|athlete|sport|olympic|running|tennis)\b/.test(q))return "Sports";
 if(/\b(forest|mountain|river|beach|ocean|flower|landscape|waterfall|nature)\b/.test(q))return "Nature";
 if(/\b(city|cities|urban|paris|london|tokyo|skyscraper|architecture|new york)\b/.test(q))return "Cities";
 if(/\b(community|people|muslim women|family|friends|volunteer)\b/.test(q))return "Community";
 return "Other";
}
function validPhoto(p:{imageUrl:string;pageUrl:string}):boolean{
 try{
  return [p.imageUrl,p.pageUrl].every(value=>{
   const url=new URL(value);
   return url.protocol==="https:"&&!url.username&&!url.password&&
    !/^(?:localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(url.hostname)&&
    !/(?:\.local|\.internal)$/.test(url.hostname);
  });
 }catch{return false}
}
export function parseInterestMemory(raw:unknown,now=Date.now()):InterestMemory{
 const result=emptyInterestMemory();
 if(!raw||typeof raw!=="object")return result;
 const input=raw as Record<string,unknown>;
 const interests=Array.isArray(input.interests)?input.interests:[];
 for(const value of interests.slice(0,INTEREST_MAX_SEARCHES*3)){
  if(!value||typeof value!=="object")continue;
  const row=value as Record<string,unknown>;
  const query=tidyInterestQuery(typeof row.query==="string"?row.query:"");
  const lastAt=Number(row.lastAt);
  if(query.length<2||!Number.isFinite(lastAt)||lastAt>now+60000||now-lastAt>INTEREST_MAX_AGE_MS)continue;
  result.interests.push({query,category:interestCategory(query),
   firstAt:Number.isFinite(Number(row.firstAt))?Number(row.firstAt):lastAt,
   lastAt,searches:Math.max(1,Math.min(100,Number(row.searches)||1)),
   watched:Math.max(0,Math.min(100,Number(row.watched)||0))});
  if(result.interests.length===INTEREST_MAX_SEARCHES)break;
 }
 result.firstQuery=tidyInterestQuery(typeof input.firstQuery==="string"?input.firstQuery:"");
 if(!result.firstQuery&&result.interests.length)result.firstQuery=result.interests.reduce((a,b)=>a.firstAt<b.firstAt?a:b).query;
 const watched=Array.isArray(input.watchedImages)?input.watchedImages:[];
 for(const value of watched.slice(0,INTEREST_MAX_WATCHED*3)){
  if(!value||typeof value!=="object")continue;
  const row=value as Record<string,unknown>;
  const p={query:tidyInterestQuery(typeof row.query==="string"?row.query:""),
   title:typeof row.title==="string"?row.title.slice(0,90):"",
   imageUrl:typeof row.imageUrl==="string"?row.imageUrl:"",
   pageUrl:typeof row.pageUrl==="string"?row.pageUrl:"",
   source:typeof row.source==="string"?row.source.slice(0,85):"Source",
   ...(typeof row.attribution==="string"?{attribution:row.attribution.slice(0,90)}:{}),
   ...(typeof row.photographerUrl==="string"?{photographerUrl:row.photographerUrl}:{}),
   ...(typeof row.downloadLocation==="string"?{downloadLocation:row.downloadLocation}:{}),
   at:Number(row.at)};
  if(!p.query||!p.title||!validPhoto(p)||!Number.isFinite(p.at)||now-p.at>INTEREST_MAX_AGE_MS||p.at>now+60000)continue;
  if(!result.watchedImages.some(item=>item.imageUrl===p.imageUrl))result.watchedImages.push(p);
  if(result.watchedImages.length>=INTEREST_MAX_WATCHED)break;
 }
 return result;
}
export function noteInterestSearch(memory:InterestMemory,input:string,now=Date.now()):InterestMemory{
 const query=tidyInterestQuery(input);
 if(query.length<2)return memory;
 const next=parseInterestMemory(memory,now);
 const matched=next.interests.find(item=>item.query.toLowerCase()===query.toLowerCase());
 // A React rerender or duplicate event must not count as a second search.
 if(matched&&now-matched.lastAt<3000)return next;
 const item:InterestEntry=matched?{...matched,lastAt:now,searches:matched.searches+1}:
  {query,category:interestCategory(query),firstAt:now,lastAt:now,searches:1,watched:0};
 if(!next.firstQuery)next.firstQuery=query;
 next.interests=[item,...next.interests.filter(other=>other.query.toLowerCase()!==query.toLowerCase())]
  .slice(0,INTEREST_MAX_SEARCHES);
 return next;
}
export function noteInterestSlide(memory:InterestMemory,queryInput:string,photo:SearchImage,now=Date.now()):InterestMemory{
 const query=tidyInterestQuery(queryInput);
 if(!query||!photo.title||!validPhoto(photo))return memory;
 const next=parseInterestMemory(memory,now);
 const item=next.interests.find(entry=>entry.query.toLowerCase()===query.toLowerCase());
 if(item)item.watched=Math.min(100,item.watched+1);
 next.watchedImages=[{query,title:photo.title.slice(0,90),
  imageUrl:photo.imageUrl,pageUrl:photo.pageUrl,source:photo.source,at:now,
  attribution:photo.attribution,photographerUrl:photo.photographerUrl,downloadLocation:photo.downloadLocation},
  ...next.watchedImages.filter(other=>other.imageUrl!==photo.imageUrl)]
  .slice(0,INTEREST_MAX_WATCHED);
 return next;
}
export function interestWeight(item:InterestEntry,firstQuery:string,now=Date.now()):number{
 const days=Math.max(0,(now-item.lastAt)/86400000);
 const recency=1.5/(1+days/9);
 const first=item.query.toLowerCase()===firstQuery.toLowerCase()?2:0;
 return 1+first+recency+Math.min(8,item.searches-1)*0.85+Math.min(14,item.watched)*0.4;
}
function originalSlide(p:SearchImage,origin:"original"|"related"="original"):InterestSlide{
 return {...p,query:p.topic==="Qur’an"?"Tell me about the Qur'an": "Tell me about "+p.topic.toLowerCase(),origin};
}
/** Weighted fair scheduling: repeated/watched and first-ever searches are more likely,
 * but do not permanently eliminate newer searches or original Explore media.
 * Unavailable source photos NEVER get swapped for a misleading category picture.
 */
export function buildInterestReel(memoryInput:InterestMemory,results:Record<string,SearchImage[]>,
 curated:SearchImage[],count=20,now=Date.now()):InterestSlide[]{
 const memory=parseInterestMemory(memoryInput,now);
 const topics=memory.interests.slice().sort((a,b)=>b.lastAt-a.lastAt).slice(0,4);
 const groups=topics.map(entry=>({entry,photos:(results[entry.query]||[])
  .filter(validPhoto).slice(0,6),used:0,index:0,weight:interestWeight(entry,memory.firstQuery,now)}))
  .filter(group=>group.photos.length>0);
 const watched=memory.watchedImages.filter(validPhoto);
 const originals=curated.filter(validPhoto);
 if(!originals.length&&!groups.length&&!watched.length)return [];
 const slots=["search","original","watched","search","original","watched","search","original","watched","search"] as const;
 const result:InterestSlide[]=[];
 const seen=new Set<string>();
 let watchedIndex=0,originalIndex=0;
 const allCategories=new Set(topics.map(item=>item.category));
 // Related discovery uses a truthful original category photo, not a false
 // literal image for a speculative combined search.
 const related=originals.filter(photo=>allCategories.has(photo.topic as InterestCategory));
 const orderedOriginals=related.length?
  [...related,...originals.filter(photo=>!related.includes(photo))]:originals;
 const original=():InterestSlide|null=>{
  for(let offset=0;offset<orderedOriginals.length;offset++){
   const photo=orderedOriginals[(originalIndex++)%orderedOriginals.length];
   if(!seen.has(photo.imageUrl))return originalSlide(photo,allCategories.has(photo.topic as InterestCategory)?"related":"original");
  }
  return orderedOriginals.length?originalSlide(orderedOriginals[(originalIndex++)%orderedOriginals.length]):null;
 };
 const watchedPhoto=():InterestSlide|null=>{
  for(let offset=0;offset<watched.length;offset++){
   const photo=watched[(watchedIndex++)%watched.length];
   if(!seen.has(photo.imageUrl))return {...photo,topic:photo.query,origin:"watched"};
  }
  return null;
 };
 const searched=():InterestSlide|null=>{
  if(!groups.length)return null;
  for(let attempts=0;attempts<groups.length*3;attempts++){
   const ordered=groups.slice().sort((a,b)=>(a.used+0.001)/a.weight-(b.used+0.001)/b.weight);
   const group=ordered[0];
   group.used++;
   for(let step=0;step<group.photos.length;step++){
    const photo=group.photos[(group.index++)%group.photos.length];
    if(!seen.has(photo.imageUrl))return {...photo,topic:group.entry.query,query:group.entry.query,origin:"search"};
   }
  }
  return null;
 };
 for(let i=0;i<Math.max(1,Math.min(32,count));i++){
  const slot=slots[i%slots.length];
  const picked=(slot==="search"?searched():slot==="watched"?watchedPhoto():original())||
   searched()||watchedPhoto()||original();
  if(!picked)break;
  result.push(picked);
  seen.add(picked.imageUrl);
 }
 return result;
}
