/** HudHud's story-act director is a pure structural transform of verified
 * answer excerpts. An "information slide" is a written/spoken passage;
 * photos remain a separate visual track and do not consume passage slots.
 *
 * Never invent an outro, abridge factual claims, reword Qur'an/hadith, or turn
 * unverified web content into a clip. No network, private data, or storage.
 */
export type HudHudCinematicAct="intro"|"informative"|"outro";
export type HudHudSourcePassage={start:number;end:number;text:string};
export type HudHudCinematicPassage=HudHudSourcePassage &{
 act:HudHudCinematicAct;
 actIndex:number;
 actLength:number;
 /** Maximum distinct verified images over the ENTIRE act, not per slide. */
 actPhotoCap:3|20;
 /** Optional clip budget: only resolved by independently approved media UI. */
 actVideoCap:0|3;
};
const MAX_INFO_SLIDES=5;
const capForAct=(act:HudHudCinematicAct):3|20=>act==="informative"?20:3;

/** A response normally yields 1–2 intro information slides, 1–2 explanatory
 * slides and a short original conclusion. Very short responses need fewer
 * acts; no boilerplate is generated to fill empty slots. For source lists
 * with many numbered points, group adjacent entries INSIDE the same
 * information slide, keeping every original character and speaking order.
 */
export function planHudHudCinematicPassages(
 fullText:string,selected:readonly HudHudSourcePassage[]
):HudHudCinematicPassage[]{
 if(!fullText||!selected.length)return [];
 const source=fullText.trim();
 if(!source)return [];
 let lastEnd=0;
 for(const part of selected){
  if(!Number.isSafeInteger(part.start)||!Number.isSafeInteger(part.end)||
   part.start<lastEnd||part.end>source.length||part.end<=part.start||
   source.slice(part.start,part.end)!==part.text)return [];
  lastEnd=part.end;
 }
 const count=Math.min(MAX_INFO_SLIDES,selected.length);
 const groups:HudHudSourcePassage[]=[];
 // Retain the existing source-exact passage boundaries for ordinary answers.
 // The only regrouping is lists longer than five information cards.
 if(selected.length<=MAX_INFO_SLIDES)groups.push(...selected);
 else{
  const size=Math.floor(selected.length/count);
  const remainder=selected.length%count;
  let cursor=0;
  for(let i=0;i<count;i++){
   const take=size+(i<remainder?1:0);
   const start=selected[cursor].start,end=selected[cursor+take-1].end;
   groups.push({start,end,text:source.slice(start,end)});
   cursor+=take;
  }
 }
 const labels:HudHudCinematicAct[]=count===1?["intro"]:
  count===2?["intro","informative"]:
  count===3?["intro","informative","outro"]:
  count===4?["intro","informative","informative","outro"]:
  ["intro","intro","informative","informative","outro"];
 const totals:Record<HudHudCinematicAct,number>={intro:0,informative:0,outro:0};
 for(const label of labels)totals[label]++;
 const seen:Record<HudHudCinematicAct,number>={intro:0,informative:0,outro:0};
 return groups.map((part,index)=>{
  const act=labels[index];
  return {...part,act,actIndex:seen[act]++,actLength:totals[act],
   actPhotoCap:capForAct(act),actVideoCap:act==="outro"?3:0};
 });
}

/** Three-chapter boundaries are *text* chapters; reuse up to three already
 * sourced photos as a quiet visual recap rather than requesting or guessing
 * an invented video. Playback elsewhere must separately verify clips.
 */
export function hudHudCinematicRecapImages<T extends {imageUrl:string;title:string;source:string}>(
 photos:readonly T[],limit=3
):T[]{
 if(!Number.isSafeInteger(limit)||limit<0)return [];
 const urls=new Set<string>();
 return photos.filter(photo=>{
  if(!photo.imageUrl||!photo.title.trim()||!photo.source.trim()||
   urls.has(photo.imageUrl))return false;
  urls.add(photo.imageUrl);return true;
 }).slice(0,Math.min(3,limit));
}
