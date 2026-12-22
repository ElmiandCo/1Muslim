/** Ephemeral on-device editing; recognizing speech is not permission to search. */
export type WritingDraft={text:string;undo:string[]};
const LIMIT=1800;
export const emptyWritingDraft:WritingDraft={text:"",undo:[]};
export function editWritingDraft(state:WritingDraft,text:string):WritingDraft{
 const next=text.slice(0,LIMIT);
 if(next===state.text)return state;
 return {text:next,undo:[...state.undo,state.text].slice(-50)};
}
export function undoWritingDraft(state:WritingDraft):WritingDraft{
 if(!state.undo.length)return state;
 return {text:state.undo[state.undo.length-1],undo:state.undo.slice(0,-1)};
}
export function tidyWritingDraft(text:string){
 const result=text.replace(/\b(?:um+|uh+|erm+)\b[ ,]*/gi,"").replace(/[ \t]+/g," ").replace(/ +([,.!?;:])/g,"$1").trim();
 return result?result.charAt(0).toLocaleUpperCase()+result.slice(1):"";
}
export function applyWritingSpeech(state:WritingDraft,words:string):WritingDraft{
 const raw=words.trim();
 if(!raw)return state;
 const command=raw.replace(/^(?:hud\s*hud[, ]+|(?:no[, ]+)?(?:wait[, ]+)+)/i,"").replace(/[.!?]+$/,"").trim();
 if(/^(?:undo(?: that)?|bring (?:it|everything|that) back|restore (?:it|everything|that)|not everything[, ]+bring it back)$/i.test(command))return undoWritingDraft(state);
 if(/^(?:(?:actually|please|let me)[, ]+)*(?:clear|erase|delete|wipe)(?: all| everything| it all| the whole draft| the draft| all text)$/i.test(command)||/^(?:actually[, ]+)?let me go back$/i.test(command))return editWritingDraft(state,"");
 if(/^(?:please )?(?:clean (?:it|that) up|tidy (?:it|that) up|polish (?:the draft|it))$/i.test(command))return editWritingDraft(state,tidyWritingDraft(state.text));
 const remove=command.match(/^(?:no[, ]+)?(?:please )?(?:just )?(?:erase|delete|remove) (?:just )?(?:that one word|the word|word) ["“']?([^"”']+?)["”']?$/i);
 if(remove){
  const word=remove[1].trim();
  const escaped=word.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const re=new RegExp("(^|\\s)"+escaped+"(?=\\s|[.,!?;:]|$)","giu");
  const matches=Array.from(state.text.matchAll(re));const hit=matches[matches.length-1];
  if(!hit||hit.index===undefined)return state;
  return editWritingDraft(state,(state.text.slice(0,hit.index)+hit[1]+state.text.slice(hit.index+hit[0].length)).replace(/ {2,}/g," ").trim());
 }
 if(/^(?:delete|erase|remove) (?:the )?last word$/i.test(command))return editWritingDraft(state,state.text.replace(/\s*\S+\s*$/,""));
 return editWritingDraft(state,[state.text.trimEnd(),raw].filter(Boolean).join(" "));
}
export const WRITING_SPEECH_EVENT="1muslim:hudhud:writing-speech";
// No transcript or editor content is retained here. An explicit Stop/close
// advances the boundary even on engines that omit native speechstart/interims.
let writingStopGeneration=0;
export function endWritingDictation(owner:symbol|null){if(owner)writingStopGeneration++;}
export type WritingSpeechDetail={text:string;final:boolean;lease?:symbol;claimed?:symbol};
/** A speech turn belongs to the editor session which first claimed it. */
export function claimWritingSpeech(event:Event,owner:symbol|null):WritingSpeechDetail|null{
 const detail=(event as CustomEvent<WritingSpeechDetail>).detail;
 if(!owner||!detail||detail.claimed||typeof detail.text!=="string"||typeof detail.final!=="boolean"||(detail.lease&&detail.lease!==owner))return null;
 detail.claimed=owner;event.preventDefault();return detail;
}
/** One router per existing recognizer. Closing an editor cannot turn its
 * in-flight dictation into an ordinary search; a new editor cannot inherit it.
 * If the recognizer ends without a final, its router is discarded. */
export function createWritingSpeechRouter(dispatch:(detail:WritingSpeechDetail)=>void=detail=>{
 if(typeof window!=="undefined")window.dispatchEvent(new CustomEvent(WRITING_SPEECH_EVENT,{cancelable:true,detail}));
}){
 let lease:symbol|undefined;
 let observedStop=writingStopGeneration;
 // A closed/ordinary inline editor is not permission to append or submit
 // speech. Reserve a discard-only lease when it owns the active canvas.
 const discardLease=Symbol();
 const route=(text:string,final:boolean,blockOrdinary=false)=>{
  // A late first result can otherwise fall through as a search after Stop.
  // If the native event boundary is ambiguous, discard the next complete
  // result rather than guessing it belongs to normal speech or a new editor.
  if(observedStop!==writingStopGeneration){observedStop=writingStopGeneration;lease??=discardLease;}
  const detail:WritingSpeechDetail={text,final,lease};
  dispatch(detail);
  const handled=Boolean(lease||detail.claimed||blockOrdinary);
  lease=final?undefined:lease??detail.claimed??(blockOrdinary?discardLease:undefined);
  return handled;
 };
 // Reserve at actual native speech start, before a delayed first result.
 // This sends no text. Retain the original owner through the final result.
 return Object.assign(route,{begin:(blockOrdinary=false)=>route("",false,blockOrdinary),hasLease:()=>lease!==undefined||observedStop!==writingStopGeneration});
}

/** Return only a newly committed single glyph; replacements, deletions and bulk input stay static. */
export function findTypedDraftInsertion(previous:string,next:string):{start:number;glyph:string}|null{
 const before=Array.from(previous),after=Array.from(next);
 if(after.length!==before.length+1)return null;
 let index=0;
 while(index<before.length&&before[index]===after[index])index++;
 if(before.slice(index).join("")!==after.slice(index+1).join(""))return null;
 const glyph=after[index];
 if(!glyph||/^[\p{Mark}\u200d\ufe0f]$/u.test(glyph))return null;
 return {start:after.slice(0,index).join("").length,glyph};
}
