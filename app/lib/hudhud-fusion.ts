import {paneCommand} from "./hudhud-pane-command.ts";
import {adjacentHomeQuranVerseKey} from "./quran-verse-navigation.ts";

export type FusionScene={
 verse?:string|null; prophet?:string; subject?:string; photo?:string;
 analytics?:boolean; slide?:number; count?:number;
};
export type FusionPort={current:((words:string)=>boolean)|null};
export function hudHudTitle(value:string){
 return value.replace(/^(?:please |can you |could you )*/i,"")
  .replace(/^(?:show me |tell me about |explain |search for |what is |how does )/i,"")
  .replace(/[?.!]+$/,"").trim().split(/\s+/).slice(0,7).join(" ").slice(0,55);
}
/** Exact, local commands only. No server-provided string can select a route or a control. */
export function fusionIntent(words:string){
 const s=words.toLowerCase().replace(/[.?!,]+/g," ").trim().replace(/\s+/g," ")
  .replace(/^(?:hey )?(?:hud ?hud )?(?:please |can you |could you )?/,"").replace(/ please$/,"");
 const arabic=s.replace(/[؟،\u064b-\u065f]/gu,"").trim().replace(/^يا هدهد /u,"");
 if(/^(?:اعرض |أظهر )?(?:الآية|الاية|الصورة|الشريحة) السابقة$/u.test(arabic))return "previous";
 if(/^(?:اعرض |أظهر )?(?:الآية|الاية|الصورة|الشريحة) التالية$/u.test(arabic))return "next";
 if(/^(?:اشرح هذا|اشرح هذه الآية|اشرح هذه الصورة|اشرح هذا الجزء)$/u.test(arabic))return "explain";
 if(/^(?:كبر الصورة|كبر هذا|تكبير)$/u.test(arabic))return "expand";
 if(/^(?:صغر الصورة|صغر هذا|تصغير)$/u.test(arabic))return "shrink";
 if(/^(?:go back to |show me |go to )?(?:the )?(?:previous|last) (?:one|photo|image|picture|verse|ayah|chart|graph)$/.test(s))return "previous";
 if(/^(?:show me |go to )?(?:the )?next (?:one|photo|image|picture|verse|ayah|chart|graph)$/.test(s))return "next";
 if(/^(?:make (?:that|this|it) bigger|expand (?:that|this|it|the chart)|zoom in)$/.test(s))return "expand";
 if(/^(?:make (?:that|this|it) smaller|shrink (?:that|this|it)|zoom out)$/.test(s))return "shrink";
 if(paneCommand(words))return "camera";
 if(/^(?:play (?:that|it) again|replay(?: it| that| the presentation)?)$/.test(s))return "replay";
 if(/^open (?:that|this|the) (?:verse|ayah)$/.test(s))return "open";
 if(/^(?:show me something similar|more like (?:that|this)|show me more like (?:this|that))$/.test(s))return "similar";
 if(/^(?:show me more|tell me more|continue explaining|more about (?:that|those things))$/.test(s))return "more";
 if(/^(?:explain (?:this part|that part|this|that|those things|it|this verse|that verse)|what are those things)$/.test(s))return "explain";
 if(/^(?:i don['’]?t understand|i['’]?m confused|make (?:that|it) simpler|explain (?:that|it) more simply)$/.test(s))return "simplify";
 return null;
}
export function resolveFusion(words:string,scene:FusionScene){
 const intent=fusionIntent(words);
 if(!intent||intent==="camera")return null;
 if(intent==="previous"||intent==="next"){
  const step:1|-1=intent==="next"?1:-1;
  if(scene.verse)return {kind:"verse",key:adjacentHomeQuranVerseKey(scene.verse,step),step} as const;
  if(scene.analytics)return {kind:"chart",step} as const;
  if(scene.photo&&/(?:\b(?:image|picture|photo)\b|الصورة)/i.test(words))return {kind:"photo",step} as const;
  if((scene.count??0)>1)return {kind:"slide",index:Math.max(0,Math.min((scene.count??1)-1,(scene.slide??0)+step))} as const;
  return scene.photo?{kind:"photo",step} as const:null;
 }
 if(intent==="open")return scene.verse?{kind:"open",key:scene.verse} as const:null;
 if(intent==="expand"||intent==="shrink")return {kind:"size",expanded:intent==="expand"} as const;
 if(intent==="replay")return {kind:"replay"} as const;
 const target=scene.verse?"Qur’an "+scene.verse:scene.prophet?"Prophet "+scene.prophet:
  (scene.photo||scene.subject||"").replace(/[<>\r\n]/g," ").trim().slice(0,120);
 if(!target)return null;
 const prefix=intent==="similar"?"Compare similar examples to ":intent==="more"?
  "Continue with new details without repeating the earlier explanation about ":intent==="simplify"?
  "Explain in simple steps with one everyday example and a short practice question about ":"Explain ";
 return {kind:"ask",text:prefix+target+(scene.verse?". Label the explanation as commentary and keep it separate from scripture.":"")} as const;
}
