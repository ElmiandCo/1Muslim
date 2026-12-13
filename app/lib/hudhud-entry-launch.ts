export const ENTRY_TOPICS=[
 {id:"kaaba",label:"Kaaba",icon:"🕋",description:"Find your direction, then explore the Kaaba."},
 {id:"quran",label:"Qur’an",icon:"۞",description:"Open the Qur’an library.",href:"/quran-library"},
 {id:"prayer",label:"Prayer times",icon:"◷",description:"See your daily prayer schedule.",href:"/widget-tools/prayer"},
 {id:"deepwatch",label:"DeepWatch",icon:"▷",description:"Explore films, stories and more.",href:"/deepwatch"},
 {id:"search",label:"Search",icon:"⌕",description:"Ask, explore and discover with HudHud."},
 {id:"messenger",label:"Messenger",icon:"◉",description:"Open your conversations.",href:"/messages"},
 {id:"shop",label:"Shop",icon:"◇",description:"Browse products, gifts and modest fashion."},
 {id:"space",label:"Space",icon:"✧",description:"Explore the solar system in NASA Eyes."},
 {id:"nature",label:"Nature",icon:"",description:"Explore landscapes, wildlife and the natural world."},
 {id:"commercial",label:"One Muslim",icon:"",description:"Replay the One Muslim commercial."}
] as const;
export type EntryTopic=typeof ENTRY_TOPICS[number]["id"];
export type EntryRoute="/quran-library"|"/widget-tools/prayer"|"/deepwatch"|"/messages";
export const ENTRY_KAABA_QUERY="Tell me about the Kaaba in Makkah and its significance.";
export const ENTRY_KAABA_PHOTO={
 title:"The Kaaba in Makkah",
 imageUrl:"https://upload.wikimedia.org/wikipedia/commons/0/06/Kaaba.jpg",
 thumbnailUrl:"https://upload.wikimedia.org/wikipedia/commons/0/06/Kaaba.jpg",
 pageUrl:"https://commons.wikimedia.org/wiki/File:Kaaba.jpg",
 source:"Wikimedia Commons · Benjamin Richter · CC BY-SA 4.0",
 attribution:"Benjamin Richter",
 license:"CC BY-SA 4.0",
 licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/"
} as const;
export function entryRoute(id:EntryTopic):EntryRoute|null{
 const item=ENTRY_TOPICS.find(x=>x.id===id);
 return item&&"href" in item?item.href:null;
}
export function entryTopicStep(index:number,steps:number){
 return ((index+steps)%ENTRY_TOPICS.length+ENTRY_TOPICS.length)%ENTRY_TOPICS.length;
}
export function qiblaAngularError(angle:number){
 return Math.abs(((angle+180)%360+360)%360-180);
}
export function qiblaMagneticCapture(previous:boolean,live:boolean,error:number){
 return live&&Number.isFinite(error)&&error<=(previous?10:6);
}
export function qiblaDockScale(live:boolean,error:number){
 return live?1+.75*Math.max(0,1-error/30):1;
}

/** A ten-position ring with a slightly wider Kaaba capture zone. The
 * direction sensor is independent of menu rotation; no artificial alignment. */
export const ENTRY_ORBIT_STEP=360/ENTRY_TOPICS.length;
export function entryOrbitDelta(previous:number,next:number){return ((next-previous+540)%360)-180}
export function entrySpinStep(start:number,previous:number,rotation:number){
 let steps=previous;
 for(let count=0;count<ENTRY_TOPICS.length*2;count++){
  const remainder=rotation-steps*ENTRY_ORBIT_STEP;
  const sign=Math.sign(remainder);
  if(!sign)break;
  const current=ENTRY_TOPICS[entryTopicStep(start,-steps)].id;
  const target=ENTRY_TOPICS[entryTopicStep(start,-steps-sign)].id;
  const threshold=ENTRY_ORBIT_STEP*(target==="kaaba"?.39:current==="kaaba"?.63:.54);
  if(Math.abs(remainder)<threshold)break;
  const next=steps+sign;
  // Avoid oscillation across the asymmetric boundary during a single update.
  if(Math.sign(rotation-next*ENTRY_ORBIT_STEP)!==sign){steps=next;break}
  steps=next;
 }
 return steps;
}
export function entryOrbitPoint(index:number,active:number,selected:EntryTopic,offset=0){
 const a=((index-active)*ENTRY_ORBIT_STEP+offset-90)*Math.PI/180;
 const radius=index===active?(selected==="kaaba"?39:34):ENTRY_TOPICS[index]?.id==="kaaba"?43:38;
 return {x:50+radius*Math.cos(a),y:50+radius*Math.sin(a)};
}

/** Verified public photo used as the landing wallpaper. CC0, Bjelica, 2024.
 * Keep the existing independently credited Kaaba photo as a load fallback. */
export const ENTRY_KAABA_WALLPAPER={
 title:"The Kaaba at night · Makkah",
 imageUrl:"https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Kaaba_at_night_in_2024.jpg/960px-Kaaba_at_night_in_2024.jpg",
 pageUrl:"https://commons.wikimedia.org/wiki/File:Kaaba_at_night_in_2024.jpg",
 source:"Wikimedia Commons",attribution:"Bjelica",license:"CC0 1.0",
 licenseUrl:"https://creativecommons.org/publicdomain/zero/1.0/"
} as const;
