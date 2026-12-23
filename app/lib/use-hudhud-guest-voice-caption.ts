"use client";
import {acousticTurn,continuousVoiceEnabled,voiceTimings,shortLocalVoiceTurn,HUDHUD_LOCAL_VOICE_FALLBACK_MS} from "./hudhud-acoustic-turn";
import {interfaceAction} from "./hudhud-interface";
import {correctWakeWord,wakeConfidence} from "../lib/hudhud-living-query";
import {hudHudLatestVoiceIntent as finalIntent} from "../lib/hudhud-smart-speech.mjs";
import {hudHudLiveColorCue} from "../lib/hudhud-live-color-intent";

import {echoSegments} from "./hudhud-playback-echo";
import {cinemaCommand} from "./hudhud-cinema";
import {hudHudOrbMovementIntent} from "./hudhud-orb-movement";
import {nasaCommand} from "./hudhud-nasa";
import {fusionIntent} from "./hudhud-fusion";
import {useCallback,useEffect,useRef,useState} from "react";
import {hudHudSoundsLikeOwnVoice} from "./use-hudhud-barge-in";
import {hudHudLanguageCommand,hudHudLanguageAck,hudHudRecognitionLang,setHudHudLanguage,HUDHUD_LANGUAGE_EVENT} from "./hudhud-language-preference";
import {normalizeSpokenHudHudQuestion} from "./hudhud-speech";
import {hudHudResolveSpokenFollowup} from "./hudhud-live-followup";
import {hudHudSpeechDecision} from "./hudhud-speech-decision";
import {hudHudQuranCloseIntent} from "./hudhud-quran-request";
import {hudHudVoiceCommitPending} from "./hudhud-voice-turn";
import {hudHudAdaptiveSubmitPauseMs} from "./hudhud-natural-voice-guidance";

import {hudHudVoiceLiveDraft,hudHudVoiceMergeRestart,hudHudVoiceSettledPlan} from "./hudhud-voice-live-draft.mjs";
import {hudHudVoiceSearchReview,hudHudSearchReviewPrompt} from "./hudhud-voice-search-review.mjs";
import {hudHudGuestCleanCaption} from "./hudhud-guest-voice-caption";
import {hudHudChoiceReply} from "./hudhud-offered-followup.mjs";
import {hudHudVisualConfirmationProposal,hudHudVisualConfirmationFollowup,type HudHudPendingVisual} from "./hudhud-visual-confirmation";

import {createWritingSpeechRouter} from "./hudhud-writing-draft";

type SpeechResult={isFinal:boolean;0:{transcript:string;confidence?:number}};
type SpeechEvent={results:ArrayLike<SpeechResult>};
type Recognizer={
 lang:string;continuous:boolean;interimResults:boolean;
 onresult:((event:SpeechEvent)=>void)|null;
 onstart:(()=>void)|null;
 onspeechstart?:(()=>void)|null;
 onspeechend?:(()=>void)|null;
 onerror:((event:{error:string})=>void)|null;
 onend:(()=>void)|null;
 start:()=>void;abort:()=>void;
};
type VoiceWindow=Window&{SpeechRecognition?:new()=>Recognizer;webkitSpeechRecognition?:new()=>Recognizer};
type Caption={text:string;secondWait:boolean;visible:boolean};
type Options={fastLocalAllowed?:boolean;isConversation?:(words:string)=>boolean;onCinema?:(words:string)=>boolean;onQuestion:(text:string,kind?:"search"|"chat",topic?:string)=>void;onPreview?:(topic:string)=>void;onInterim?:(text:string)=>void;onVisualPrompt?:(message:string)=>void;onStop:()=>void;onEnd?:()=>void;onSlide?:(step:-1|1)=>void;onLanguageCommand?:(reply:string)=>void;spokenText:string;priorQuestion?:string;followupExpected?:boolean;quranActive?:boolean};

/**
 * Explicitly activated, guest-safe speech transcription.
 * Raw audio never leaves this component or enters application storage; the
 * browser/OS recognition service may process microphone input itself.
 * Only final text deliberately recognized as a question is sent to HudHud.
 */
