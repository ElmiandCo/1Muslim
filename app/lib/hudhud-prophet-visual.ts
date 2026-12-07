/** First-party names only. Never substitute a web portrait for a prophet. */
const NAMES=[
 ["Adam","آدم","adam"], ["Idris","إدريس","idris|idrees|enoch"],
 ["Nuh","نوح","nuh|nooh|noah"], ["Hud","هود","hud"],
 ["Salih","صالح","salih|saleh|salih"],
 ["Ibrahim","إبراهيم","ibrahim|abraham"], ["Lut","لوط","lut|lot"],
 ["Ismail","إسماعيل","ismail|ishmael"], ["Ishaq","إسحاق","ishaq|isaac"],
 ["Yaqub","يعقوب","yaqub|yaqub|jacob"],
 ["Yusuf","يوسف","yusuf|joseph"], ["Ayyub","أيوب","ayyub|ayub|job"],
 ["Shuayb","شعيب","shuayb|shuaib|jethro"],
 ["Musa","موسى","musa|moses"], ["Harun","هارون","harun|aaron"],
 ["Dhul Kifl","ذو الكفل","dhul[- ]?kifl|zul[- ]?kifl"],
 ["Dawud","داود","dawud|david"], ["Sulayman","سليمان","sulayman|sulaiman|solomon"],
 ["Ilyas","إلياس","ilyas|elijah"], ["Al Yasa","اليسع","al[- ]?yasa|elisha"],
 ["Yunus","يونس","yunus|jonah"], ["Zakariya","زكريا","zakariya|zakaria|zechariah|zachariah"],
 ["Yahya","يحيى","yahya|john the baptist"], ["Isa","عيسى","isa|jesus"],
 ["Muhammad","محمد","muhammad|mohammed|mohammad|rasulullah"]
] as const;
export type HudHudProphetVisual={id:string;arabic:string;honorific:string};
export const HUDHUD_PROPHET_NAMES:readonly HudHudProphetVisual[]=NAMES.map(([id,arabic])=>({
 id,arabic,honorific:id==="Muhammad"?"صلى الله عليه وسلم":"عليه السلام"
}));
const context=/(?:\b(?:prophets?|messengers?|nabi|rasul|rasulullah|qur['’]?an|quran|islam|seerah|sunnah|peace be upon|pbuh)\b|(?:الأنبياء|نبي|النبي|رسول|عليه السلام|صلى الله عليه وسلم))/iu;
const ambiguous=new Set(["Hud","Lut","Ayyub","Dawud","Adam","Salih"]);
function mentions(text:string):{name:HudHudProphetVisual;at:number;alias:string}[]{
 const normalized=text.normalize("NFC").replace(/[\u064B-\u065F\u0670]/gu,"");
 const found:{name:HudHudProphetVisual;at:number;alias:string}[]=[];
 for(let i=0;i<NAMES.length;i++){
  const [id,arabic,aliases]=NAMES[i];
  const rx=new RegExp(`(?<![\\p{L}])(?:${aliases}|${arabic})(?![\\p{L}])`,"giu");
  for(const match of normalized.matchAll(rx)){
   const alias=match[0].toLowerCase();
   // A handful of common words and public names need explicit religious
   // context. A bare Solomon is ambiguous and therefore stays calligraphy.
   if((ambiguous.has(id)||alias==="job"||alias==="lot")&&!context.test(text))continue;
   if(!context.test(text)&&(/\b(?:solomon islands|adam smith|muhammad ali)\b/i.test(text)))continue;
   found.push({name:HUDHUD_PROPHET_NAMES[i],at:match.index??0,alias});
  }
 }
 return found.sort((a,b)=>a.at-b.at);
}
/** Match the narrated subject before any generic photo lookup. Audio progress
 * can move the calligraphy between two prophets in the same spoken passage. */
export function hudHudProphetVisual(question:string,passage="",activeChar=-1):HudHudProphetVisual|null{
 const inPassage=mentions(passage);
 if(inPassage.length){
  const current=activeChar<0?inPassage[0]:
   [...inPassage].reverse().find(item=>item.at<=activeChar)??inPassage[0];
  return current.name;
 }
 const inQuestion=mentions(question);
 if(inQuestion.length)return inQuestion[0].name;
 if(context.test(question)&&/\b(?:prophets?|messengers?)\b|(?:الأنبياء|النبي|الرسل)/iu.test(question))
  return {id:"Prophets",arabic:"الأنبياء",honorific:"عليهم السلام"};
 return null;
}
