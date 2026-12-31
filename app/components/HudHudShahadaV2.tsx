"use client";
import {useCallback,useEffect,useId,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {HUDHUD_HISTORY_NOTICE,recordOnboardingHistory} from "../lib/hudhud-account-history";
import {createClient} from "../../utils/supabase/client";
import HudHudShahadaGuide from "./HudHudShahadaGuide";
import {ShahadaRecordingWave,ShahadaPlayback} from "./ShahadaCaptureMedia";
import {HUDHUD_SHAHADA_QUESTION_LIMIT,hudHudShahadaQuickAnswer} from "../lib/hudhud-shahada-quick-guidance";
import {hasShahada,SHAHADA_ARABIC,SHAHADA_ENGLISH,type ShahadaLanguage} from "../lib/shahada-recognition";
import {createShahadaCaptureAttempts,requestShahadaMicrophone,observeShahadaAudioTracks} from "../lib/shahada-capture-attempts";
import {SHAHADA_NO_WORDS_MS,mergeShahadaSpeech,readShahadaRecognition,shahadaMicHealth} from "../lib/shahada-live-transcript";
import {selectShahadaReturn} from "../lib/shahada-return";
import "./hudhud-shahada-v2.css";

type WebRecognition={
 lang:string;continuous:boolean;interimResults:boolean;
 start:()=>void;stop:()=>void;abort:()=>void;
 onresult:((event:{results:ArrayLike<{0:{transcript:string};isFinal?:boolean}>} )=>void)|null;
 onerror:((event:{error:string})=>void)|null;
 onend:(()=>void)|null;
};
type Status="checking"|"ready"|"permission"|"listening"|"recognized"|"saving"|"help"|"typing"|"unavailable"|"complete";
type Props={embedded?:boolean;returnTo?:string;onComplete?:()=>void;onExit?:()=>void};
type HistoryChoice="unknown"|"initial"|"enabled"|"disabled";
// Read only the existing owner-RLS preference; do not fetch any saved conversations.
async function readShahadaHistoryChoice(db:ReturnType<typeof createClient>,owner:string):Promise<HistoryChoice>{
 const {data,error}=await db.from("hudhud_memory_preferences").select("enabled").eq("user_id",owner).maybeSingle();
 if(error||(data&&typeof data.enabled!=="boolean"))throw Error("Could not confirm your account history choice. Please try again.");
 return data?(data.enabled?"enabled":"disabled"):"initial";
}
/** Client-only navigation after an explicit exit or an owner-confirmed completion. */
function readShahadaReturn(returnTo:string,consume=false,useStored=true){
 let stored:string|null=null;
 try{
  if(useStored)stored=sessionStorage.getItem("1muslim:auth-return");
  if(consume)sessionStorage.removeItem("1muslim:auth-return");
 }catch{}
 return selectShahadaReturn(window.location.pathname,new URLSearchParams(window.location.search).getAll("return"),stored,returnTo);
}
export default function HudHudShahadaV2({embedded=false,returnTo="/search",onComplete,onExit}:Props){
 const router=useRouter();
 const [state,setState]=useState<Status>("checking");
 const [language,setLanguage]=useState<ShahadaLanguage>("ar");
 const [message,setMessage]=useState("");
 const [heardSpeech,setHeardSpeech]=useState(false);
 const [transcript,setTranscript]=useState("");
 const [typedDeclaration,setTypedDeclaration]=useState("");
 const [retryMic,setRetryMic]=useState(false);
 const [authBlocked,setAuthBlocked]=useState(false);
 const privacyNoteId=useId();
 const [muted,setMuted]=useState(false);
 const mutedRef=useRef(false);
 const [helpQuestion,setHelpQuestion]=useState("");
 const [helpAnswer,setHelpAnswer]=useState("");
 const [seconds,setSeconds]=useState(60);
 const [manual,setManual]=useState(false);
 const [terms,setTerms]=useState(false);
 const [historyEnabled,setHistoryEnabled]=useState(false);
 const [historyChoice,setHistoryChoice]=useState<HistoryChoice>("unknown");
 const [historyCheckError,setHistoryCheckError]=useState(false);
 const historyCheckSerial=useRef(0);
 const [heardError,setHeardError]=useState(false);
 const [speaking,setSpeaking]=useState(false);
 const [previewUrl,setPreviewUrl]=useState<string|null>(null);
 const [reviewPending,setReviewPending]=useState(false);
 const previewRef=useRef<string|null>(null),previewEpoch=useRef(0);
 const playbackRef=useRef<HTMLAudioElement|null>(null);
 const attempts=useRef(createShahadaCaptureAttempts());
 const session=useRef<{token:number;stream:MediaStream;recorder:MediaRecorder;recognition:WebRecognition|null;chunks:BlobPart[];detachTrackEnds:()=>void}|null>(null);
 const active=useRef(false),done=useRef(false),startedAt=useRef(0);
 const timer=useRef<ReturnType<typeof setInterval>|null>(null);
 const reminders=useRef<Array<ReturnType<typeof setTimeout>>>([]);
 const saved=useRef(false),mounted=useRef(true),userId=useRef("");
 const identityEpoch=useRef(0);
 const guidanceEpoch=useRef(0);
 const clearPreview=useCallback(()=>{
  previewEpoch.current++;
  const player=playbackRef.current;
  if(player){try{player.pause();player.removeAttribute("src");player.load()}catch{}}
  if(previewRef.current){URL.revokeObjectURL(previewRef.current);previewRef.current=null}
  if(mounted.current)setPreviewUrl(null);
 },[]);
 const stopGuidance=useCallback(()=>{
  // Invalidate queued callbacks BEFORE cancel; a browser may deliver them late.
  guidanceEpoch.current++;
  try{window.speechSynthesis?.cancel()}catch{}
  if(mounted.current)setSpeaking(false);
 },[]);
 const guide=useCallback((sentence:string)=>{
  if(active.current||mutedRef.current||document.hidden||!("speechSynthesis" in window))return;
  try{
   stopGuidance();
   const epoch=guidanceEpoch.current;
   const u=new SpeechSynthesisUtterance(sentence);
   u.lang="en-US";u.rate=1.06;u.pitch=1;u.volume=.75;
   u.onstart=()=>{if(mounted.current&&guidanceEpoch.current===epoch)setSpeaking(true)};
   u.onend=()=>{if(mounted.current&&guidanceEpoch.current===epoch)setSpeaking(false)};
   u.onerror=u.onend;
   window.speechSynthesis.speak(u);
  }catch{if(mounted.current)setSpeaking(false)}
 },[stopGuidance]);
 const resetTimers=()=>{
  if(timer.current){clearInterval(timer.current);timer.current=null}
  reminders.current.forEach(clearTimeout);reminders.current=[];
 };
 const stop=useCallback((accept=false)=>{
  const s=session.current;
  if(accept&&(!s||!attempts.current.accept(s.token)))return;
  if(!accept){attempts.current.cancel();session.current=null;clearPreview()}
  active.current=false;resetTimers();stopGuidance();
  if(mounted.current)setHeardSpeech(false);
  if(!s)return;
  s.detachTrackEnds();
  if(!accept){
   // Discard cancelled audio and detach queued recorder callbacks before stop.
   s.recorder.ondataavailable=null;s.recorder.onerror=null;s.recorder.onstop=null;
   s.chunks.length=0;
  }
  if(s.recognition){
   const recognizer=s.recognition;s.recognition=null;
   recognizer.onresult=null;recognizer.onerror=null;recognizer.onend=null;
   try{recognizer.abort()}catch{}
  }
  // A browser can fail to deliver onstop after recognizing the declaration.
  // Consume only this accepted token; never leave the UI stuck or save late audio.
  const failAccepted=()=>{
   if(!attempts.current.consume(s.token))return;
   resetTimers();
   if(session.current===s)session.current=null;
   s.recorder.ondataavailable=null;s.recorder.onerror=null;s.recorder.onstop=null;
   s.chunks.length=0;
   if(mounted.current){setRetryMic(true);setState("unavailable");setMessage("Couldn't finish the recording. Restart the microphone or type your declaration.")}
  };
  if(accept)reminders.current.push(setTimeout(failAccepted,3000));
  if(s.recorder.state!=="inactive"){try{s.recorder.stop()}catch{if(accept)failAccepted()}}
  else if(accept)failAccepted();
  s.stream.getTracks().forEach(t=>t.stop());
 },[stopGuidance,clearPreview]);
 // After backgrounding or an uncertain history save, resolve the preference before another capture.
 // Never carry an unsaved opt-in across suspension or implicitly write an existing preference.
 const refreshHistoryChoice=useCallback(async()=>{
  const owner=userId.current,epoch=identityEpoch.current,generation=previewEpoch.current,serial=++historyCheckSerial.current;
  const current=()=>mounted.current&&Boolean(owner)&&userId.current===owner&&identityEpoch.current===epoch&&previewEpoch.current===generation&&historyCheckSerial.current===serial&&!document.hidden&&!saved.current;
  if(!current())return;
  setHistoryCheckError(false);
  try{
   const db=createClient();
   const {data:{user},error}=await db.auth.getUser();
   if(!current())return;
   if(error||!user||user.id!==owner||user.is_anonymous===true)throw Error("Session not confirmed");
   const choice=await readShahadaHistoryChoice(db,owner);
   if(!current())return;
   setHistoryEnabled(false);setHistoryChoice(choice);
  }catch{if(current())setHistoryCheckError(true)}
 },[]);
 const finalize=useCallback(async(method:"speech-recognition-semantic-match"|"self-attested-checkbox",clip?:Blob)=>{
  const owner=userId.current,epoch=identityEpoch.current,previewGeneration=previewEpoch.current;
  const current=()=>mounted.current&&Boolean(owner)&&userId.current===owner&&identityEpoch.current===epoch;
  if(saved.current||!current())return;saved.current=true;setState("saving");setMessage("Saving your Shahada securely…");
  const db=createClient();
  let requiresReopen=false;
  try{
   const {data:{user},error:userError}=await db.auth.getUser();
   if(!current())return;
   if(userError||!user||user.id!==owner||user.is_anonymous===true)throw Error("Your session needs to be refreshed. Sign in and try again.");
   if(!terms)throw Error("Review and accept the account terms before continuing.");
   // A different tab may have completed this step since entry. Check before
   // uploading another recording or updating the user's history preference.
   requiresReopen=true;
   const {data:before,error:beforeError}=await db.from("profiles").select("id,shahada_verified_at").eq("id",owner).maybeSingle();
   if(!current())return;
   if(beforeError||!before||before.id!==owner||before.shahada_verified_at!==null)throw Error("Reopen Shahada to check your current verification before trying again.");
   requiresReopen=false;
   // Existing preference is authoritative; onboarding is not a Settings toggle.
   setHistoryChoice("unknown");
   const existingHistory=await readShahadaHistoryChoice(db,owner);
   if(!current())return;
   if(existingHistory==="initial"){
    if(historyChoice!=="initial"){
     setHistoryEnabled(false);setHistoryChoice("initial");
     throw Error("Choose your initial HudHud history preference and try again.");
    }
    await recordOnboardingHistory(user.id,historyEnabled);
    if(!current())return;
    const recordedHistory=await readShahadaHistoryChoice(db,owner);
    if(!current())return;
    if(recordedHistory==="initial")throw Error("Could not confirm your account history choice. Please try again.");
    setHistoryChoice(recordedHistory);
   }else{setHistoryChoice(existingHistory)}
   setHistoryEnabled(false);
   let path:string|null=null;
   if(method==="speech-recognition-semantic-match"){
    if(!clip?.size)throw Error("We couldn't capture your audio. Please try again.");
    const ext=clip.type.includes("mp4")?"m4a":clip.type.includes("wav")?"wav":"webm";
    path=user.id+"/shahada-"+Date.now()+"."+ext;
    const {error}=await db.storage.from("shahada-safe-vault").upload(path,clip,{upsert:false,contentType:clip.type||"audio/webm"});
    if(!current())return;
    if(error)throw Error("Recording couldn't be securely saved. Please try again.");
   }
   const record:Record<string,string|null>={
    shahada_verified_at:new Date().toISOString(),shahada_verification_method:method,
    shahada_language:language
   };
   if(path){record.shahada_audio_path=path;record.shahada_audio_recorded_at=new Date().toISOString()}
   if(!current())return;
   // Compare-and-set protects a concurrent completion after the fresh read.
   requiresReopen=true;
   const {data:confirmed,error:updateError}=await db.from("profiles").update(record).eq("id",owner).is("shahada_verified_at",null)
    .select("id,shahada_verified_at").maybeSingle();
   if(!current())return;
   // An empty update can succeed at the transport layer without saving a profile.
   // An uncertain write may already have committed: never remove its possible audio reference.
   if(updateError)throw Error("Couldn't confirm your saved Shahada. Reopen this step to check before retrying.");
   if(!confirmed||confirmed.id!==owner||!confirmed.shahada_verified_at){
    if(!confirmed&&path)await db.storage.from("shahada-safe-vault").remove([path]);
    throw Error("Couldn't complete your verification. Please try again.");
   }
   // Never strand a verified member on an unrelated badge-service failure.
   try{await db.rpc("award_profile_badge",{p_badge_key:"shahadah",p_badge_name:"Shahada Verified",p_description:"Completed Shahada verification during onboarding."})}catch{}
   if(!current())return;
   setState("complete");setMessage("Shahada step saved");
   try{sessionStorage.setItem("1muslim:shahada-welcome","yes")}catch{}
   window.dispatchEvent(new Event("1muslim:profile-saved"));
   // The existing private-vault save and owner profile confirmation succeeded.
   // Keep this member here for optional local playback before continuing.
   if(method==="speech-recognition-semantic-match"){
    setReviewPending(true);
    if(clip?.size&&current()&&!document.hidden&&previewEpoch.current===previewGeneration){
     try{const url=URL.createObjectURL(clip);previewRef.current=url;setPreviewUrl(url)}catch{/* Save succeeded even if playback is unsupported. */}
    }
    return;
   }
   reminders.current.push(setTimeout(()=>{
    if(!current())return;
    if(onComplete){onComplete();return}
    router.replace(readShahadaReturn(returnTo,true));
   },600));
  }catch(e){
   if(!current())return;
   if(requiresReopen){
    // The write may already be committed. Require a fresh authenticated entry
    // rather than offering another recording or written affirmation.
    identityEpoch.current++;userId.current="";setAuthBlocked(true);setTerms(false);setHistoryEnabled(false);setHistoryChoice("unknown");
    setTranscript("");setTypedDeclaration("");setHelpQuestion("");setHelpAnswer("");setManual(false);
    setMessage("Reopen Shahada to check your current verification before trying again.");setState("unavailable");return;
   }
   // An already authorized save may settle after suspension, but a failed save
   // must not restore a pre-suspension history choice into the next attempt.
   if(previewEpoch.current!==previewGeneration||document.hidden){setHistoryEnabled(false);setHistoryChoice("unknown")}
   saved.current=false;setMessage(e instanceof Error?e.message:"Couldn't save your Shahada. Please retry.");
   setState("unavailable");
  }
 },[language,onComplete,returnTo,router,terms,historyEnabled,historyChoice]);
 const finalizeRef=useRef(finalize);finalizeRef.current=finalize;
 useEffect(()=>{
  mounted.current=true;userId.current="";setAuthBlocked(false);const epoch=++identityEpoch.current;let activeComponent=true;
  let observedOwner:string|null|undefined;
  const initialHistoryGeneration=previewEpoch.current;
  const current=()=>activeComponent&&identityEpoch.current===epoch;
  const blockAccount=(reason="Your account session changed. Reopen Shahada after signing in to continue.")=>{
   if(!current())return;
   identityEpoch.current++;userId.current="";stop(false);saved.current=false;
   setAuthBlocked(true);setTranscript("");setTypedDeclaration("");setHelpQuestion("");setHelpAnswer("");setManual(false);setTerms(false);setHistoryEnabled(false);setHeardError(false);setHistoryChoice("unknown");setRetryMic(false);
   setState("unavailable");setMessage(reason);
  };
  const db=createClient();
  // Session events only invalidate capture; identity still requires verified getUser.
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
   if(!current())return;
   const next=session?.user?.id??null;
   if(event==="SIGNED_OUT"||(userId.current&&next!==userId.current)||(observedOwner!==undefined&&next!==observedOwner)||session?.user?.is_anonymous===true){blockAccount();return}
   observedOwner=next;
  });
  (async()=>{
   const {data:{user},error}=await db.auth.getUser();
   if(!current())return;
   if(error||!user||user.is_anonymous===true||(observedOwner!==undefined&&observedOwner!==user.id)){blockAccount();return}
   userId.current=user.id;
   const {data:profile,error:profileError}=await db.from("profiles").select("id,shahada_verified_at").eq("id",user.id).maybeSingle();
   if(!current())return;
   // An unreadable or missing profile is not evidence of an incomplete Shahada.
   // Do not capture or replace audio until the verified member record is known.
   if(profileError||!profile||profile.id!==user.id){blockAccount("Couldn\'t check your Shahada status securely. Reopen this step after refreshing your session.");return}
   if(profile.shahada_verified_at){setState("complete");setMessage("You're already verified.");
    reminders.current.push(setTimeout(()=>{if(!current()||!mounted.current)return;if(onComplete)onComplete();else router.replace(readShahadaReturn(returnTo,false,false))},420));
    return;
   }
   // An entry read can outlive pagehide before the first recording. Do not
   // restore a pre-suspension preference after returning to a cached page.
   const initialHistoryCurrent=()=>current()&&previewEpoch.current===initialHistoryGeneration&&!document.hidden;
   let initialHistory:HistoryChoice="unknown";
   if(initialHistoryCurrent()){
    try{
     const choice=await readShahadaHistoryChoice(db,user.id);
     if(initialHistoryCurrent())initialHistory=choice;
    }catch(error){if(initialHistoryCurrent())throw error}
   }
   if(!current())return;
   setHistoryChoice(initialHistory);
   setState("ready");
   // A fresh user gesture is required before opening the microphone.
   setMessage(initialHistory==="unknown"?"Check your saved history preference before continuing.":"Tap Start recording when you're ready.");
  })().catch(()=>{if(current())blockAccount()});
  const suspendPrivateCapture=()=>{
   // A backgrounded or cached page must not resume an old recording or expose its private words.
   stopGuidance();clearPreview();
   setTranscript("");setTypedDeclaration("");setHelpQuestion("");setHelpAnswer("");
   setManual(false);setTerms(false);setHistoryEnabled(false);setHistoryChoice("unknown");
   // An accepted clip may still be waiting for MediaRecorder.onstop. Cancel it as well
   // as permission/capture attempts. Already-started authorized saves are not undone.
   if(!attempts.current.capturing()&&!session.current)return;
   stop(false);setRetryMic(true);setState("ready");setMessage("Recording stopped while you were away. Tap Start to retry.");
  };
  const visibility=()=>{if(document.hidden)suspendPrivateCapture()};
  const pagehide=()=>suspendPrivateCapture();
  const pageshow=(event:PageTransitionEvent)=>{if(event.persisted)suspendPrivateCapture()};
  document.addEventListener("visibilitychange",visibility);
  window.addEventListener("pagehide",pagehide);
  window.addEventListener("pageshow",pageshow);
  return()=>{
   activeComponent=false;mounted.current=false;identityEpoch.current++;userId.current="";subscription.unsubscribe();
   document.removeEventListener("visibilitychange",visibility);
   window.removeEventListener("pagehide",pagehide);
   window.removeEventListener("pageshow",pageshow);
   stop(false);resetTimers();
  };
 // The session initializer must run once; language changes restart by choice.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 const begin=useCallback(async()=>{
  if(!terms||active.current||saved.current||!userId.current||!mounted.current||document.hidden||historyChoice==="unknown")return;
  const token=attempts.current.begin();if(token===null)return;
  stopGuidance();setReviewPending(false);setHeardError(false);setHeardSpeech(false);setTranscript("");setTypedDeclaration("");setRetryMic(false);setSeconds(60);setState("permission");setMessage("");
  const navigatorMedia=navigator.mediaDevices;
  const w=window as Window&{SpeechRecognition?:new()=>WebRecognition;webkitSpeechRecognition?:new()=>WebRecognition};
  const Voice=w.SpeechRecognition||w.webkitSpeechRecognition;
  if(!navigatorMedia?.getUserMedia||typeof MediaRecorder==="undefined"||!Voice){
   attempts.current.cancel();setState("unavailable");setRetryMic(true);setMessage("Voice recognition or recording is unavailable here. Restart the microphone or type your declaration.");return;
  }
  let granted:MediaStream|null=null;
  try{
   const permission=requestShahadaMicrophone(()=>navigatorMedia.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}));
   if(!permission){
    attempts.current.cancel();setRetryMic(true);setState("unavailable");
    setMessage("The previous microphone request is still open. Finish or dismiss it, then restart the microphone or type your declaration.");return;
   }
   const stream=await permission;
   granted=stream;
   if(!mounted.current||!attempts.current.owns(token)){stream.getTracks().forEach(t=>t.stop());return}
   if(document.hidden){stream.getTracks().forEach(t=>t.stop());stop(false);setState("ready");setMessage("Recording stopped while you were away. Tap Start to retry.");return}
   // Capability reporting is advisory. Some browsers reject a listed MIME
   // at construction time; reuse the granted stream with the native default.
   const mime=["audio/mp4","audio/webm;codecs=opus","audio/webm"].find(x=>{
    try{return typeof MediaRecorder.isTypeSupported==="function"&&MediaRecorder.isTypeSupported(x)}catch{return false}
   });
   let recorder:MediaRecorder;
   let requestedMime:string|undefined;
   if(mime){
    try{recorder=new MediaRecorder(stream,{mimeType:mime});requestedMime=mime}
    catch{recorder=new MediaRecorder(stream)}
   }else{recorder=new MediaRecorder(stream)}
   const s={token,stream,recorder,recognition:null as WebRecognition|null,chunks:[] as BlobPart[],detachTrackEnds:()=>{}};
   session.current=s;active.current=true;done.current=false;startedAt.current=Date.now();
   recorder.ondataavailable=e=>{if(session.current===s&&e.data.size)s.chunks.push(e.data)};
   const failCapture=()=>{
    if(!attempts.current.owns(token)||session.current!==s)return;
    stop(false);setRetryMic(true);setState("unavailable");setMessage("Recording was interrupted. Restart the microphone or type your declaration.");
   };
   const trackObserver=observeShahadaAudioTracks(stream.getAudioTracks(),failCapture);
   s.detachTrackEnds=trackObserver.detach;
   if(!trackObserver.check())return;
   recorder.onerror=failCapture;
   recorder.onstop=()=>{
    s.detachTrackEnds();
    s.stream.getTracks().forEach(t=>t.stop());
    if(attempts.current.consume(token)){
     resetTimers();
     if(session.current===s)session.current=null;
     if(mounted.current){
      const recordedMime=recorder.mimeType||s.chunks.find((chunk):chunk is Blob=>chunk instanceof Blob&&Boolean(chunk.type))?.type||requestedMime;
      if(!recordedMime){
       s.chunks.length=0;setRetryMic(true);setState("unavailable");setMessage("Couldn't identify the recorded audio format. Restart the microphone or type your declaration.");return;
      }
      const blob=new Blob(s.chunks,{type:recordedMime});
      s.chunks.length=0;
      // Recognition is not a recording. An empty native recorder result must
      // not enter the history preference or private-vault finalization path.
      if(!blob.size){
       setRetryMic(true);setState("unavailable");setMessage("We couldn't capture your audio. Restart the microphone or type your declaration.");return;
      }
      void finalizeRef.current("speech-recognition-semantic-match",blob);
     }
    }else if(attempts.current.owns(token)){
     failCapture();
    }
   };
   recorder.start(250);
   setState("listening");setMessage("");
   let heardAnySpeech=false,lastWordsAt=startedAt.current,lastShown="",stallNotified=false;
   {
    const recognizer=new Voice();s.recognition=recognizer;
    let previousFinal="",currentFinal="",currentText="";
    let settleTimer:ReturnType<typeof setTimeout>|null=null;
    let cycle=0;
    recognizer.lang=language==="ar"?"ar-SA":"en-US";recognizer.continuous=true;recognizer.interimResults=true;
    recognizer.onresult=event=>{
     if(!active.current||session.current!==s||!attempts.current.owns(token))return;
     const words=readShahadaRecognition(event.results);
     currentText=words.text;currentFinal=words.finalText;
     const value=mergeShahadaSpeech(previousFinal,currentText);
     const finalValue=mergeShahadaSpeech(previousFinal,currentFinal);
     if(value&&value!==lastShown){
      lastShown=value;lastWordsAt=Date.now();stallNotified=false;setMessage("");setTranscript(value);
     }
     if(value&&!heardAnySpeech){heardAnySpeech=true;setHeardSpeech(true)}
     if(settleTimer)clearTimeout(settleTimer);
     // Display provisional words immediately, but never save a provisional match.
     if(hasShahada(finalValue)&&!done.current){
      done.current=true;setTranscript(finalValue);setState("recognized");setMessage("Shahada recognized — securing your recording.");stop(true);return;
     }
     // Some browsers keep a complete recitation provisional until stop().
     // Ask for final results without stopping the original audio recording.
     if(hasShahada(value)){
      const expectedCycle=cycle,expectedText=value;
      settleTimer=setTimeout(()=>{
       if(active.current&&session.current===s&&attempts.current.owns(token)&&cycle===expectedCycle&&lastShown===expectedText){
        try{recognizer.stop()}catch{failCapture()}
       }
      },650);
      reminders.current.push(settleTimer);
     }
    };
    recognizer.onerror=e=>{
     if(!attempts.current.owns(token)||session.current!==s)return;
     if(e.error!=="no-speech"&&e.error!=="aborted"){
      stop(false);setRetryMic(true);setState("unavailable");setHeardError(true);
      setMessage("Speech recognition stopped. Restart the microphone or type your declaration.");
     }
    };
    recognizer.onend=()=>{
     if(!active.current||session.current!==s||done.current||!attempts.current.owns(token))return;
     if(settleTimer)clearTimeout(settleTimer);
     cycle++;
     // Never promote discarded interim hypotheses into an accepted transcript.
     previousFinal=mergeShahadaSpeech(previousFinal,currentFinal);currentText="";currentFinal="";
     reminders.current.push(setTimeout(()=>{if(active.current&&session.current===s&&attempts.current.owns(token))try{recognizer.start()}catch{failCapture()}},180));
    };
    try{recognizer.start()}catch{failCapture();return}
   }
   const inspectMic=()=>{
    if(!active.current||session.current!==s||!attempts.current.owns(token)||done.current)return;
    const now=Date.now(),health=shahadaMicHealth(now,lastWordsAt,heardAnySpeech);
    if(health==="empty"){
     stop(false);setRetryMic(true);setState("unavailable");setMessage("No words detected in four seconds. The microphone has stopped. Restart it or type your declaration.");return;
    }
    if(health==="paused"&&!stallNotified){
     stallNotified=true;setMessage("No new words detected. Continue speaking or restart the microphone.");
    }
    const elapsed=Math.floor((now-startedAt.current)/1000);
    setSeconds(Math.max(0,60-elapsed));
    if(elapsed>=60){done.current=true;stop(false);setRetryMic(true);setState("ready");setMessage("This attempt ended without a complete recognized declaration. Restart or type your declaration.")}
   };
   timer.current=setInterval(inspectMic,200);
   reminders.current.push(setTimeout(inspectMic,SHAHADA_NO_WORDS_MS));
  }catch(e){
   granted?.getTracks().forEach(track=>track.stop());
   if(!mounted.current||!attempts.current.owns(token))return;
   stop(false);setRetryMic(true);setState("unavailable");
   const permission=e instanceof DOMException&&["NotAllowedError","PermissionDeniedError"].includes(e.name);
   setMessage(permission?"Allow microphone access in your browser, then restart the microphone or type your declaration.":"The microphone isn’t ready. Restart it or type your declaration.");
  }
 },[language,stop,stopGuidance,terms,historyChoice]);
 const openTyping=()=>{
  stop(false);stopGuidance();setTranscript("");setTypedDeclaration("");setManual(false);setMessage("");setState("typing");
 };
 const openHelp=()=>{
  // Explicitly stop capture before accepting a procedural question.
  stop(false);stopGuidance();setState("help");setManual(false);setMessage("");
  setHelpQuestion("");setHelpAnswer("");setTranscript("");setTypedDeclaration("");
 };
 const back=()=>{stopGuidance();setState("ready");setMessage("");setManual(false);setTranscript("");setTypedDeclaration("")};
 const reciteExample=()=>{
  // Only recite the full declaration inside Help after microphone capture
  // has stopped. This prevents HudHud's own speech from verifying itself.
  stop(false);
  if(muted||!("speechSynthesis" in window))return;
  try{
   stopGuidance();
   const epoch=guidanceEpoch.current;
   const sample=new SpeechSynthesisUtterance(language==="ar"?SHAHADA_ARABIC:SHAHADA_ENGLISH);
   sample.lang=language==="ar"?"ar-SA":"en-US";sample.rate=.88;sample.volume=.84;
   sample.onstart=()=>{if(mounted.current&&guidanceEpoch.current===epoch)setSpeaking(true)};
   sample.onend=()=>{if(mounted.current&&guidanceEpoch.current===epoch)setSpeaking(false)};
   sample.onerror=sample.onend;
   window.speechSynthesis.speak(sample);
  }catch{setSpeaking(false)}
 };
 const completeManual=()=>{
  if(!manual||!terms||(state==="typing"&&!hasShahada(typedDeclaration))||historyChoice==="unknown")return;
  stop(false);stopGuidance();void finalizeRef.current("self-attested-checkbox");
 };
 const exit=()=>{
  identityEpoch.current++;userId.current="";stop(false);stopGuidance();setTranscript("");setTypedDeclaration("");
  if(onExit){onExit();return}
  router.replace(readShahadaReturn(returnTo));
 };
 const continueAfterSave=()=>{
  if(!reviewPending||state!=="complete"||!userId.current||!mounted.current||document.hidden)return;
  clearPreview();setReviewPending(false);
  if(onComplete){onComplete();return}
  router.replace(readShahadaReturn(returnTo,true));
 };
 const accountTerms=<div className="hudV2HistoryTerms"><p className="hudV2PrivacyNote">{HUDHUD_HISTORY_NOTICE}</p>{historyChoice==="initial"?<label className="hudV2Check"><input type="checkbox" checked={historyEnabled} onChange={e=>setHistoryEnabled(e.target.checked)}/> Save my HudHud history to my account (optional, initial choice only).</label>:<p className="hudV2PrivacyNote" role="status">{historyChoice==="unknown"?"Check your saved history preference before continuing.":`Last checked: account history ${historyChoice==="enabled"?"on":"off"}.`} Existing choices can be changed in Settings, not by repeating Shahada.</p>}{historyChoice==="unknown"&&<><button type="button" className="hudV2QuietButton" onClick={()=>void refreshHistoryChoice()}>Check history preference</button>{historyCheckError&&<p role="alert">Could not confirm your history preference. Try again before continuing.</p>}</>}<label className="hudV2Check"><input type="checkbox" checked={terms} onChange={e=>setTerms(e.target.checked)}/> I agree to the <a href="/terms" target="_blank" rel="noopener noreferrer">community terms</a> and <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</label></div>;
 return <section className={"hudV2Shahada "+(embedded?"isEmbedded":"")} aria-label="HudHud Shahada">
  {!embedded&&<header className="hudV2Brand"><button type="button" onClick={exit} aria-label="Back to 1Muslim">1Muslim<span>.live</span></button></header>}
  <div className="hudV2ShahadaBody">
   <h1>Shahada</h1>
   {authBlocked?<p role="alert">{message}</p>:<>
   {state==="help"?<div className="hudV2Help">
     <p>The Shahada is the declaration of belief in Allah and His Messenger. You can speak it in Arabic or English, or personally affirm it here if recording isn't possible.</p>
     <small className="hudV2PrivacyNote">Your browser may use its speech-recognition service to process voice. A recognized recording is stored only in our private Shahada vault. You can instead use the declaration below without recording.</small>
     <div className="hudV2AskGuide" aria-label="HudHud Shahada questions">
      <h2>Ask HudHud about this step</h2>
      <p>Quick private guidance for this Shahada screen, not a live AI chat. Questions are answered on your device and are not sent to a server.</p>
      <div className="hudV2AskShortcuts" aria-label="Suggested questions">
       {["What does Shahada mean?","Can I say it in English?","What happens to my recording?"].map(question=>
        <button type="button" key={question} onClick={()=>{setHelpQuestion(question);setHelpAnswer(hudHudShahadaQuickAnswer(question));}}>{question}</button>
       )}
      </div>
      <form onSubmit={event=>{event.preventDefault();setHelpAnswer(hudHudShahadaQuickAnswer(helpQuestion));}}>
       <label htmlFor="hudV2AskInput">Your question</label>
       <div className="hudV2AskRow">
        <input id="hudV2AskInput" type="text" value={helpQuestion} maxLength={HUDHUD_SHAHADA_QUESTION_LIMIT}
         onChange={event=>setHelpQuestion(event.target.value)} placeholder="Ask about Shahada…" autoComplete="off"/>
        <button type="submit" disabled={!helpQuestion.trim()}>Ask</button>
       </div>
      </form>
      {helpAnswer&&<p className="hudV2AskAnswer" role="status" aria-live="polite">{helpAnswer}</p>}
     </div>
     <p className="hudV2Arabic" lang="ar" dir="rtl">{SHAHADA_ARABIC}</p><p>{SHAHADA_ENGLISH}</p>
     <button type="button" className="hudV2HelpListen" onClick={reciteExample}>▶ Hear the Shahada</button>
     <label className="hudV2Check"><input type="checkbox" checked={manual} onChange={e=>setManual(e.target.checked)}/> I sincerely affirm this Shahada myself.</label>
     {accountTerms}
     <div className="hudV2HelpActions"><button onClick={back} type="button">← Back</button><button className="isPrimary" disabled={!manual||!terms||saved.current||historyChoice==="unknown"} onClick={completeManual} type="button">Continue →</button></div>
    </div>:<>
    <HudHudShahadaGuide
      state={state} seconds={seconds} heardSpeech={heardSpeech}
      transcript={state==="typing"||typedDeclaration?typedDeclaration:transcript} language={language}
      typedSource={state==="typing"||Boolean(typedDeclaration)} typedMatch={Boolean(typedDeclaration)&&hasShahada(typedDeclaration)}
      message={state==="listening"&&!heardError&&!message?"":message}
      recording={<ShahadaRecordingWave active={state==="listening"} stream={state==="listening"?session.current?.stream??null:null} seconds={60-seconds}/>}
      playback={state==="complete"&&reviewPending?<div className="hudV2SavedPlayback">
       {previewUrl?<ShahadaPlayback url={previewUrl} audioRef={playbackRef}/>:<span>Recording saved privately. Local playback is unavailable.</span>}
       <button type="button" className="hudV2MediaButton" onClick={continueAfterSave}>Continue →</button>
      </div>:null}
    />
    {state==="typing"&&<div className="hudV2TypedDeclaration">
     <label htmlFor="hudV2Declaration">Type your Shahada in {language==="ar"?"Arabic":"English"}</label>
     <textarea id="hudV2Declaration" rows={3} dir={language==="ar"?"rtl":"ltr"} lang={language} maxLength={850} value={typedDeclaration} onChange={e=>setTypedDeclaration(e.target.value)} autoComplete="off" spellCheck={false}/>
     <small>{hasShahada(typedDeclaration)?"Both declaration clauses detected. Personally affirm below to continue.":"Type both clauses of the declaration."}</small>
     <details><summary>Read the declaration</summary><p dir="auto" lang={language}>{language==="ar"?SHAHADA_ARABIC:SHAHADA_ENGLISH}</p></details>
     <label className="hudV2Check"><input type="checkbox" checked={manual} onChange={e=>setManual(e.target.checked)}/> I sincerely affirm this Shahada myself.</label>
     {accountTerms}
     <div className="hudV2HelpActions"><button type="button" onClick={back}>← Back</button><button type="button" className="isPrimary" disabled={!manual||!terms||!hasShahada(typedDeclaration)||saved.current||historyChoice==="unknown"} onClick={completeManual}>Continue →</button></div>
    </div>}
    {(state==="ready"||state==="unavailable")&&<p id={privacyNoteId} className="hudV2PrivacyNote">Your browser may use its speech-recognition service to process your voice. If the Shahada is recognized, we save the recording in the private Shahada vault. You can choose a written affirmation in Help without recording.</p>}
    {(state==="ready"||state==="unavailable")&&accountTerms}
    <div className="hudV2ShahadaActions">
     {(state==="ready"||state==="unavailable")&&<button type="button" className="hudV2Primary" aria-describedby={privacyNoteId} disabled={!terms||historyChoice==="unknown"} onClick={()=>void begin()}>{retryMic?"Restart microphone":"Start recording"}</button>}
     {state==="permission"&&<button type="button" className="hudV2QuietButton" onClick={()=>{stop(false);setState("ready");setMessage("Microphone request cancelled. Tap Start when you're ready.");}}>Cancel microphone request</button>}
     {state==="listening"&&<><button type="button" className="hudV2QuietButton" onClick={()=>{stop(false);stopGuidance();setState("ready");setMessage("Recording paused. Tap Start when you're ready.");}}>Pause</button><button type="button" className="hudV2QuietButton" onClick={()=>{stop(false);stopGuidance();void begin()}}>Restart microphone</button></>}
     {(state==="ready"||state==="unavailable"||state==="listening"||state==="permission")&&<button type="button" className="hudV2QuietButton" onClick={openTyping}>Type declaration</button>}
     <button type="button" className="hudV2QuietButton" onClick={openHelp} disabled={state==="checking"||state==="saving"||state==="recognized"||state==="complete"}>Help</button>
     <button type="button" className="hudV2QuietButton" aria-label={muted?"Unmute HudHud guidance":"Mute HudHud guidance"} aria-pressed={muted}
       onClick={()=>{const next=!muted;mutedRef.current=next;setMuted(next);stopGuidance()}}>{muted?"Unmute":"Mute"}</button>
    </div>
    </>}
   {state!=="checking"&&state!=="help"&&state!=="recognized"&&state!=="complete"&&state!=="saving"&&<div className="hudV2Language" aria-label="Language preference">
     <button type="button" aria-pressed={language==="ar"} onClick={()=>{stop(false);stopGuidance();setLanguage("ar");setState("ready");setMessage("");setTranscript("");setTypedDeclaration("");setManual(false)}}>العربية</button>
     <button type="button" aria-pressed={language==="en"} onClick={()=>{stop(false);stopGuidance();setLanguage("en");setState("ready");setMessage("");setTranscript("");setTypedDeclaration("");setManual(false)}}>English</button>
    </div>}
   </>}
  </div>
  {embedded&&<button type="button" className="hudV2ShahadaExit" onClick={exit} aria-label="Close Shahada">✕</button>}
 </section>;
}
