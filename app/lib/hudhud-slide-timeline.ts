/**
 * HudHud visual timeline: a deliberately UI-independent, paged foundation.
 *
 * Each response can be extended with additional slides rather than capped at
 * eight scenes. Render only the visible page. This does NOT authorize media
 * retrieval, video playback, raw audio storage or public publication.
 */
export type HudHudTextSlide={id:string;kind:"text";text:string;narration?:string};
export type HudHudImageSlide={
 id:string;kind:"image";imageUrl:string;alt:string;sourceUrl:string;
 provenance:{kind:"retrieved";provider:string}|{kind:"ai-generated";model:string};
 narration?:string;religiousConcept?:boolean;
};
export type HudHudVideoSlide={
 id:string;kind:"video";deepwatchVideoId:string;title:string;narration?:string;
};
export type HudHudSlide=HudHudTextSlide|HudHudImageSlide|HudHudVideoSlide;
export type HudHudSlideWindow={
 slides:HudHudSlide[];offset:number;nextOffset:number|null;hasMore:boolean;
};

const safeIdentifier=(value:unknown)=>typeof value==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,95}$/.test(value);
const safeText=(value:unknown,max=6000)=>typeof value==="string"&&Boolean(value.trim())&&value.length<=max;
const https=(value:unknown)=>{
 if(typeof value!=="string"||value.length>2048)return false;
 try{const parsed=new URL(value);return parsed.protocol==="https:"&&!parsed.username&&!parsed.password&&!/^(localhost|127\.\d|0\.0\.0\.0|169\.254\.|10\.|192\.168\.)/.test(parsed.hostname)}catch{return false}
};

/** Check the shape of model/browser-boundary data. The authenticated caller
 * must separately verify media provenance against first-party providers. */
export function isHudHudSlide(candidate:unknown):candidate is HudHudSlide{
 if(!candidate||typeof candidate!=="object")return false;
 const item=candidate as Record<string,unknown>;
 if(!safeIdentifier(item.id))return false;
 if(item.narration!==undefined&&(typeof item.narration!=="string"||item.narration.length>1500))return false;
 if(item.kind==="text")return safeText(item.text);
 if(item.kind==="video"){
  // No model-provided embed URL: resolve the ID through DeepWatch with
  // content-rights and permission validation before actual playback.
  return safeIdentifier(item.deepwatchVideoId)&&safeText(item.title,160);
 }
 if(item.kind!=="image"||!https(item.imageUrl)||!https(item.sourceUrl)||!safeText(item.alt,300))return false;
 const p=item.provenance;
 if(!p||typeof p!=="object")return false;
 const provenance=p as Record<string,unknown>;
 const validProvenance=provenance.kind==="retrieved"?safeText(provenance.provider,100)
  :provenance.kind==="ai-generated"?safeText(provenance.model,100):false;
 return Boolean(validProvenance&&(item.religiousConcept===undefined||typeof item.religiousConcept==="boolean"));
}

/** Expandable pages rather than infinitely many simultaneously mounted DOM nodes. */
export function hudHudSlideWindow(slides:readonly HudHudSlide[],offset=0,pageSize=6):HudHudSlideWindow{
 if(!Number.isSafeInteger(offset)||offset<0)throw Error("Invalid slide offset");
 if(!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>12)throw Error("Invalid slide window size");
 const window=slides.slice(offset,offset+pageSize);
 const next=offset+window.length;
 return {slides:window,offset,nextOffset:next<slides.length?next:null,hasMore:next<slides.length};
}

/** Insert a verified image/video interlude without losing the written explanation. */
export function insertHudHudMediaInterlude(
 slides:readonly HudHudSlide[],afterSlideId:string,media:HudHudImageSlide|HudHudVideoSlide
):HudHudSlide[]{
 if(!isHudHudSlide(media))throw Error("Invalid media slide");
 if(slides.some(s=>s.id===media.id))throw Error("Duplicate slide ID");
 const index=slides.findIndex(s=>s.id===afterSlideId);
 if(index<0)throw Error("Unknown preceding slide");
 return [...slides.slice(0,index+1),media,...slides.slice(index+1)];
}

