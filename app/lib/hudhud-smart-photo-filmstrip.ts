/** Source-caption ranking and balanced storyboard photo previews.
 * These are metadata heuristics, NOT vision or proof of an image's content.
 * Callers MUST apply safe-source, exact-subject and beat-category gates first.
 */
export type HudHudPhotoChoice={src:string;title?:string;source?:string;pageUrl?:string};
export type HudHudFilmstripEntry<T extends HudHudPhotoChoice>={
 photo:T;sceneIndex:number;option:number;
};
const STOP=new Set(["a","an","the","and","but","what","when","where","which","who","that",
 "there","their","because","while","from","then","than","into","onto","about","with",
 "they","them","this","these","those","here","its","our","your","you","can","will",
 "would","could","should","have","has","had","are","was","were","for","how","why",
 "through","over","under","since","some","many","much","more","most","also","like",
 "photo","photos","pictures","picture","image","images","show","tell","explain",
 "say","said","first","second","third","next","example","scene","slide","figure"]);
const terms=(value:string)=>[...new Set(value.toLowerCase().normalize("NFKD")
 .replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").split(" ")
 .filter(term=>term.length>=3&&!STOP.has(term)))].slice(0,28);
const sameTerm=(a:string,b:string)=>a===b||
 (a.length>4&&b.length>4&&(a.replace(/(?:ies|es|s)$/,"")===b.replace(/(?:ies|es|s)$/,"")));
/** Rank the already-approved photos by THE CURRENT sentence, not a rotated
 * provider order. Named entities and semantic safety remain hard gates in
 * the caller, and a generic photo caption cannot outrank an exact match. */
export function rankHudHudBeatPhotos<T extends {title:string;source?:string}>(
 candidates:readonly T[],beat:string,question:string):T[]{
 const beatWords=terms(beat),topicWords=terms(question);
 const best=(title:string,words:readonly string[])=>{
  const caption=terms(title);
  return words.reduce((n,w)=>n+(caption.some(t=>sameTerm(t,w))?1:0),0);
 };
 return candidates.map((item,index)=>{
  const title=(item.title||"").trim();
  const sceneHit=best(title,beatWords),subjectHit=best(title,topicWords);
  // A literal two-term mention ("Cave of Hira", "Savannah cat") beats an
  // unrelated generic "beautiful photos" result from the same source.
  const caption=title.toLowerCase();
  const compound=beatWords.slice(0,16).some((w,i)=>i>0&&caption.includes(beatWords[i-1]+" "+w));
  const vague=/(?:\d+\+|download|stock photo|collection|gallery|best images|wallpapers|browse|free photos)/i.test(title);
  const credential=/\b(?:commons\.wikimedia|unsplash|pexels|museum|archive|nasa|national geographic)\b/i.test(item.source||"");
  const score=sceneHit*22+subjectHit*9+(compound?25:0)
   +(sceneHit>0&&sceneHit>=Math.ceil(beatWords.length*.5)?8:0)
   +(credential?3:0)-(vague?14:0)-index*.005;
  return {item,score,index};
 }).sort((a,b)=>b.score-a.score||a.index-b.index).map(row=>row.item);
}
/** Detect the SAME original photograph even if supplied under a different
 * cache-busting query, CDN size, or Wikimedia thumbnail variant. Exact
 * image identity is safer than trying to infer pixel equality from captions.
 */
/** Google thumbnails share a pathname. Only the case-sensitive tbn token
 * identifies the actual image; tracking/resizing parameters do not.
 * Identity only: this function does not grant permission to fetch any URL. */
