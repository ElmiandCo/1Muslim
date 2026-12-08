/** Additional evidence for topics where a shared word is misleading.
 * Return null for other requests, preserving their existing subject checks.
 * Route only public catalogue terms to the existing moderated search. */
export function historicalTopic(question:string){
 if(/\b(?:fourth|4th|third|3rd|digital|modern|new|next) industrial revolution\b|\bindustry 4\.0\b/i.test(question))return false;
 return /\bindustrial[ -]+revolution\b|الثورة الصناعية/iu.test(question);
}

export function historicalImageEvidence(title:string,question:string):boolean|null{
 if(!historicalTopic(question))return null;
 const caption=String(title||"").replace(/[-_]/g," ");
 if(/\b(?:modern|today|future|smart factory|robotics?|automation software|stock market|digital|3rd|third|4th|fourth|industry 4\.0|AI generated)\b/i.test(caption))return false;
 return /\bindustrial revolution\b|الثورة الصناعية|\b(?:spinning jenny|water frame|power loom|Watt(?:’s|'s)? steam engine|Cromford Mill|Stephenson(?:’s|'s)? Rocket)\b/i.test(caption)||
  (/\b(?:17\d\d|18\d\d|18th|19th|eighteenth|nineteenth|Victorian)\b/i.test(caption)&&
   /\b(?:textile|factory|factories|mills?|steam engines?|coal mine|locomotive|ironworks|spinning|weaving|industrialisation|industrialization)\b/i.test(caption));
}

// Scene keys are local only. A decoded frame is never an implicit fallback
// for a different subject, even when two answers share a picture URL.
export function homeFrameKey(request:string,question:string,scene:number,cue:string){
 return JSON.stringify([request,question.trim().toLowerCase(),scene,cue]);
}
