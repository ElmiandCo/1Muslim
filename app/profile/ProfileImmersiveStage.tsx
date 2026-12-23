"use client";
import {publishImageQuotaNotice} from "../lib/hudhud-image-quota-notice";

import {homeAskPayload,type HomeTurn} from "../lib/hudhud-home-conversation";
import {privateVisualPayload,type PrivateVisualRequest,type PrivateVisualSubmission} from "../lib/private-file-handoff.mjs";
import {useEffect,useImperativeHandle,useLayoutEffect,useRef,useState,type Ref} from "react";
import HudHudFocusStage,{type HudHudLine,type HudHudStoryboardPlayback} from "../hudhud/HudHudFocusStage";
import {getHudHudTopWebResult} from "../lib/hudhud-top-web";
import {loadHudHudOwnAvatar} from "../lib/hudhud-own-avatar-client";
import {announceHudHudAnswerMoment,type HudHudAnswerMoment} from "../lib/hudhud-answer-moment";
import {hudHudRevisionIntent} from "../lib/hudhud-interaction-intelligence";
import {hudHudResponseLanguage} from "../lib/hudhud-language-preference";
import {hudHudExplanationPrompt} from "../lib/hudhud-explanation-voice-policy";
import {isHudHudFreeLimitError,HUDHUD_UNLOCKED_MESSAGE} from "../lib/hudhud-limit-upgrade.mjs";
import {publishHudHudUsage} from "../lib/hudhud-usage-rewards.mjs";
import type {HomeRequestLease} from "../search/home-request-controller.mjs";
import type {HomeConversationAnchor} from "../lib/hudhud-conversation-metadata.mjs";

export type ProfileSearchRequest={token:number;query:string;mode:"search"|"hudhud"|"chat"|"profile-avatar";voiceContext?:string;turn?:HomeTurn;privateVisual?:PrivateVisualRequest;privateVisualSubmission?:PrivateVisualSubmission};
type HudHudPayload=HudHudAnswerMoment&{maintenance?:boolean;imageQuota?:unknown;reply?:string;presentation?:HudHudLine["presentation"];verses?:HudHudLine["verses"];images?:HudHudLine["images"];matches?:HudHudLine["matches"];error?:string;code?:string;remaining?:number|null;limitReached?:boolean;unlocked?:boolean};
type HudHudAccessState={freeLimitReached:boolean};

