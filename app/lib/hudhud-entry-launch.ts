export const ENTRY_TOPICS=[
 {id:"kaaba",label:"Kaaba",icon:"🕋",description:"Find your direction, then explore the Kaaba."},
 {id:"quran",label:"Qur’an",icon:"۞",description:"Open the Qur’an library.",href:"/quran-library"},
 {id:"prayer",label:"Prayer times",icon:"◷",description:"See your daily prayer schedule.",href:"/widget-tools/prayer"},
 {id:"deepwatch",label:"DeepWatch",icon:"▷",description:"Explore films, stories and more.",href:"/deepwatch"},
 {id:"search",label:"Search",icon:"⌕",description:"Ask, explore and discover with HudHud."},
 {id:"messenger",label:"Messenger",icon:"◉",description:"Open your conversations.",href:"/messages"},
 {id:"shop",label:"Shop",icon:"◇",description:"Explore prayer mats in the marketplace."},
 {id:"space",label:"Space",icon:"✧",description:"Explore the solar system in NASA Eyes."}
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

/** Orbit positions are percentages of the same measured dial square. A
 * non-Qibla selection moves slightly inward; a real Qibla capture is separate. */
export function entryOrbitPoint(index:number,active:number,selected:EntryTopic){
 const a=(index-active)*Math.PI/4-Math.PI/2;
 const oppositePrayer=ENTRY_TOPICS[index]?.id==="prayer"&&entryTopicStep(index-active,0)===4;
 const radius=index===active?(selected==="kaaba"?40:36):oppositePrayer?39:43;
 return {x:50+radius*Math.cos(a),y:50+radius*Math.sin(a)};
}