/** Split one explanation around an interlude. All original characters survive
 * unchanged, including Arabic and whitespace. The future UI can resume
 * narration at the continuation slide without repeating earlier text. */
export function interleaveHudHudMediaIntoText(
 slides:readonly HudHudSlide[],textSlideId:string,atChar:number,
 media:HudHudImageSlide|HudHudVideoSlide
):HudHudSlide[]{
 const index=slides.findIndex(s=>s.id===textSlideId),target=slides[index];
 if(!target||target.kind!=="text")throw Error("Text slide not found");
 if(!Number.isSafeInteger(atChar)||atChar<1||atChar>=target.text.length)throw Error("Invalid narration offset");
 if(!isHudHudSlide(media)||slides.some(s=>s.id===media.id))throw Error("Invalid media interlude");
 let offset=atChar;
 const space=target.text.lastIndexOf(" ",atChar);
 if(space>0&&space<target.text.length-1)offset=space+1;
 if(offset<target.text.length&&/^[\uDC00-\uDFFF]$/.test(target.text[offset]))offset--;
 if(offset<1||offset>=target.text.length)throw Error("Unsafe split point");
 const continuationId=target.id+"-continue";
 if(slides.some(s=>s.id===continuationId)||media.id===continuationId)throw Error("Duplicate continuation ID");
 const beginning:HudHudTextSlide={...target,text:target.text.slice(0,offset)};
 const continuation:HudHudTextSlide={...target,id:continuationId,text:target.text.slice(offset)};
 // A separate narration need not align with the visible text. Don't repeat
 // the original narration across both halves of a split.
 if(target.narration!==undefined){
  if(target.narration===target.text){
   beginning.narration=beginning.text;continuation.narration=continuation.text;
  }else{
   delete beginning.narration;delete continuation.narration;
  }
 }
 return [...slides.slice(0,index),beginning,media,continuation,...slides.slice(index+1)];
}


/** Choose exact, already-written sentences for an extended narrated response.
 * The existing UI displays the ENTIRE answer while voice-highlight glides
 * between these original text ranges. No generated/uncited text is added. */
export function selectHudHudNarrationBeats<T extends {start:number;end:number;text:string}>(
 sentences:readonly T[],sourceLength:number
):T[]{
 if(!Number.isSafeInteger(sourceLength)||sourceLength<0)throw Error("Invalid source length");
 if(!sentences.length)return [];
 if(sourceLength<190||sentences.length<=3)return [...sentences].slice(0,3);
 // Small answers are coherent enough to tell completely. Long explanations
 // retain a concise overview while giving connective examples real airtime.
 const target=Math.min(22,sentences.length,
  sentences.length<=6?sentences.length:
   Math.max(5,Math.ceil(sentences.length*.58),Math.ceil(sourceLength/280)));
 const selected=new Set<number>([0,sentences.length-1]);
 // Preserve causal and contrasting transitions; these are what would be lost
 // if the narrator only jumped from the opening to the conclusion.
 const scored=sentences.map((part,index)=>{
  const text=part.text.trim();
  const bridge=/\\b(?:because|however|but|therefore|for example|for instance|in other words|that means|this means|the reason|instead|although|meanwhile|as a result|specifically|to understand|so that|in between|finally)\\b/i.test(text);
  const words=text.match(/\\S+/g)?.length||0;
  const segment=Math.abs(index/(sentences.length-1)-.5);
  return {index,score:(bridge?20:0)+(words>=6&&words<=42?5:0)-segment*3};
 }).filter(item=>item.index>0&&item.index<sentences.length-1)
  .sort((a,b)=>b.score-a.score||a.index-b.index);
 // Leave at least one midsection passage even if no transition keyword occurs.
 for(const item of scored){
  if(selected.size>=target)break;
  selected.add(item.index);
 }
 return [...selected].sort((a,b)=>a-b).map(index=>sentences[index]);
}
