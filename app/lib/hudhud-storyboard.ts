import type {HudHudLine,HudHudImage,HudHudMatch} from "../hudhud/HudHudFocusStage";

/** Visual scenes may only present evidence already returned by trusted HudHud
 * endpoints. A language-model citation is NOT a verified hadith. */
export type HudHudVerifiedHadith={
 collection:string;number:string;excerpt:string;sourceUrl:string;verified:true;
};
export type HudHudStoryScene=
 | {kind:"image";image:HudHudImage;narration:string}
 | {kind:"verse";verse:NonNullable<HudHudLine["verses"]>[number];narration:string}
 | {kind:"hadith";hadith:HudHudVerifiedHadith;narration:string}
 | {kind:"results";matches:HudHudMatch[];narration:string}
 | {kind:"answer";text:string;narration:string};

const https=(value:unknown):value is string=>{
 if(typeof value!=="string"||value.length>2048)return false;
 try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password}catch{return false}
};
const wordList=(value:string)=>value.trim().match(/\S+/g)||[];

/** Only a user-explicit picture plus exact Qur'an reference authorizes a
 * second first-party, independently verified verse lookup. Never guess a verse
 * for a topic, generate revelation, or silently run general web searches. */
export function requestedIllustratedVerseKey(message:string):string|null{
 if(!/\b(?:images?|pictures?|photos?|illustrations?)\b/i.test(message)
   ||!/\b(?:qur['’]?an|quran|surah|sura|verses?|ayah|ayat)\b/i.test(message))return null;
 const explicit=/(?:^|\D)(\d{1,3})\s*:\s*(\d{1,3})(?!\d)/.exec(message)
  ||/\b(?:surah|sura|chapter)\s+(\d{1,3})\s+(?:verse|ayah|ayat)\s+(\d{1,3})\b/i.exec(message);
 if(!explicit)return null;
 const chapter=Number(explicit[1]),ayah=Number(explicit[2]);
 return chapter>=1&&chapter<=114&&ayah>=1&&ayah<=286?chapter+":"+ayah:null;
}

export function storyExcerpt(text:string,limit=25):string{
 const safe=text.replace(/\s+/g," ").trim().slice(0,2400);
 if(!safe)return "";
 const sentence=safe.match(/^.+?[.!?](?=\s|$)/)?.[0]||safe;
 const words=wordList(sentence);
 return words.length>limit?words.slice(0,limit).join(" ")+"…":sentence.slice(0,300);
}
export function shortStoryAnswer(text:string):string{
 const clean=text.replace(/\s+/g," ").trim();
 const sentences=clean.match(/[^.!?]+[.!?]+(?:\s|$)/g)?.map(s=>s.trim()).filter(Boolean)||[];
 // Prefer a short, self-contained concluding statement when present.
 const candidate=[...sentences].reverse().find(s=>wordList(s).length>=3&&wordList(s).length<=18)
   ||sentences[0]||clean;
 return storyExcerpt(candidate,18);
}
export function buildHudHudStoryboard(line:HudHudLine):HudHudStoryScene[]{
 if(line.role!=="assistant")return [];
 const scenes:HudHudStoryScene[]=[];
 // Only provider-backed photos, never untrusted markdown image URLs. The
 // slideshow and the homepage photo strip use the same images in the same order.
 for(const image of (line.images||[]).slice(0,3)){
  if(image&&https(image.imageUrl)&&https(image.thumbnailUrl)&&https(image.pageUrl)
    &&typeof image.title==="string"&&typeof image.source==="string"){
   scenes.push({kind:"image",image,narration:"Here is a photo. "+storyExcerpt(image.title,12)});
  }
 }
 const verse=line.verses?.[0];
 if(verse&&/^\d{1,3}:\d{1,3}$/.test(verse.key)&&Number(verse.key.split(":")[0])>=1&&Number(verse.key.split(":")[0])<=114
   &&Number(verse.key.split(":")[1])>=1&&Number(verse.key.split(":")[1])<=286&&verse.arabic?.trim()
   &&verse.english?.trim()&&verse.translation?.trim()){
  scenes.push({kind:"verse",verse,narration:
   "Here is the verified Qur'an verse. The Arabic and its English meaning are on screen."});
 }
 // Hadith require an independently verified, explicit citation. Never
 // construct a narration or authentic grading from a generic search result.
 const hadith=line.verifiedHadith;
 if(hadith?.verified===true&&/^\d+(?::\d+)?$/.test(hadith.number)
   &&hadith.collection?.trim()&&hadith.excerpt?.trim()&&https(hadith.sourceUrl)
   &&new URL(hadith.sourceUrl).hostname==="sunnah.com"){
  scenes.push({kind:"hadith",hadith,narration:
   "This cited hadith is available to review at its original source."});
 }
 if(line.presentation?.kind==="results"&&line.matches?.length){
  const matches=line.matches.filter(m=>m.title&&m.href&&
   ((m.href.startsWith("/")&&!m.href.startsWith("//"))||https(m.href))).slice(0,3);
  if(matches.length)scenes.push({kind:"results",matches,narration:"Here are the verified results for you."});
 }
 const reply=line.content?.trim()||"";
 if(reply){
  if(scenes.length===0&&wordList(reply).length>62){
   const pieces=reply.match(/[^.!?]+[.!?]*(?:\s|$)/g)?.map(x=>x.trim()).filter(Boolean)||[];
   if(pieces.length>=3){
    let piece="";
    for(const item of pieces){
     if((piece+" "+item).length>250&&piece){
      const preview=storyExcerpt(piece,35);
      if(preview)scenes.push({kind:"answer",text:preview,narration:preview});
      piece=item;
     }else piece=(piece+" "+item).trim();
     if(scenes.length>=2)break;
    }
   }
  }
  const summary=scenes.length?shortStoryAnswer(reply):storyExcerpt(reply,32);
  if(summary)scenes.push({kind:"answer",text:summary,narration:summary});
 }
 return scenes.slice(0,5);
}
/** Timed fallbacks respect a sensible minimum for reading when muted or
 * speech events are not reported by iOS. No elapsed timer runs off-screen. */
export function storySceneHoldMs(scene:HudHudStoryScene):number{
 const reading=scene.kind==="verse"?wordList(scene.verse.english).length:
  scene.kind==="hadith"?wordList(scene.hadith.excerpt).length:
  scene.kind==="answer"?wordList(scene.text).length:wordList(scene.narration).length;
 return Math.min(7500,Math.max(2400,reading*290+800));
}
/** A best-effort estimate for generated audio, which has no word timestamps.
 * Browser-native onboundary events take priority when available. */
export function approximateStoryWordChar(text:string,elapsedMs:number,durationMs?:number|null):number{
 const matches=[...text.matchAll(/\S+/g)];
 if(!matches.length)return -1;
 const total=durationMs&&Number.isFinite(durationMs)&&durationMs>250
  ?Math.min(1,Math.max(0,elapsedMs/durationMs))
  :Math.min(1,Math.max(0,elapsedMs/(matches.length*420+300)));
 const index=Math.min(matches.length-1,Math.floor(total*matches.length));
 return matches[index].index??0;
}