export function hudHudGoogleThumbnailIdentity(raw:string):string|null{
 try{
  const url=new URL(raw);
  if(url.protocol!=="https:"||url.username||url.password||url.port||url.hash||
   !/^encrypted-tbn[0-9]\.gstatic\.com$/.test(url.hostname)||url.pathname!=="/images"||
   url.searchParams.getAll("q").length!==1||
   !Array.from(url.searchParams.keys()).every(key=>["q","s","usqp"].includes(key)))return null;
  const token=url.searchParams.get("q")||"";
  return /^tbn:[A-Za-z0-9_-]{12,500}$/.test(token)?"google-thumbnail:"+token:null;
 }catch{return null}
}
export function hudHudPhotoAssetKey(raw:string):string{
 // Commons file names can legitimately end in _640 or _1024. Resolve the
 // authoritative original before generic CDN resize stripping can conflate
 // two distinct originals (and starve a later narration beat).
 const commons=hudHudCommonsUploadIdentity(raw.trim());
 if(commons)return commons;
 const thumbnail=hudHudGoogleThumbnailIdentity(raw);
 if(thumbnail)return thumbnail;
 try{
  const url=new URL(raw.trim());
  const host=url.hostname.toLowerCase().replace(/^www\./,"");
  // URL hosts are case-insensitive; source object paths are not. Keep distinct
  // assets such as /Meal.jpg and /meal.jpg available for different cues.
  // Decode only RFC 3986 unreserved characters. Encoded separators
  // belong to the object name; decoding them can collapse two different
  // narrated assets (or turn an encoded question mark into a query).
  let path=url.pathname.replace(/%[0-9a-f]{2}/gi,escape=>{
   const char=String.fromCharCode(parseInt(escape.slice(1),16));
   return /[A-Za-z0-9._~-]/.test(char)?char:escape.toUpperCase();
  });
  if(host==="upload.wikimedia.org"&&path.includes("/thumb/")){
   path=path.replace("/thumb/","/").replace(/\/\d+px-[^/]+$/,"");
  }
  // Strip only trailing image-resize notation, not distinctive image IDs.
  path=path.replace(/_(?:160|320|480|640|720|960|1024|1280|1920)(?=\.(?:jpe?g|png|webp)$)/i,"")
   .replace(/\/\d+px-(?=[^/]+\.(?:jpe?g|png|webp)$)/i,"/");
  // Query-backed endpoints can share one path across distinct originals.
  // Keep unknown selectors; remove only known presentation transforms.
  const identity=new URLSearchParams(url.search);
  for(const name of ["w","h","width","height","quality","fit","crop","dpr","fm","format","auto"])identity.delete(name);
  if(host==="images.unsplash.com")for(const name of ["q","ixid","ixlib"])identity.delete(name);
  identity.sort();
  const query=identity.toString();
  return host+path+(query?"?"+query:"");
 }catch{return raw.trim().split(/[?#]/,1)[0].toLowerCase()}
}
/** Deduplicate original assets, not unrelated pictures published on one page.
 * Commons File pages identify one original even across its thumbnail hosts. */
/** Canonical identity for direct Commons File pages only. MediaWiki treats
 * spaces and underscores (including percent-encoded spaces) as equivalent.
 * Preserve filename case after the first letter and never group article URLs. */
export function hudHudCommonsFileIdentity(raw?:string):string|null{
 if(!raw)return null;
 try{
  const url=new URL(raw);
  if(url.protocol!=="https:"||url.hostname!=="commons.wikimedia.org"||
   url.username||url.password||url.port)return null;
  // Commons also links to File pages through its index.php title route.
  // Decode a path once; URLSearchParams already decodes the query title.
  // Accept only the File namespace, never articles or ambiguous selectors.
  const pageTitle=url.pathname.startsWith("/wiki/")?decodeURIComponent(url.pathname.slice("/wiki/".length)):
   url.pathname==="/w/index.php"&&url.searchParams.getAll("title").length===1&&
   url.searchParams.getAll("action").length<=1&&
   (!url.searchParams.has("action")||url.searchParams.get("action")==="view")?
   url.searchParams.get("title")||"":"";
  if(!pageTitle.startsWith("File:"))return null;
  const title=pageTitle.slice("File:".length)
   .normalize("NFC").replace(/[ _]+/g," ").trim();
  if(!title)return null;
  const canonical=title.replace(/^[a-z]/,letter=>letter.toUpperCase()).replace(/ /g,"_");
  return "https://commons.wikimedia.org/wiki/File:"+encodeURIComponent(canonical);
 }catch{return null}
}
/** Wikimedia's own Commons upload path identifies the original even when a
 * provider links to a generic article rather than the File page. Do not
 * infer identity from filenames on arbitrary hosts or other wiki projects. */
export function hudHudCommonsUploadIdentity(raw:string):string|null{
 try{
  const url=new URL(raw);
  if(url.protocol!=="https:"||url.hostname!=="upload.wikimedia.org"||
   url.username||url.password||url.port)return null;
  const file=url.pathname.match(/^\/wikipedia\/commons\/[a-f0-9]\/[a-f0-9]{2}\/([^/]+)$/)||
   url.pathname.match(/^\/wikipedia\/commons\/thumb\/[a-f0-9]\/[a-f0-9]{2}\/([^/]+)\/[^/]+$/);
  return file?hudHudCommonsFileIdentity("https://commons.wikimedia.org/wiki/File:"+file[1]):null;
 }catch{return null}
}
export function hudHudProviderPhotoAssetKey(photo:{imageUrl:string;pageUrl:string}):string{
 return hudHudCommonsUploadIdentity(photo.imageUrl)||hudHudCommonsFileIdentity(photo.pageUrl)||hudHudPhotoAssetKey(photo.imageUrl);
}
/** Resolve both display URL and Commons File page to one original asset
 * within the candidate pool. Ordinary article pages can contain many images.
 * Preserve URL aliases even when only one source record supplies a page. */
export function hudHudPhotoPoolIdentity(photos:readonly {imageUrl:string;pageUrl?:string}[],assetKey:(url:string)=>string=hudHudPhotoAssetKey){
 const parents=new Map<string,string>();
 const root=(key:string):string=>{
  let current=key;
  while(parents.has(current))current=parents.get(current)!;
  return current;
 };
 const pageOwners=new Map<string,string>();
 for(const photo of photos){
  const key=assetKey(photo.imageUrl);
  const page=hudHudCommonsUploadIdentity(photo.imageUrl)||hudHudCommonsFileIdentity(photo.pageUrl);
  if(!key||!page)continue;
  const earlier=pageOwners.get(page);
  if(!earlier){pageOwners.set(page,key);continue}
  const first=root(earlier),current=root(key);
  if(current!==first)parents.set(current,first);
 }
 return (photo:{imageUrl:string})=>root(assetKey(photo.imageUrl));
}

export function interleaveHudHudProviderPhotos<T extends {imageUrl:string;pageUrl:string}>(groups:readonly (readonly T[])[],eligible:(photo:T)=>boolean=()=>true):T[]{
 const ordered:T[]=[];
 for(let i=0;i<60;i++)for(const group of groups){
  const photo=group[i];
  if(photo&&eligible(photo))ordered.push(photo);
 }
 const identity=hudHudPhotoPoolIdentity(ordered);
 const seen=new Set<string>(),out:T[]=[];
 for(const photo of ordered){
  const id=identity(photo);
  if(!id||seen.has(id))continue;
  seen.add(id);out.push(photo);
  if(out.length>=110)return out;
 }
 return out;
}
export function excludeHudHudRankedProviderPhotos<T extends {imageUrl:string;pageUrl:string}>(sources:readonly T[],ranked:readonly T[]):T[]{
 const identity=hudHudPhotoPoolIdentity([...ranked,...sources]);
 const seen=new Set(ranked.map(identity));
 return sources.filter(photo=>!seen.has(identity(photo)));
}
const key=hudHudPhotoAssetKey;
// Preserve source-page identity across rendered URLs for numbered scenes and the rail.
function scenePhotoIdentity(photos:readonly HudHudPhotoChoice[],assetKey:(url:string)=>string=key){
 const identify=hudHudPhotoPoolIdentity(photos.map(photo=>({imageUrl:photo.src,pageUrl:photo.pageUrl})),assetKey);
 return (photo:HudHudPhotoChoice)=>identify({imageUrl:photo.src});
}
/** Collapse original-file aliases only after the caller has checked relevance,
 * rights and decode failures. A failed rendition must not hide a viable one. */
export function hudHudDistinctScenePhotos<T extends HudHudPhotoChoice>(photos:readonly T[]):T[]{
 const identity=scenePhotoIdentity(photos);
 const seen=new Set<string>();
 return photos.filter(photo=>{
  const id=identity(photo);
  if(!id||seen.has(id))return false;
  seen.add(id);return true;
 });
}
/** Allocate only caller-vetted photos, retaining preference order unless moving an
 * earlier assignment gives another narration beat its own distinct image. */
export function allocateHudHudBeatPhotos<T extends HudHudPhotoChoice>(choices:readonly (readonly T[])[],assetKey:(src:string)=>string=key): (T|null)[]{
 const selected:(T|null)[]=Array.from({length:choices.length},()=>null);
 const identity=scenePhotoIdentity(choices.flat(),assetKey);
 const owners=new Map<string,number>();
 const assign=(index:number,visited:Set<number>):boolean=>{
  if(visited.has(index))return false;
  visited.add(index);
  const options=choices[index].filter(photo=>photo?.src&&photo.title?.trim()&&identity(photo));
  const claim=(photo:T)=>{
   selected[index]=photo;
   owners.set(identity(photo),index);
   return true;
  };
  for(const photo of options)if(!owners.has(identity(photo)))return claim(photo);
  for(const photo of options){
   const other=owners.get(identity(photo));
   if(other!==undefined&&assign(other,visited))return claim(photo);
  }
  return false;
 };
 for(let index=0;index<choices.length;index++)assign(index,new Set<number>());
 return selected;
}

/** First show one verified picture for EACH upcoming narration beat, then
 * fill unused spaces round-robin with distinct relevant alternative angles.
 * No synthetic padding, duplicates or unrelated older slides. */
export function buildHudHudFilmstrip<T extends HudHudPhotoChoice>(
 primary:readonly (T|null)[],alternatives:readonly (readonly T[])[],
 currentIndex:number,max=10,currentSrc?:string):HudHudFilmstripEntry<T>[]{
 const cap=Math.max(0,Math.min(10,Math.floor(max)));
 if(!cap||!primary.length)return [];
 const start=Math.max(0,Math.min(primary.length-1,currentIndex+1));
 const target=[...Array(primary.length-start)].map((_,i)=>start+i);
 // If at the final beat, offer other verified angles for that beat.
 if(!target.length)target.push(Math.max(0,Math.min(primary.length-1,currentIndex)));
 const seen=new Set<string>(),result:HudHudFilmstripEntry<T>[]=[];
 const identity=scenePhotoIdentity([
  ...primary.filter((photo):photo is T=>Boolean(photo)),...alternatives.flat(),
  ...(currentSrc?.trim()?[{src:currentSrc}]:[])
 ]);
 // Exclude the actual current frame, including CDN-size variants.
 if(currentSrc?.trim())seen.add(identity({src:currentSrc}));
 const represented=new Set<number>();
 // Reserve ALL numbered-beat primaries, even those outside the upcoming
 // rail. An earlier beat's asset must not masquerade as a later alternative
 // when the active frame is an alternate or a spoken-cue image.
 const reservedForOtherScene=(id:string,sceneIndex:number)=>primary.some((photo,index)=>
  index!==sceneIndex&&Boolean(photo?.src)&&identity(photo!)===id);
 const add=(image:T|null|undefined,sceneIndex:number)=>{
  if(!image?.src||!image.title?.trim())return false;
  const id=identity(image);if(!id||seen.has(id)||reservedForOtherScene(id,sceneIndex))return false;
  seen.add(id);
  represented.add(sceneIndex);
  result.push({photo:image,sceneIndex,
   option:result.filter(item=>item.sceneIndex===sceneIndex).length+1});
  return true;
 };
 // Guarantee breadth before extra variants crowd out later scenes.
 for(const index of target){add(primary[index],index);if(result.length===cap)return result}
 // Match uncovered beats to distinct alternatives before adding extras.
 // A shared alternative must not starve a later beat if an earlier beat
 // has another vetted choice. Keep primary assignments and current frame
 // reserved; only move provisional alternatives along an augmenting path.
 const pending=new Map<number,T>(),owners=new Map<string,number>();
 const assign=(index:number,visited:Set<number>):boolean=>{
  if(visited.has(index))return false;
  visited.add(index);
  const options=(alternatives[index]||[]).filter(image=>
   image?.src&&image.title?.trim()&&!seen.has(identity(image))&&Boolean(identity(image))&&
   !reservedForOtherScene(identity(image),index));
  const use=(image:T)=>{
   pending.set(index,image);owners.set(identity(image),index);return true;
  };
  for(const image of options)if(!owners.has(identity(image)))return use(image);
  for(const image of options){
   const previous=owners.get(identity(image));
   if(previous!==undefined&&assign(previous,visited))return use(image);
  }
  return false;
 };
 for(const index of target){
  if(represented.has(index))continue;
  if(result.length+pending.size>=cap)break;
  assign(index,new Set<number>());
 }
 for(const index of target)add(pending.get(index),index);
 result.sort((a,b)=>a.sceneIndex-b.sceneIndex);
 if(result.length===cap)return result;
 const rounds=Math.max(1,...target.map(index=>alternatives[index]?.length||0));
 for(let round=0;round<rounds;round++){
  for(const index of target){
   const candidate=alternatives[index]?.[round];
   add(candidate,index);
   if(result.length===cap)return result;
  }
 }
 return result;
}
