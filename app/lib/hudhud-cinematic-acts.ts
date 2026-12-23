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
// A full educational answer can contain 1–2 intro information slides,
 // 5–10 substantive information slides and one original conclusion.
 // These are text chapters only; image changes are independent.
const MIN_DEEP_SLIDES=5;
const MAX_DEEP_SLIDES=10;
const MAX_INFO_SLIDES=2+MAX_DEEP_SLIDES+1;
const capForAct=(act:HudHudCinematicAct):3|20=>act==="informative"?20:3;

/** A response usually yields 1–2 introduction information slides,
 * 5–10 deeper explanation slides (when enough distinct actual content exists)
 * and a short source-exact conclusion. Never synthesize five informational
 * slides from a two-sentence answer. Numbered subjects retain their order
 * and get their own information slide whenever the 13-card safety cap allows.
 * Only exceptionally long lists need contiguous grouping, without dropping
 * a single numbered point.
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
 // Retain every source-exact passage boundary for ordinary answers.
 // Only group exceptionally long >13-section answers, never collapse a
 // 7–12-topic explanation into two overstuffed "deep dive" cards.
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
 // Reserve up to two genuine opening chapters for longer explanations.
 // Five to ten substantive cards are driven by available sections, not a
 // made-up fixed quota. The last existing passage remains the conclusion.
 const introCount=count>=MAX_INFO_SLIDES?2:1;
 const hasOutro=count>=3;
 const deepCount=count-introCount-(hasOutro?1:0);
 const labels:HudHudCinematicAct[]=Array.from({length:count},(_,index)=>
  index<introCount?"intro":hasOutro&&index===count-1?"outro":"informative");
 // Guard against a silent structural regression that could squash a
 // long numbered lesson back into one or two deep-dive information cards.
 if(count>=MIN_DEEP_SLIDES+2&&deepCount<MIN_DEEP_SLIDES)throw Error("Lost deep explanation slides");
 if(deepCount>MAX_DEEP_SLIDES)throw Error("Too many deep explanation slides");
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
