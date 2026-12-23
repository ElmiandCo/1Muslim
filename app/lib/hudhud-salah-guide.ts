import {SALAH_STEPS,type SalahStage} from "../components/PrayerEducationData.ts";

/** The exact six illustrations already used by Ṣalāh Studio. No search,
 * external URLs, generated religious art, or inference from appearance. */
export const SALAH_ILLUSTRATIONS={
 takbir:{src:"/assets/takbir.PNG",alt:"Raising both hands to begin Salah"},
 qiyam:{src:"/assets/qiyam.PNG",alt:"Standing in Salah (Qiyām)"},
 ruku:{src:"/assets/ruku.PNG",alt:"Bowing for Rukūʿ"},
 sujud:{src:"/assets/sujud.PNG",alt:"Prostrating for Sujūd"},
 tashahhud:{src:"/assets/tashahhud.PNG",alt:"Sitting during Tashahhud"},
 taslim:{src:"/assets/taslim.PNG",alt:"Completing Salah with Taslīm"}
} as const;
export type SalahPose=keyof typeof SALAH_ILLUSTRATIONS;
export function salahPoseForStep(stage:SalahStage,stepId?:string):SalahPose{
 return stepId==="takbir"?"takbir":stepId==="salam"?"taslim":
  stage==="bow"?"ruku":stage==="prostrate"?"sujud":stage==="sit"?"tashahhud":"qiyam";
}
export type HudHudSalahVisual={id:string;title:string;term:string;pose:SalahPose;index:number;count:number;source?:string;representative?:boolean};
export function hudHudSalahGuideIntent(value:string){
 const q=value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
  .replace(/[^a-z\s]/g," ").replace(/\s+/g," ").trim()
  .replace(/^(?:(?:hey|hi) )?(?:hud\s*hud )?/,"")
  .replace(/^(?:please |can you |could you |would you )+/,"")
  .replace(/(?: please| hud\s*hud)$/,"").trim();
 // Only a general Islamic prayer tutorial. Specific prayers, schools, du'a,
 // wudu, prayer times and direction questions remain normal answers.
 return /^(?:(?:teach|show|tell|guide) me (?:how to|through) |how (?:to|do i|can i|should i|do we) |(?:steps (?:to|of|for) |step by step ))(?:pray(?:er)?|(?:perform|do) (?:the )?(?:salah|salat|namaz|prayer)|salah|salat|namaz)(?: (?:in islam|as a muslim|for beginners|step by step|with pictures|with illustrations))*$/.test(q)||
  /^(?:islamic prayer|salah|salat|namaz) (?:tutorial|guide|step by step|for beginners)$/.test(q);
}
export function hudHudSalahPassages(){
 const count=SALAH_STEPS.length;
 const texts=SALAH_STEPS.map((step,i)=>{
  const introduction=i===0?"This is a common Sunni prayer guide; details vary by school. Before starting, make sure you have performed wudu if needed. ":"";
  const ending=step.id==="salam"?" The number of rakʿahs depends on the prayer; the full Salah Studio guide explains the daily prayer counts.":"";
  return introduction+step.title+". "+step.instructions+" "+(step.repeat?step.repeat+" ":"")+ending.trimStart();
 });
 const fullText=texts.map(text=>text.trim()).join("\n\n");
 let start=0;
 return SALAH_STEPS.map((step,index)=>{
  const narration=texts[index].trim(),end=start+narration.length;
  const prayerStep:HudHudSalahVisual={id:step.id,title:step.title,term:step.term,pose:salahPoseForStep(step.stage,step.id),index:index+1,count,source:step.source,
   representative:step.id==="rise"||step.id==="jalsah"};
  const scene={kind:"passage" as const,fullText,range:{start,end},narration,prayerStep};
  start=end+2;return scene;
 });
}
export function hudHudSalahGuideContent(){return hudHudSalahPassages()[0]?.fullText||""}