/** The profile Home and full HudHud screen render the SAME response stage. */
export default function ProfileImmersiveStage({request,prepareVoice,onRequestBegin,onReply,onError,onSettled,persist=true,showEmpty=true,speaking=false,spokenChars=0,storyboard=null,onStoryboardInterrupt,onStoryboardReplay}:{request:ProfileSearchRequest|null;prepareVoice?:Ref<(next:ProfileSearchRequest|null)=>void>;onRequestBegin?:(eligible:boolean,anchor?:HomeConversationAnchor|null)=>HomeRequestLease|null;onReply?:(answer:string,line:HudHudLine,index:number,access?:HudHudAccessState)=>void;onError?:(error:string,question:string,access?:HudHudAccessState)=>void;onSettled?:()=>void;persist?:boolean;showEmpty?:boolean;speaking?:boolean;spokenChars?:number;storyboard?:HudHudStoryboardPlayback|null;onStoryboardInterrupt?:()=>void;onStoryboardReplay?:()=>void}){
 const onRequestBeginRef=useRef(onRequestBegin);onRequestBeginRef.current=onRequestBegin;
 const onReplyRef=useRef(onReply);onReplyRef.current=onReply;
 const onErrorRef=useRef(onError);onErrorRef.current=onError;
 const onSettledRef=useRef(onSettled);onSettledRef.current=onSettled;
 const [lines,setLines]=useState<HudHudLine[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const historyRef=useRef<HudHudLine[]>([]);
 // Start only an already-committed microphone question before React re-renders
 // the Home panes. The effect consumes that exact request once, with its history,
 // response and abort signal. No provisional speech is sent over the network.
 function ask(request:ProfileSearchRequest,controller:AbortController){
  const q=request.query.trim().slice(0,900);
  const voiceMessage=request.voiceContext?.trim().slice(0,1800)||q;
  if(request.privateVisual){
   const attachment=request.privateVisual.take();
   if(!attachment)return Promise.reject(Error("The private attachment expired. Select it again."));
   return fetch("/api/discover/ask",{method:"POST",headers:{"Content-Type":"application/json","x-hudhud-private-media":"1"},
    body:JSON.stringify(privateVisualPayload(attachment.owner,voiceMessage,attachment.media,hudHudResponseLanguage())),signal:controller.signal,cache:"no-store",credentials:"same-origin"});
  }
  const previous=historyRef.current.slice(-6).map(line=>({role:line.role,content:line.content}));
  return fetch("/api/discover/ask",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify(request.turn?homeAskPayload(request.turn,q,hudHudResponseLanguage()):
    {query:q.slice(0,90),message:voiceMessage,history:previous,responseLanguage:hudHudResponseLanguage()}),
   signal:controller.signal,cache:"no-store"});
 }
 // Bind status to the actual request and abort signal. The early committed
 // voice request and its effect share one lease, never two rows.
 const beginActivity=(request:ProfileSearchRequest,controller:AbortController)=>{
  if(request.mode!=="search"&&request.mode!=="hudhud")return null;
  const lease=onRequestBeginRef.current?.(true,request.turn?.recentAnchor)??null;
  if(lease)controller.signal.addEventListener("abort",()=>lease.finish("cancelled"),{once:true});
  return lease;
 };
 const inFlight=useRef<AbortController|null>(null);
 const pending=useRef<{request:ProfileSearchRequest;controller:AbortController;response:Promise<Response>;activity:HomeRequestLease|null}|null>(null);
 useImperativeHandle(prepareVoice,()=>next=>{
  if(pending.current?.request===next)return;
  inFlight.current?.abort();
  pending.current?.controller.abort();pending.current=null;
  if(next?.mode!=="hudhud"||!next.voiceContext?.trim()||!next.query.trim())return;
  const controller=new AbortController(),activity=beginActivity(next,controller),response=ask(next,controller);
  void response.catch(()=>{}); // The existing effect handles the original rejection.
  pending.current={request:next,controller,response,activity};
 },[]);
 useLayoutEffect(()=>()=>{pending.current?.controller.abort();pending.current=null},[]);
 useEffect(()=>{
  if(!request?.query.trim()){
   historyRef.current=[];setLines([]);setBusy(false);setError("");return;
  }
  const early=pending.current?.request===request?pending.current:null;
  if(early)pending.current=null;
  const controller=early?.controller??new AbortController();
  const activity=early?early.activity:beginActivity(request,controller);
  inFlight.current=controller;
  const submission=request.privateVisualSubmission;
  const abortPrivate=()=>{controller.abort();if(inFlight.current===controller)setBusy(false)};
  if(submission?.signal.aborted){abortPrivate();submission.settle(false);return}
  submission?.signal.addEventListener("abort",abortPrivate,{once:true});
  // Home owns the conversation. This disclosure only needs the current response.
  if(request.turn){historyRef.current=[];setLines([])}
  const q=request.query.trim().slice(0,900);
  // The visible search pill is concise; HudHud receives the full voice turn.
  // Never send private raw speech to web/image providers as their query.
  const voiceMessage=request.voiceContext?.trim().slice(0,1800)||q;
  setBusy(true);setError("");
  void (async()=>{
   if(request.mode==="profile-avatar"){
    try{
     const profileAvatar=await loadHudHudOwnAvatar();
     if(controller.signal.aborted)return;
     if(!profileAvatar){const message="Sign in to see your own profile photo.";setError(message);onErrorRef.current?.(message,q);return}
     const assistant:HudHudLine={role:"assistant",content:"This is your profile photo. Tap it to edit your avatar.",
      profileAvatar};
     const next=[...historyRef.current,{role:"user",content:q} as HudHudLine,assistant].slice(-36);
     historyRef.current=next;
     onReplyRef.current?.(assistant.content,assistant,next.length-1);
     setLines(next);
    }catch{
     if(!controller.signal.aborted){const message="Could not load your profile photo. Please try again.";setError(message);onErrorRef.current?.(message,q)}
    }finally{
     if(!controller.signal.aborted){setBusy(false);onSettledRef.current?.()}
    }
    return;
   }
   const isPersonalChat=request.mode==="chat";
   const isPhoto=request.turn?.photoReference===true||/\b(photo|photos|picture|pictures|image|images)\b/i.test(q);
   // The web provider remains independent. No first-party or religious-domain boost.
   const webPromise=isPersonalChat||isPhoto?Promise.resolve(undefined):getHudHudTopWebResult(q,controller.signal).catch(()=>undefined);
   let ai:HudHudPayload|null=null,aiError="";
   try{
    const response=await (early?.response??ask(request,controller));
    const payload=await response.json() as HudHudPayload;
    if(controller.signal.aborted)return;
    if(payload.imageQuota){
     const quotaMessage=publishImageQuotaNotice(payload,controller.signal);
     if(quotaMessage&&!response.ok)payload.error=quotaMessage;
    }
    // Only the server's explicit personal-quota 429 is an upgrade moment.
    // Provider failures (including the screenshot's "No turn was used" 503)
    // must remain retry errors, never falsely accuse someone of running out.
    if(isHudHudFreeLimitError(payload,response.status)){
     activity?.finish("failed");
     if(request.turn)publishHudHudUsage(payload,false);
     const message=typeof payload.error==="string"?payload.error:HUDHUD_UNLOCKED_MESSAGE;
     setError(message);
     onErrorRef.current?.(message,q,{freeLimitReached:true});
     setBusy(false);onSettledRef.current?.();submission?.settle(false);return;
    }
    if(!response.ok)throw Error(payload.error||"HudHud is temporarily unavailable.");
    if(!payload.reply?.trim())throw Error("HudHud did not return an answer.");
    ai=payload;
   }catch(caught){aiError=caught instanceof Error?caught.message:"HudHud is temporarily unavailable."}
   if(controller.signal.aborted)return;
   if(ai){
    activity?.finish(ai.maintenance===true?"failed":"completed");
    if(!request.privateVisual)announceHudHudAnswerMoment(ai,q);
    if(request.turn)publishHudHudUsage(ai,!isPersonalChat);
    const assistant:HudHudLine={
     role:"assistant",content:ai.reply!.trim(),
     presentation:ai.presentation,verses:ai.verses,
     images:isPersonalChat?[]:ai.images,matches:isPersonalChat?[]:ai.matches
    };
    const next=[...historyRef.current,{role:"user",content:voiceMessage} as HudHudLine,assistant].slice(-36);
    historyRef.current=next;
    // Notify at the final successful free answer, too; the result is not discarded.
    onReplyRef.current?.(assistant.content,assistant,next.length-1,{freeLimitReached:ai.limitReached===true&&ai.unlocked!==true});
    setLines(next);setBusy(false);onSettledRef.current?.();submission?.settle(true);
    // Do not make someone wait for external website retrieval to read or hear
    // the answer. Append the independent first hit when it is available.
    if(!isPersonalChat&&ai.presentation?.kind!=="verse"&&ai.presentation?.kind!=="image")
     void webPromise.then(webResult=>{
      if(!webResult||controller.signal.aborted)return;
      const updated=historyRef.current.map((line,index)=>index===next.length-1&&line.role==="assistant"&&line.content===assistant.content
       ?{...line,webResult}:line);
      historyRef.current=updated;setLines(updated);
     }).catch(()=>{});
    return;
   }
   const webResult=await webPromise;
   if(controller.signal.aborted)return;
   if(!webResult){
    activity?.finish("failed");
    const message=aiError||"HudHud could not retrieve an explanation. Please try again.";
    setError(message);onErrorRef.current?.(message,q);
    setBusy(false);onSettledRef.current?.();submission?.settle(false);return;
   }
   // A related website is a truthful fallback, not a completed HudHud answer.
   activity?.finish("failed");
   const assistant:HudHudLine={role:"assistant",content:hudHudExplanationPrompt(q)
    ?"I couldn't retrieve the explanation right now. Here is a related website result you can open."
    :"Here is the top independent website result for your search.",webResult};
   const next=[...historyRef.current,{role:"user",content:q} as HudHudLine,assistant].slice(-36);
   historyRef.current=next;
   onReplyRef.current?.(assistant.content,assistant,next.length-1);
   setLines(next);setBusy(false);onSettledRef.current?.();
   const message="HudHud's answer is unavailable, but a related web result is ready.";
   setError(message);
  })();
  return()=>{submission?.signal.removeEventListener("abort",abortPrivate);controller.abort();request.privateVisual?.cancel();submission?.settle(false)};
 },[request]);
 const revising=busy&&Boolean(request?.query&&hudHudRevisionIntent(request.query))&&lines.some(line=>line.role==="assistant");
 return <section className="profileHudFocusRegion" aria-label="HudHud immersive response stage">
   {showEmpty&&!request&&!lines.length&&<div className="profileHudEmpty" aria-hidden="true"><span>Ask anything.</span><small>One question. One clear view.</small></div>}
   <HudHudFocusStage lines={lines} sessionId="profile-search" busy={busy&&!revising} speakingAt={speaking&&lines.length?{sessionId:"profile-search",index:lines.length-1}:null} speechChar={spokenChars} storyboard={storyboard} onStoryboardInterrupt={onStoryboardInterrupt} onStoryboardReplay={onStoryboardReplay} persist={persist} idleAfterMs={persist?20_000:5_000}/>
   {revising&&<p className="profileHudUpdateStatus" role="status">HudHud is adding that factor to the research…</p>}
   {error&&<p className="profileHudError" role="alert">{error}</p>}
 </section>;
}
