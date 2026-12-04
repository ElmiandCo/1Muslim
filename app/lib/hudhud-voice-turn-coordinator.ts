/**
 * Pure, ephemeral foreground voice-turn coordination for the existing
 * HudHud microphone/search owner. This file NEVER starts a microphone,
 * fetches media, creates audio, persists transcripts, or spends an AI turn.
 *
 * Delivery must connect one instance per consented guest/member session.
 * The existing Search Home owns the actual submission, playback and images.
 */
import {
 hudHudQuietInterrupt,hudHudVoiceSearchQuery,hudHudVoiceSlideStep,
 hudHudVoiceCommitPending
} from "./hudhud-voice-turn.ts";

export type HudHudRecognizedTurn={id:string;text:string;final:boolean};
export type HudHudVoiceTurnEffect=
 | {kind:"ignore";generation:number}
 | {kind:"interrupt";generation:number}
 | {kind:"slide";generation:number;step:-1|1}
 | {kind:"preview";generation:number;query:string;mediaSubject:string|null}
 | {kind:"ready";generation:number;query:string}
 | {kind:"submit";generation:number;query:string;cancelPrevious:true};

/** A local-only media discovery hint. Existing source/rights/safety checks
 * MUST still authorize any image before display or external retrieval.
 * Never put private or raw interim speech on a remote image provider.
 */
export function hudHudProvisionalVisualSubject(query:string):string|null{
 if(!/\b(?:show|see|find|display|photos?|pictures?|images?|gallery|visuals?)\b/i.test(query))return null;
 const match=query.match(/\b(?:photos?|pictures?|images?|gallery|visuals?)\s+of\s+(.+)$/i)
  ||query.match(/^show\s+me\s+(.+)$/i);
 const raw=match?.[1]?.trim().replace(/[.!?]+$/,"")||"";
 if(!raw||raw.length>75||raw.split(/\s+/).length>9||
  /(?:https?:\/\/|www\.|@|\b\d{5,}\b)/i.test(raw)||
  /\b(?:my|our|mine|private|confidential|password|secret|token|ssn|account|address|phone|email|medical|patient|customer|client|child|daughter|son|spouse|wife|husband)\b/i.test(raw))
  return null;
 return raw;
}

/** Each recognition utterance gets a stable id from the caller.
 * One accepted new-topic generation invalidates the previous visual/TTS
 * epoch. Browsers can resend cumulative interim/final results: never
 * submit twice for the same utterance id. There is no background capture.
 */
export function createHudHudVoiceTurnCoordinator({autoSubmit=true}:{autoSubmit?:boolean}={}){
 let generation=0,draft="",draftUtterance="",draftHint="";
 const committedIds=new Set<string>(),retiredIds=new Set<string>();
 const handledControls=new Set<string>();
 const committedOrder:string[]=[],retiredOrder:string[]=[];
 const retire=(id:string)=>{
  if(!id||retiredIds.has(id))return;
  retiredIds.add(id);retiredOrder.push(id);
  if(retiredOrder.length>24)retiredIds.delete(retiredOrder.shift()!);
 };
 const ignore=():HudHudVoiceTurnEffect=>({kind:"ignore",generation});
 const commit=(id:string,query:string):HudHudVoiceTurnEffect=>{
  if(committedIds.has(id)||!query)return ignore();
  committedIds.add(id);committedOrder.push(id);
  if(committedOrder.length>24)committedIds.delete(committedOrder.shift()!);
  generation++;
  if(draftUtterance&&draftUtterance!==id)retire(draftUtterance);
  draft="";draftUtterance="";draftHint="";
  return {kind:"submit",generation,query,cancelPrevious:true};
 };
 const receive=(event:HudHudRecognizedTurn):HudHudVoiceTurnEffect=>{
  const id=event.id?.trim().slice(0,80)||"";
  const raw=event.text?.trim().slice(0,1200)||"";
  if(!id||!raw||committedIds.has(id)||retiredIds.has(id))return ignore();
  if(hudHudQuietInterrupt(raw)){
   if(handledControls.has(id))return ignore();
   handledControls.add(id);retire(draftUtterance);
   generation++;draft="";draftUtterance="";draftHint="";
   return {kind:"interrupt",generation};
  }
  const step=hudHudVoiceSlideStep(raw);
  if(step!==null){
   if(handledControls.has(id))return ignore();
   handledControls.add(id);generation++;return {kind:"slide",generation,step}
  }
  // A separate spoken "submit this" commits only an UNCOMMITTED draft.
  const pending=hudHudVoiceCommitPending(raw,draft);
  if(pending)return commit(id,pending);
  const candidate=hudHudVoiceSearchQuery(raw);
  if(!candidate)return ignore();
  const mediaSubject=hudHudProvisionalVisualSubject(candidate);
  if(draftUtterance!==id||candidate!==draft||(mediaSubject||"")!==draftHint){
   if(draftUtterance&&draftUtterance!==id)retire(draftUtterance);
   generation++;draftUtterance=id;draft=candidate;draftHint=mediaSubject||"";
  }
  if(!event.final)return {kind:"preview",generation,query:candidate,mediaSubject};
  if(!autoSubmit)return {kind:"ready",generation,query:candidate};
  return commit(id,candidate);
 };
 const submitAfterSilence=(utteranceId:string):HudHudVoiceTurnEffect=>{
  if(!draft||draftUtterance!==utteranceId||committedIds.has(utteranceId))return ignore();
  return commit(utteranceId,draft);
 };
 const reset=()=>{retire(draftUtterance);generation++;draft="";draftUtterance="";draftHint="";
  handledControls.clear();};
 return {receive,submitAfterSilence,reset,currentGeneration:()=>generation,
  isCurrentGeneration:(value:number)=>value===generation};
}
