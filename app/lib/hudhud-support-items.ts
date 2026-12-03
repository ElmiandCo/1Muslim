/** Intent-based supporting content for the EXISTING Home results slot.
 * Does not ask a model to guess: source links come only from the retrieved
 * public search results, and first-party suggestions use real app routes.
 * The upper HudHud slideshow remains the main presentation.
 */
export type HudHudSupportItem={
 kind:"source"|"quran"|"deepwatch";
 title:string; description:string; href:string; thumbnailUrl:string|null;
 typeLabel:string;
};
export type HudHudPublicResult={
 title:string; description?:string|null;url:string;
 thumbnailUrl?:string|null;kind?:string|null;
};
export function hudHudSocialOnlyQuery(raw:string):boolean{
 const text=raw.trim().toLowerCase().replace(/[!.?,]+/g,"").replace(/\s+/g," ");
 return /^(?:hi|hello|hey|yo|you|thanks|thank you|thank you hudhud|ok|okay|yes|no|assalamu alaikum|as salam alaikum|as-salamu alaykum|salam|are you there|can you hear me|are you listening|how are you|good morning|good evening|what's up)$/.test(text);
}
const validHttps=(s:string):boolean=>{
 try{return new URL(s).protocol==="https:"}catch{return false}
};
export function hudHudSupportItems(raw:string,results:readonly HudHudPublicResult[]):HudHudSupportItem[]{
 const query=raw.trim();
 if(!query||hudHudSocialOnlyQuery(query))return [];
 const items:HudHudSupportItem[]=[];
 const quran=/(?:\bqur(?:['’]?an|an)\b|\b(?:surah|sura|ayah|ayat|tilawah|quranic|recitation|recite)\b)/i.test(query);
 const video=/\b(?:deepwatch|movies?|films?|series|episodes?|watch|videos?|clips?|seerah)\b/i.test(query);
 if(quran)items.push({
  kind:"quran",title:"Explore Qur’an Reader",
  description:"Open the Qur’an library to explore chapters and verses.",
  href:"/quran-library",thumbnailUrl:"/assets/HudHud-Quran.PNG",typeLabel:"1Muslim · Qur’an"
 });
 if(video)items.push({
  kind:"deepwatch",title:"Explore DeepWatch",
  description:"Browse films, programs and video episodes.",
  href:"/deepwatch",thumbnailUrl:"/assets/deepwatch-icon.PNG",typeLabel:"1Muslim · Video"
 });
 const askForMultiple=/\b(?:links|sources|results|websites|articles|compare|research)\b/i.test(query);
 const maxSources=askForMultiple?3:items.length?1:1;
 const seen=new Set<string>();
 for(const result of results){
  if(items.length>=3||seen.size>=maxSources)break;
  if(!result.title?.trim()||!validHttps(result.url))continue;
  const canonical=result.url.trim();
  if(seen.has(canonical))continue;
  seen.add(canonical);
  items.push({
   kind:"source",title:result.title.trim(),
   description:(result.description||"Open the source to read more.").replace(/\s+/g," ").trim().slice(0,155),
   href:canonical,
   thumbnailUrl:result.thumbnailUrl&&validHttps(result.thumbnailUrl)?result.thumbnailUrl:null,
   typeLabel:result.kind==="video"?"Video":result.kind==="news"?"News":"Web result"
  });
 }
 return items;
}
