/**
 * HudHud dictation is a conversation, not a keyboard paste.
 * Interpret the user's latest search intent without storing the transcript.
 * Only a stable, meaningful query may enter the search field.
 */
export type HudHudQueryAction="submit"|"review"|"hold"|"clear"|"none";
export type HudHudQueryDecision={action:HudHudQueryAction;query:string;reason?:string};
export const HUDHUD_QUERY_SILENCE_MS=1000;
const tidy=(s:string)=>s.replace(/\s+/gu," ").trim().slice(0,1100);
const cleanQuery=(s:string)=>tidy(s)
 .replace(/^(?:(?:please|could you|can you|hud\s?hud|hey hud\s?hud)[,\s]+)+/i,"")
 .replace(/^(?:for|about|the answer to|on)\s+/i,"")
 .replace(/[\s,.;]+$/u,"").slice(0,180).trim();
const question=/\b(?:how|why|what|when|where|who|which|whose|is|are|was|were|do|does|did|can|could|should|would|will|tell me about|explain|describe|compare|show me|find me)\b/gi;
const task=/\b(?:search(?: for)?|look up|find out|ask hud\s?hud(?: about)?|research|google)\s+/gi;
const trailingHold=/\b(?:wait|hold on|not yet|actually|i mean|but|before you search|let me think|one sec|one second|never mind)\s*[.,!?]*$/i;
const stopOnly=/^(?:(?:hey\s+)?hud\s?hud[, ]+)?(?:stop|pause|wait|hold on|don't search|do not search|not yet|one second|one sec|wait wait)(?:[.,!?\s]+)?$/i;
const clearOnly=/^(?:(?:hey\s+)?hud\s?hud[, ]+)?(?:clear|erase|wipe|delete|remove)(?: the| my| that)?(?: search| query| words| text| bar| field| keyboard)*(?:[.!?\s]+)?$/i;
export const hudHudVoiceYes=(s:string)=>/^(?:yes|yeah|yep|right|correct|that's right|that's it|go ahead|search it|send it|confirm it|do it)[.!?\s]*$/i.test(tidy(s));
export const hudHudVoiceNo=(s:string)=>/^(?:no|nope|nah|cancel|don't|not that|wrong)[.!?\s]*$/i.test(tidy(s));

/** Correct a specific noun/phrase without throwing away the question. */
export function hudHudReplaceSpokenTerm(previous:string,spoken:string):string|null{
 const text=tidy(spoken);
 const match=/(?:\bnot\s+|\breplace\s+(?:(?:the|that)\s+(?:word|term)\s+)?|\bchange\s+(?:(?:the|that)\s+(?:word|term)\s+)?)([\p{L}\p{N}][\p{L}\p{N} '-]{0,42}?)[\s.,]+(?:i mean|with|to|for|instead(?: of)?|make it)\s+([\p{L}\p{N}][\p{L}\p{N} '-]{0,42}?)(?:\s*(?:[.,!?]|$|\b(?:and|then|please)\b))/iu.exec(text);
 if(!match||!previous.trim())return null;
 const from=match[1].trim(),to=match[2].trim();
 if(!from||!to)return null;
 const escape=(v:string)=>v.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
 const pattern=new RegExp("(?<![\\p{L}\\p{N}])"+escape(from)+"(?![\\p{L}\\p{N}])","iu");
 if(!pattern.test(previous))return null;
 return cleanQuery(previous.replace(pattern,to));
}

/** Local, cost-free fast path. It deliberately refuses ambiguous chat. */
export function hudHudLocalVoiceQuery(raw:string,previousQuery=""):HudHudQueryDecision{
 const text=tidy(raw);
 if(!text)return {action:"none",query:""};
 if(stopOnly.test(text)||trailingHold.test(text))return {action:"hold",query:""};
 if(clearOnly.test(text))return {action:"clear",query:""};
 const replaced=hudHudReplaceSpokenTerm(previousQuery,text);
 if(replaced)return {action:"submit",query:replaced};
 if(hudHudVoiceYes(text)||hudHudVoiceNo(text))return {action:"none",query:""};
 // Prefer the last explicit command, so "actually search X" overrides "search Y".
 const tasks=[...text.matchAll(task)];
 const lastTask=tasks[tasks.length-1];
 let candidate="";
 if(lastTask){
  const afterCommand=text.slice((lastTask.index??0)+lastTask[0].length);
  const revision=[...afterCommand.matchAll(/\b(?:actually|i mean|rather|instead|no wait|wait no)\b/gi)].at(-1);
  candidate=revision?afterCommand.slice((revision.index??0)+revision[0].length):afterCommand;
 }else{
  // Spoken corrections supersede an earlier question.
  const pivot=[...text.matchAll(/\b(?:actually|i mean|instead|no wait|wait no|rather|first i want to know)\b/gi)].at(-1);
  const segment=pivot?text.slice((pivot.index??0)+pivot[0].length):text;
  const questions=[...segment.matchAll(question)];
  // Ignore incidental "how" inside conversational statements such as
  // "I like how that's working" when there is no actual question/request.
  const selected=questions.filter(m=>{
   const at=m.index??0;
   const before=segment.slice(Math.max(0,at-24),at).toLowerCase();
   const prefix=segment.slice(0,at).trim().toLowerCase();
   const explicitlyAsked=at===0||/^(?:hey[,.! ]*|hud\s?hud[,.! ]*|okay[,.! ]*|please[,.! ]*|so[,.! ]*)$/.test(prefix)||
    /(?:[.!?]\s*|\b(?:actually|first|now|but|tell me|i want to know|my question is|please|could you|can you)\s*)$/.test(prefix);
   return explicitlyAsked&&!/\b(?:i like|interesting|look at|that's|realized|know|i love|i see|wondering)\s*$/.test(before);
  }).at(-1);
  if(selected)candidate=segment.slice(selected.index??0);
 }
 candidate=cleanQuery(candidate
  .replace(/^(?:first|actually|maybe|wait|um|uh)[,\s]+/i,"")
  .replace(/\s+(?:you know|i guess|um|uh)\s*$/i,""));
 if(!candidate||candidate.length<5||!/\p{L}/u.test(candidate))return {action:"none",query:""};
 // Do not auto-search a dangling edit or a sentence that has no subject yet.
 if(trailingHold.test(candidate)||/^(?:what|how|who|where|why|is|are|do|does|tell me about)\s*$/i.test(candidate))
  return {action:"hold",query:""};
 if(/^(?:how old is (?:that|it)|what (?:is|about) (?:that|it)|who is (?:that|it))\??$/i.test(candidate)&&!previousQuery)
  return {action:"review",query:candidate,reason:"Which subject did you mean?"};
 // Long, multi-intent speech should be reviewed by the bounded AI classifier.
 if(text.length>160&&(/\b(?:actually|i mean|wait|but|instead|first)\b/i.test(text)))
  return {action:"review",query:candidate,reason:"check-intent"};
 return {action:"submit",query:candidate};
}

/** Run a short, quota-capped AI disambiguation only for complex spoken intent.
 * The caller must cancel stale requests when newer words arrive.
 */
export async function hudHudResolveVoiceQuery(raw:string,previousQuery="",signal?:AbortSignal):Promise<HudHudQueryDecision>{
 const fallback=hudHudLocalVoiceQuery(raw,previousQuery);
 if(fallback.action==="hold"||fallback.action==="clear")return fallback;
 const mustCheck=(fallback.action==="review"&&fallback.reason==="check-intent")||
  (fallback.action==="none"&&raw.trim().length>=60)||
  (raw.length>220&&/\b(?:actually|instead|i mean|wait|correction)\b/i.test(raw));
 if(!mustCheck)return fallback;
 try{
  const response=await fetch("/api/hudhud/query-intent",{method:"POST",
   headers:{"Content-Type":"application/json"},signal,cache:"no-store",
   body:JSON.stringify({transcript:tidy(raw),previousQuery:cleanQuery(previousQuery)})});
  if(!response.ok)return fallback.action==="review"?{action:"review",query:fallback.query}:fallback;
  const data=await response.json() as {action?:string;query?:string};
  if(!["submit","review","hold","clear","none"].includes(data.action||""))return fallback;
  const action=data.action as HudHudQueryAction;
  const query=cleanQuery(typeof data.query==="string"?data.query:"");
  if((action==="submit"||action==="review")&&!query)return {action:"none",query:""};
  return {action,query};
 }catch{return fallback.action==="review"?{action:"review",query:fallback.query}:fallback;}
}
