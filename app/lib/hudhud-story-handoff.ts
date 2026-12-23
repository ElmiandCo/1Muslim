import type {HudHudStoryScene} from "./hudhud-storyboard";

/** Describe one contiguous voice take with exact character offsets to the
 * individual displayed narrative slides. Nothing is paraphrased or invented.
 * The existing voice route accepts up to 1800 characters per request. */
export function hudHudContinuousStory(scenes:readonly HudHudStoryScene[],from=0):{
 text:string;beats:Array<{index:number;start:number;end:number}>}|null{
 // Prayer poses must advance only at an actual per-step playback boundary.
 if(scenes.some(scene=>scene.kind==="passage"&&scene.prayerStep))return null;
 const parts=scenes.slice(from).map((scene,offset)=>({scene,index:from+offset}))
  .filter(({scene})=>scene.narration.trim().length>0);
 if(parts.length<2)return null;
 const beats:Array<{index:number;start:number;end:number}>=[];
 let text="";
 parts.forEach(({scene,index})=>{
  if(text)text+=" ";
  const start=text.length;
  text+=scene.narration.trim();
  beats.push({index,start,end:text.length});
 });
 return text.length<=1780&&text.length>0?{text,beats}:null;
}
/** Progress is from the original uninterrupted spoken text; align highlights
 * to the actual passage boundaries rather than resetting voice per slide. */
export function hudHudStoryVoicePosition(
 beats:readonly {index:number;start:number;end:number}[],char:number
):{sceneIndex:number;activeChar:number}{
 const at=Math.max(0,char);
 const hit=beats.find(beat=>at<=beat.end)||beats[beats.length-1];
 return {sceneIndex:hit?.index??0,activeChar:hit?Math.min(hit.end-hit.start,Math.max(0,at-hit.start)):0};
}

/** Only non-sensitive, public creative topics use background image synthesis,
 * after separate one-time image consent. Historical, religious and personal
 * questions use credited source photos and do not invent documentary evidence. */
export function hudHudSafeIllustrationPrompt(question:string):string|null{
 const q=question.trim();
 if(!q||q.length>380||/\b(?:my|mine|our|ours|medical|diagnos|sick|suicid|therapy|trauma|password|account|address|phone|email|private|credit|contract|legal|court|law|trial|financial|investment|child|kid|baby|Allah|prophet|muhammad|qur.?an|surah|hadith|sahih|salah|masjid|mosque|companions?|revelation|islamic history|judgment day)\b/i.test(q)
 ||/@|\b\d{5,}\b/.test(q))return null;
 const topic=[
  {test:/\b(?:cat|kitten|feline)s?\b/i,name:"a domestic cat"},
  {test:/\b(?:dog|puppy|canine)s?\b/i,name:"a dog"},
  {test:/\b(?:cheetah)s?\b/i,name:"a cheetah"},
  {test:/\b(?:elephant)s?\b/i,name:"an elephant"},
  {test:/\b(?:mountain|forest|tree|river|ocean|nature|landscape|desert)s?\b/i,name:"a beautiful natural landscape"},
  {test:/\b(?:car|vehicle|automobile|sportscar|race car|sedan|suv)s?\b/i,name:"a contemporary car"},
  {test:/\b(?:computer|technology|software|coding|developer|ai|robot|robotics)\b/i,name:"modern technology"},
  {test:/\b(?:business|startup|marketing|company|consulting|entrepreneur)\b/i,name:"an abstract professional business concept"},
  {test:/\b(?:city|urban|architecture|skyscraper|building)s?\b/i,name:"a contemporary cityscape"}
 ].find(entry=>entry.test.test(q));
 if(!topic)return null;
 return "Create a polished original editorial illustration of "+topic.name+
  ". Convey an accurate, recognizable visual summary; cinematic clarity, beautiful lighting, tasteful composition. "+
  "No letters, logos, religious figures, people or faces. Artistic interpretation, not documentary photography. "+
  "Designed as the closing illustration of a 1Muslim educational slideshow.";
}