export function useHudHudGuestVoiceCaption({fastLocalAllowed=false,isConversation,onQuestion,onCinema,onPreview,onInterim,onVisualPrompt,onStop,onEnd,onSlide,onLanguageCommand,spokenText,priorQuestion="",followupExpected=false,quranActive=false}:Options){
 const context=useRef(priorQuestion);context.current=priorQuestion;
 const fastLocal=useRef(fastLocalAllowed);fastLocal.current=fastLocalAllowed;
 const timing=useRef(voiceTimings()).current;
 const quranOpen=useRef(quranActive);quranOpen.current=quranActive;
 const followup=useRef(followupExpected);followup.current=followupExpected;
 const callbacks=useRef({isConversation,onQuestion,onCinema,onPreview,onInterim,onVisualPrompt,onStop,onEnd,onSlide,onLanguageCommand});
 callbacks.current={isConversation,onQuestion,onCinema,onPreview,onInterim,onVisualPrompt,onStop,onEnd,onSlide,onLanguageCommand};
 const spoken=useRef(spokenText);
 spoken.current=spokenText;
 const [active,setActive]=useState(false);
 const [available,setAvailable]=useState(false);
 const [permissionResolved,setPermissionResolved]=useState(false);
 const [status,setStatus]=useState("");
 const [caption,setCaption]=useState<Caption>({text:"",secondWait:false,visible:false});
 const recognizer=useRef<Recognizer|null>(null);
 const wanted=useRef(false);
 // Armed is the user's foreground listening intention, not proof of live
 // browser capture. It remains true across native start/reconnect gaps so
 // the drawer can always offer an explicit off action.
 const [armed,setArmed]=useState(false);
 const setWanted=useCallback((value:boolean)=>{wanted.current=value;setArmed(value)},[]);
 const submitted=useRef("");
 const pendingVisual=useRef<HudHudPendingVisual|null>(null);
 // Guest confirmation habits stay ephemeral in this visit. Never save the
 // transcript, audio, or a guest identity to browser storage.
 const pendingSearch=useRef("");
 const searchHabit=useRef({confirmations:0,declines:0});
 const rawTranscript=useRef("");
 const unfinishedVoice=useRef("");
 const lastQuiet=useRef<{text:string;at:number}>({text:"",at:0});
 const hide=useRef<ReturnType<typeof setTimeout>|null>(null);
 const submit=useRef<ReturnType<typeof setTimeout>|null>(null);
 const retry=useRef<ReturnType<typeof setTimeout>|null>(null);
 const failures=useRef(0);
 const clearSubmit=()=>{if(submit.current)clearTimeout(submit.current);submit.current=null};
 const showCaption=(text:string,secondWait=false)=>{
  if(hide.current)clearTimeout(hide.current);
  setCaption({text:hudHudGuestCleanCaption(text),secondWait,visible:true});
  // 3.9 seconds visible + 1.1s CSS disappearance = within 5 seconds.
  hide.current=setTimeout(()=>setCaption(old=>({...old,visible:false})),3900);
 };
 const stopListening=useCallback(()=>{
  setWanted(false);
  setCaption(old=>old.visible?{...old,visible:false}:old);
  pendingVisual.current=null;pendingSearch.current="";callbacks.current.onVisualPrompt?.("");
  if(retry.current)clearTimeout(retry.current);
  retry.current=null;
  clearSubmit();unfinishedVoice.current="";
  const old=recognizer.current;
  recognizer.current=null;
  window.dispatchEvent(new Event("1muslim:hudhud:user-sound-end"));
  if(old){old.onstart=null;old.onend=null;old.onerror=null;old.onresult=null;old.onspeechstart=null;old.onspeechend=null;try{old.abort()}catch{}}
  setActive(false);
 },[setWanted]);
 const startRecognition=useCallback(function start(){
  if(!wanted.current||recognizer.current||document.hidden)return;
  const host=window as VoiceWindow;
  const Voice=host.SpeechRecognition||host.webkitSpeechRecognition;
  if(!Voice){setWanted(false);setAvailable(false);setPermissionResolved(true);setStatus("Microphone transcription unavailable on this browser.");return}
  try{
   const rec=new Voice();
   recognizer.current=rec;
   rec.lang=hudHudRecognitionLang();rec.continuous=true;rec.interimResults=true;
   // The browser fires start after its microphone permission decision.
   rec.onstart=()=>{
    if(recognizer.current!==rec||!wanted.current)return;
    setPermissionResolved(true);setActive(true);setStatus("");
   };
   const endpoint=acousticTurn(timing);
   const routeWritingSpeech=createWritingSpeechRouter();
   rec.onspeechstart=()=>{
    if(recognizer.current!==rec||!wanted.current)return;
    endpoint.start();clearSubmit();
    if(routeWritingSpeech.begin()){
     pending=null;unfinishedVoice.current=carried=rawCarry="";rawTranscript.current="";
     pendingSearch.current="";pendingVisual.current=null;
     setCaption(old=>({...old,visible:false}));
    }
    if(recognizer.current===rec&&wanted.current)
     window.dispatchEvent(new Event("1muslim:hudhud:user-sound-start"));
   };
   rec.onspeechend=()=>{
    if(recognizer.current===rec)endpoint.end();
    if(recognizer.current===rec)
     window.dispatchEvent(new Event("1muslim:hudhud:user-sound-end"));
   };
   let consumed="";
   let carried=unfinishedVoice.current;
   let rawCarry=carried?rawTranscript.current:"";
   let dispatchedAt=0;
   let pending:{snapshot:string;query:string;topic:string;kind:"search"|"chat"}|null=null;
   const flush=()=>{
    const item=pending;pending=null;
    if(!item||!wanted.current||document.hidden||consumed===item.snapshot)return;
    if(Date.now()-dispatchedAt<500)return;
    consumed=item.snapshot;submitted.current=item.query;dispatchedAt=Date.now();
    unfinishedVoice.current=carried=rawCarry="";
    setCaption(old=>({...old,visible:false}));
    if(!continuousVoiceEnabled())stopListening();callbacks.current.onQuestion(item.query,item.kind,item.topic);
   };
   const isEcho=echoSegments();
   rec.onresult=event=>{
    if(!wanted.current||recognizer.current!==rec||document.hidden)return;
    const segments:{text:string;confidence?:number}[]=[];
    const parts:string[]=[],finals:string[]=[];
    for(let i=0;i<event.results.length;i++){
     const part=event.results[i]?.[0]?.transcript?.trim();
     if(!part||isEcho(i,part,event.results[i].isFinal))continue;
     segments.push({text:event.results[i][0].transcript,confidence:event.results[i][0].confidence});
     parts.push(part);
     if(event.results[i].isFinal)finals.push(part);
    }
    const raw=parts.join(" ").trim();
    if(!raw)return;
    // Web Speech sends a CUMULATIVE result list. Keep the same recognizer
    // alive across questions while ignoring already submitted segments.
    if(consumed&&raw===consumed)return;
    const heard=raw.startsWith(consumed)?raw.slice(consumed.length).trim():raw;
    if(!heard||hudHudSoundsLikeOwnVoice(heard,spoken.current))return;
    endpoint.update();failures.current=0;
    const draftFinal=finals.join(" ").trim()===raw;
    if(routeWritingSpeech(heard,draftFinal)){
     clearSubmit();pending=null;unfinishedVoice.current=carried=rawCarry="";rawTranscript.current="";
     pendingSearch.current="";pendingVisual.current=null;
     if(draftFinal)consumed=raw;
     setCaption(old=>({...old,visible:false}));return;
    }
    if(consumed||!unfinishedVoice.current){carried="";rawCarry=""}
    rawTranscript.current=hudHudVoiceMergeRestart(rawCarry,heard);
    const fresh=finalIntent(correctWakeWord(heard,wakeConfidence(segments,heard)));
    const full=normalizeSpokenHudHudQuestion(finalIntent(hudHudVoiceMergeRestart(carried,fresh)));
    if(finals.join(" ").trim()===raw&&(nasaCommand(full)||interfaceAction(full))&&callbacks.current.onCinema?.(full)){
     clearSubmit();consumed=raw;unfinishedVoice.current="";pending=null;setCaption(old=>({...old,visible:false}));return;
    }
    if(finals.join(" ").trim()===raw&&cinemaCommand(full)&&callbacks.current.onCinema?.(full)){
     consumed=raw;pending=null;stopListening();return;
    }
    if(hudHudLiveColorCue(full)){
     clearSubmit();pending=null;
     if(finals.join(" ").trim()===raw){
      consumed=raw;unfinishedVoice.current="";
      setCaption(old=>({...old,visible:false}));
      stopListening();callbacks.current.onQuestion(full,"search");
     }
     return;
    }
    unfinishedVoice.current=full;
    showCaption(full);
    // The same consented Web Speech result that paints user words yields
    // the narrator's audio/text floor; this is never a new mic or request.
    callbacks.current.onInterim?.(full);
    // The corrected words appear in the original search field immediately,
    // never as a second recorder or an early AI network request.
    if(pendingSearch.current&&/^\\s*(?:no|nope|nah|not that)\\b/i.test(full))callbacks.current.onPreview?.("");
    else if(pendingSearch.current&&/^(?:yes|yeah|yep|correct|okay|ok|sure|go ahead|submit|click)/i.test(full))
     callbacks.current.onPreview?.(pendingSearch.current);
    else callbacks.current.onPreview?.(hudHudVoiceLiveDraft(full));
    clearSubmit();
    const switchTo=hudHudLanguageCommand(fresh);
    if(switchTo&&finals.join(" ").trim()===raw){
     consumed=raw;unfinishedVoice.current="";pending=null;
     setCaption(old=>({...old,visible:false}));
     setHudHudLanguage(switchTo);
     callbacks.current.onLanguageCommand?.(hudHudLanguageAck(switchTo));
     // Recreate this consented Web Speech session with its new recognition locale.
     try{rec.abort()}catch{}
     return;
    }
    const now=Date.now();
    if(finals.join(" ").trim()===raw&&fusionIntent(full)){
     consumed=raw;unfinishedVoice.current="";pending=null;
     stopListening();callbacks.current.onQuestion(full,"search");return;
    }
    // "Submit this" commits only an uncommitted review draft in memory.
    // It never replays a prior completed query or searches those words.
    if(finals.join(" ").trim()!==raw){pending=null;return}
    // Exact local reply; final recognition and native speech-end are both
    // required for the fast lane. Existing wake/confirmation owners remain.
    const localAllowed=()=>fastLocal.current&&!spoken.current&&!quranOpen.current&&!followup.current&&!pendingSearch.current&&!pendingVisual.current;
    if(localAllowed()&&shortLocalVoiceTurn(full)){
     pending={snapshot:raw,query:full,topic:"",kind:"chat"};
     const commit=()=>{
      if(!localAllowed()||document.hidden||!wanted.current||pending?.snapshot!==raw||consumed===raw)return false;
      clearSubmit();flush();return consumed===raw;
     };
     endpoint.final(full,()=>recognizer.current===rec&&commit(),true);
     submit.current=setTimeout(commit,HUDHUD_LOCAL_VOICE_FALLBACK_MS);
     return;
    }
    if(hudHudOrbMovementIntent(full)){
     pending={snapshot:raw,query:full,topic:"",kind:"chat"};
     submit.current=setTimeout(flush,1250);return;
    }
    // An actual question precedes generic subject/search classification. A newer
    // pending visual or search confirmation still owns its own yes/no response.
    if(!pendingSearch.current&&!pendingVisual.current&&callbacks.current.isConversation?.(full)){
     pending={snapshot:raw,query:full,topic:"",kind:"chat"};
     submit.current=setTimeout(flush,1250);
     return;
    }
    const searchReview=hudHudVoiceSearchReview(full,pendingSearch.current,searchHabit.current);
    if(searchReview.kind!=="pass"){
     pending=null;
     const snapshot=raw,stable=finals.join(" ").trim()===raw;
     submit.current=setTimeout(()=>{
      if(!wanted.current||document.hidden||consumed===snapshot)return;
      consumed=snapshot;unfinishedVoice.current="";
      setCaption(old=>({...old,visible:false}));
      if(searchReview.kind==="clear"){
       pendingSearch.current="";searchHabit.current.declines=Math.min(20,searchHabit.current.declines+1);
       callbacks.current.onPreview?.("");
       callbacks.current.onVisualPrompt?.("Okay, cleared. What would you like to search for instead?");
       return;
      }
      if(searchReview.kind==="confirm"){
       pendingSearch.current=searchReview.query;
       callbacks.current.onPreview?.(searchReview.query);
       callbacks.current.onVisualPrompt?.(hudHudSearchReviewPrompt(searchReview.query));
       return;
      }
      if(searchReview.kind==="submit"){
       if(searchReview.confirmed)searchHabit.current.confirmations=Math.min(20,searchHabit.current.confirmations+1);
       pendingSearch.current="";callbacks.current.onVisualPrompt?.("");
       stopListening();callbacks.current.onQuestion(searchReview.query,"search",searchReview.query);
      }
     },Math.max(1100,stable?1300:1650));
     return;
    }
    if(searchReview.dismissPending){
     pendingSearch.current="";callbacks.current.onVisualPrompt?.("");
    }
    const confirmed=hudHudVoiceCommitPending(fresh,pending?.query||"");
    if(confirmed){
     pending={snapshot:raw,query:confirmed,topic:confirmed,kind:"search"};
     flush();return;
    }
    const decision=hudHudSpeechDecision(hudHudResolveSpokenFollowup(fresh,context.current));
    if(decision.kind==="end"||quranOpen.current&&hudHudQuranCloseIntent(fresh)){
     pendingVisual.current=null;callbacks.current.onVisualPrompt?.("");
     unfinishedVoice.current="";consumed=raw;submitted.current="";callbacks.current.onEnd?.();return;
    }
    if(decision.kind==="pause"){
     pendingVisual.current=null;callbacks.current.onVisualPrompt?.("");
     if(fresh!==lastQuiet.current.text||now-lastQuiet.current.at>450){
      lastQuiet.current={text:fresh,at:now};
      callbacks.current.onStop();
     }
     unfinishedVoice.current="";consumed=raw;return;
    }
    if(decision.kind==="slide"){
     pendingVisual.current=null;callbacks.current.onVisualPrompt?.("");
     unfinishedVoice.current="";consumed=raw;callbacks.current.onSlide?.(decision.step);return;
    }
    // A simple visual request is a conversation until the next explicit Yes.
    // Resolve completed speech only: interim recognition never starts a search.
    const resolved=hudHudVisualConfirmationFollowup(pendingVisual.current,full);
    if(pendingVisual.current&&resolved.kind==="new-turn"){
     pendingVisual.current=null;callbacks.current.onVisualPrompt?.("");
    }
    const proposed=hudHudVisualConfirmationProposal(full);
    if(pendingVisual.current||proposed){
     pending=null;
     const snapshot=raw, stable=finals.join(" ").trim()===raw;
     submit.current=setTimeout(()=>{
      if(!wanted.current||document.hidden||consumed===snapshot)return;
      consumed=snapshot;unfinishedVoice.current="";
      setCaption(old=>({...old,visible:false}));
      if(pendingVisual.current){
       const answer=hudHudVisualConfirmationFollowup(pendingVisual.current,full);
       if(answer.kind==="await")return;
       pendingVisual.current=null;callbacks.current.onVisualPrompt?.("");
       if(answer.kind==="cancel")return; // No search or generated reply.
       if(answer.kind==="submit"){
        submitted.current=answer.query;
        stopListening();callbacks.current.onQuestion(answer.query,"search",answer.query);
       }
      }else if(proposed){
       pendingVisual.current=proposed;
       callbacks.current.onVisualPrompt?.(proposed.prompt);
      }
     },Math.max(1250,stable?1300:1650));
     return;
    }
    // Final Yes/No to a real HudHud question must not die in the normal
    // "filler" filter. Still require the existing speech-silence boundary.
    if(followup.current&&hudHudChoiceReply(full)){
     pending=null;
     const snapshot=raw,stable=finals.join(" ").trim()===raw;
     submit.current=setTimeout(()=>{
      if(!wanted.current||document.hidden||consumed===snapshot)return;
      consumed=snapshot;unfinishedVoice.current="";
      setCaption(old=>({...old,visible:false}));
      stopListening();callbacks.current.onQuestion(full,"chat");
     },Math.max(1200,stable?1300:1650));
     return;
    }
    const smart=hudHudVoiceSettledPlan(full);
    // Keep original spoken words in the pill rather than replacing with a guessed topic.
    if(!smart.autoSubmit){pending=null;unfinishedVoice.current=full;return}
    const finalRaw=finals.join(" ").trim();
    const stable=finalRaw===raw;
    pending={snapshot:raw,query:smart.context,topic:smart.topic,kind:smart.kind==="chat"?"chat":"search"};
    if(stable&&smart.kind!=="chat")endpoint.final(full,()=>{
     if(recognizer.current!==rec||!wanted.current||pending?.snapshot!==raw||consumed===raw)return false;
     clearSubmit();flush();return consumed===raw;
    });
    submit.current=setTimeout(flush,Math.max(smart.silenceMs+(stable?0:500),hudHudAdaptiveSubmitPauseMs({
     words:fresh.match(/\S+/gu)?.length||0,
     corrections:/\b(?:actually|no wait|i mean|instead)\b/i.test(fresh)?1:0
    })));
   };
   rec.onerror=error=>{
    endpoint.dispose();
    if(recognizer.current!==rec)return;
    window.dispatchEvent(new Event("1muslim:hudhud:user-sound-end"));
    // Browser no-speech/chunk endings are not proof the person finished.
    // Keep the ordinary silence window; no surprise early submission.
    recognizer.current=null;setActive(false);
    if(["not-allowed","service-not-allowed","audio-capture"].includes(error.error)){
     setPermissionResolved(true); // Native Cancel / denial also unlocks the intro.
     setWanted(false);clearSubmit();unfinishedVoice.current="";
     setStatus("Microphone unavailable. Use the Search field above.");
    }else if(failures.current++<2){
     retry.current=setTimeout(start,800);
    }else{
     setWanted(false);clearSubmit();unfinishedVoice.current="";setStatus("Voice recognition stopped. Tap to retry.");
    }
   };
   rec.onend=()=>{
    endpoint.dispose();
    if(recognizer.current!==rec)return;
    window.dispatchEvent(new Event("1muslim:hudhud:user-sound-end"));
    // A browser-forced restart cannot cut a long thought in half.
    // A pending query still needs the FULL silence timer to complete.
    if(!pending&&unfinishedVoice.current)unfinishedVoice.current=unfinishedVoice.current.slice(-1800);
    recognizer.current=null;setActive(false);
    if(!wanted.current||document.hidden)return;
    // Browser recognition chunks may end on idle; keep the consented
    // listening intention alive, with a short backoff and explicit mic-off.
    retry.current=setTimeout(start,650);
   };
   rec.start(); // Only the real onstart event can report mic-on.
  }catch{
   setPermissionResolved(true); // A rejected microphone attempt has settled.
   stopListening();
   setStatus("Tap the microphone again or type your question.");
  }
 },[stopListening,setWanted]);
 const deferPermission=useCallback(()=>{
  // "Not now" never activates recording or stores the decision.
  stopListening();setPermissionResolved(true);
  setStatus("Microphone off. Tap to enable whenever you're ready.");
 },[stopListening]);
 const ensureListening=useCallback(()=>{
  // An intentional tap is a recovery/ON gesture, not an implicit OFF switch.
  if(active&&recognizer.current)return;
  if(retry.current){clearTimeout(retry.current);retry.current=null}
  const pending=recognizer.current;
  if(pending){
   recognizer.current=null;
   pending.onstart=null;pending.onend=null;pending.onerror=null;pending.onresult=null;
   try{pending.abort()}catch{}
  }
  setWanted(true);submitted.current="";failures.current=0;
  startRecognition(); // iOS user activation stays inside the click handler
 },[active,startRecognition,setWanted]);
 const toggle=useCallback(()=>{
  if(wanted.current){stopListening();return}
  setWanted(true);submitted.current="";
  failures.current=0;
  startRecognition(); // Must run synchronously from the user's click.
 },[startRecognition,stopListening,setWanted]);
 useEffect(()=>{
  // Returning guests with an already decided microphone choice do not
  // receive a new OS prompt; allow their intro without requesting access.
  let live=true;
  let permission:PermissionStatus|null=null;
  const read=()=>{
   if(!live||!permission)return;
   if(permission.state!=="prompt")setPermissionResolved(true);
   if(permission.state==="denied"&&wanted.current){
    stopListening();setStatus("Microphone access denied. Allow it in browser settings or type instead.");
   }
  };
  if(navigator.permissions?.query){
   void navigator.permissions.query({name:"microphone" as PermissionName}).then(result=>{
    if(!live)return;
    permission=result;
    permission.addEventListener("change",read);
    read();
    // An existing browser grant does not arm a new Home turn.
   }).catch(()=>{/* Some Safari versions lack this permission query. */});
  }
  return()=>{live=false;permission?.removeEventListener("change",read)};
 },[stopListening]);
 useEffect(()=>{
  const changeLanguage=()=>{try{recognizer.current?.abort()}catch{}};
  window.addEventListener(HUDHUD_LANGUAGE_EVENT,changeLanguage);
  return()=>window.removeEventListener(HUDHUD_LANGUAGE_EVENT,changeLanguage);
 },[]);
 useEffect(()=>{
  const host=window as VoiceWindow;
  setAvailable(Boolean(host.SpeechRecognition||host.webkitSpeechRecognition));
  const onVisibility=()=>{if(document.hidden)stopListening()};
  document.addEventListener("visibilitychange",onVisibility);
  return()=>{
   document.removeEventListener("visibilitychange",onVisibility);
   stopListening();
   if(hide.current)clearTimeout(hide.current);
  };
 },[stopListening]);
 return {timing,rawTranscript,caption,active,armed,available,status,toggle,ensureListening,stopListening,deferPermission,permissionResolved};
}
