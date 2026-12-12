import {hudHudPhotoAssetKey} from "./hudhud-smart-photo-filmstrip.ts";

export type HudHudTrackMedia={sceneIndex:number;src:string|null;title:string;source?:string;kind:"image"|"video"|"verse"|"passage"};
export type HudHudTrackEntry={id:string;sceneIndex:number;kind:"photo"|"video"|"app"|"result"|"text";title:string;src:string|null;source?:string;href?:string;description?:string;media?:HudHudTrackMedia};
type Match={id:string;kind:string;title:string;href:string;image?:string;description?:string};
type Scene={kind:string;narration:string;range?:{start:number;end:number};fullText?:string;matches?:Match[]};
const safeHttps=(value:unknown):value is string=>{
 if(typeof value!=="string"||value.length>2048)return false;
 try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password}catch{return false}
};
const appRoutes=/^\/(?:search|profile|deepwatch|quran|widget-tools|membership|messages|regions|create|community|shop)(?:\/|\?|#|$)/;
function safeMatchLink(value:string){
 if(typeof value!=="string"||value.length>2048||/[\\\u0000-\u001f]/.test(value))return null;
 if(value.startsWith("/")&&!value.startsWith("//"))return value;
 return safeHttps(value)?value:null;
}
/** A physical media track, not a count of paragraphs or numbered bullets.
 * No search, generation, new provider requests or guessed connector runs. */
export function hudHudIndependentVisualTrack(entries:readonly HudHudTrackMedia[],scenes:readonly Scene[],answer:string):HudHudTrackEntry[]{
 const result:HudHudTrackEntry[]=[],seen=new Set<string>();
 for(const media of entries){
  if(media.kind!=="image"&&media.kind!=="video")continue;
  if(!Number.isInteger(media.sceneIndex)||media.sceneIndex<0||media.sceneIndex>=scenes.length||!media.title.trim())continue;
  if(media.kind==="image"&&!safeHttps(media.src))continue;
  const id=media.kind==="image"?"photo:"+hudHudPhotoAssetKey(media.src!):"video:"+media.sceneIndex+":"+media.title;
  if(seen.has(id))continue;
  seen.add(id);result.push({id,sceneIndex:media.sceneIndex,kind:media.kind==="image"?"photo":"video",
   src:safeHttps(media.src)?media.src:null,title:media.title,source:media.source,media});
 }
 // Only actual result records already returned by the existing application.
 // A result is a link/card, not proof an external plugin executed successfully.
 scenes.forEach((scene,sceneIndex)=>{
  if(scene.kind!=="results")return;
  for(const match of (scene.matches||[]).slice(0,6)){
   const href=safeMatchLink(match.href);
   if(!href||!match.title?.trim())continue;
   const id="result:"+href;if(seen.has(id))continue;
   seen.add(id);
   result.push({id,sceneIndex,kind:appRoutes.test(href)?"app":"result",title:match.title,src:null,href,description:match.description});
  }
 });
 // At most ONE intentional written-answer card. A five-point answer does not
 // turn into five fictional visual assets when photographs are unavailable.
 if(answer.trim()&&scenes.length){
  const first=scenes.findIndex(scene=>scene.kind==="passage"||scene.kind==="answer");
  result.push({id:"text:overview",sceneIndex:Math.max(0,first),kind:"text",title:"Written overview",src:null});
 }
 return result.sort((a,b)=>Number(a.kind==="text")-Number(b.kind==="text")||a.sceneIndex-b.sceneIndex).slice(0,40);
}

export type HudHudNarrationSection={sceneIndex:number;start:number;end:number;spokenStart:number;spokenEnd:number;text:string};
/** Preserve every character of the actual answer, including unspoken gaps.
 * TTS offsets are used only when they exactly match the written passage. */
export function hudHudNarrationSections(answer:string,scenes:readonly Scene[]):HudHudNarrationSection[]{
 const source=answer.trim();if(!source)return [];
 const ranges=scenes.flatMap((scene,sceneIndex)=>{
  const range=scene.range;
  return scene.kind==="passage"&&range&&Number.isInteger(range.start)&&Number.isInteger(range.end)&&range.start>=0&&range.end>range.start&&range.end<=source.length&&source.slice(range.start,range.end)===scene.narration?
   [{sceneIndex,spokenStart:range.start,spokenEnd:range.end}]:[];
 }).sort((a,b)=>a.spokenStart-b.spokenStart);
 const ordered:typeof ranges=[];
 for(const range of ranges)if(!ordered.length||range.spokenStart>=ordered[ordered.length-1].spokenEnd)ordered.push(range);
 if(!ordered.length){
  const i=scenes.findIndex(scene=>scene.kind==="answer"&&scene.narration.trim()&&source.includes(scene.narration));
  const offset=i>=0?source.indexOf(scenes[i].narration):0;
  return [{sceneIndex:i,start:0,end:source.length,spokenStart:offset,spokenEnd:i>=0?offset+scenes[i].narration.length:offset,text:source}];
 }
 return ordered.map((range,i)=>{
  const start=i===0?0:range.spokenStart,end=ordered[i+1]?.spokenStart??source.length;
  return {...range,start,end,text:source.slice(start,end)};
 });
}
