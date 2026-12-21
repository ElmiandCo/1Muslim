"use client";
import {useCallback,useEffect,useId,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "../../utils/supabase/client";
import HudHudShahadaGuide from "./HudHudShahadaGuide";
import {HUDHUD_SHAHADA_QUESTION_LIMIT,hudHudShahadaQuickAnswer} from "../lib/hudhud-shahada-quick-guidance";
import {hasShahada,SHAHADA_ARABIC,SHAHADA_ENGLISH,type ShahadaLanguage} from "../lib/shahada-recognition";
import {createShahadaCaptureAttempts} from "../lib/shahada-capture-attempts";
import "./hudhud-shahada-v2.css";

type WebRecognition={
 lang:string;continuous:boolean;interimResults:boolean;
 start:()=>void;stop:()=>void;abort:()=>void;
 onresult:((event:{results:ArrayLike<{0:{transcript:string}}>} )=>void)|null;
 onerror:((event:{error:string})=>void)|null;
 onend:(()=>void)|null;
};
type Status="checking"|"ready"|"permission"|"listening"|"recognized"|"saving"|"help"|"unavailable"|"complete";
type Props={embedded?:boolean;returnTo?:string;onComplete?:()=>void;onExit?:()=>void};
function safeDestination(value:string){
 return value.startsWith("/")&&!value.startsWith("//")&&!value.startsWith("/\\")&&!value.includes("://")&&!value.startsWith("/auth")?value:"/search";
}
export default function HudHudShahadaV2({embedded=false,returnTo="/search",onComplete,onExit}:Props){
 const router=useRouter();
 const [state,setState]=useState<Status>("checking");
 const [language,setLanguage]=useState<ShahadaLanguage>("ar");
 const [message,setMessage]=useState("");
 const [heardSpeech,setHeardSpeech]=useState(false);
 const privacyNoteId=useId();
 const [muted,setMuted]=useState(false);
 const mutedRef=useRef(false);
 const [helpQuestion,setHelpQuestion]=useState("");
 const [helpAnswer,setHelpAnswer]=useState("");
 const [seconds,setSeconds]=useState(60);
 const [manual,setManual]=useState(false);
 const [terms,setTerms]=useState(false);
 const [heardError,setHeardError]=useState(false);
 const [speaking,setSpeaking]=useState(false);
 const attempts=useRef(createShahadaCaptureAttempts());
 const session=useRef<{token:number;stream:MediaStream;recorder:MediaRecorder;recognition:WebRecognition|null;chunks:BlobPart[]}|null>(null);
 const active=useRef(false),done=useRef(false),startedAt=useRef(0);
 const timer=useRef<ReturnType<typeof setInterval>|null>(null);
 const reminders=useRef<Array<ReturnType<typeof setTimeout>>>([]);
 const saved=useRef(false),mounted=useRef(true),userId=useRef("");
 const guidanceEpoch=useRef(0);
 const stopGuidance=useCallback(()=>{
  // Invalidate queued callbacks BEFORE cancel; a browser may deliver them late.
  guidanceEpoch.current++;
  try{window.speechSynthesis?.cancel()}catch{}
  if(mounted.current)setSpeaking(false);
 },[]);
 const guide=useCallback((sentence:string)=>{
  if(mutedRef.current||document.hidden||!("speechSynthesis" in window))return;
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
  if(!accept){attempts.current.cancel();session.current=null}
  active.current=false;resetTimers();stopGuidance();
  if(mounted.current)setHeardSpeech(false);
  if(!s)return;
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
   if(mounted.current){setState("unavailable");setMessage("Couldn't finish the recording. Tap Start to retry.")}
  };
  if(accept)reminders.current.push(setTimeout(failAccepted,3000));
  if(s.recorder.state!=="inactive"){try{s.recorder.stop()}catch{if(accept)failAccepted()}}
  else if(accept)failAccepted();
  s.stream.getTracks().forEach(t=>t.stop());
 },[stopGuidance]);
 const finalize=useCallback(async(method:"speech-recognition-semantic-match"|"self-attested-checkbox",clip?:Blob)=>{
  if(saved.current)return;saved.current=true;setState("saving");setMessage("Saving your Shahada securely…");
  const db=createClient();
  try{
   const {data:{user},error:userError}=await db.auth.getUser();
   if(userError||!user||user.id!==userId.current)throw Error("Your session needs to be refreshed. Sign in and try again.");
   let path:string|null=null;
   if(method==="speech-recognition-semantic-match"){
    if(!clip?.size)throw Error("We couldn't capture your audio. Please try again.");
    const ext=clip.type.includes("mp4")?"m4a":clip.type.includes("wav")?"wav":"webm";
    path=user.id+"/shahada-"+Date.now()+"."+ext;
    const {error}=await db.storage.from("shahada-safe-vault").upload(path,clip,{upsert:false,contentType:clip.type||"audio/webm"});
    if(error)throw Error("Recording couldn't be securely saved. Please try again.");
   }
   const record:Record<string,string|null>={
    shahada_verified_at:new Date().toISOString(),shahada_verification_method:method,
    shahada_language:language
   };
   if(path){record.shahada_audio_path=path;record.shahada_audio_recorded_at=new Date().toISOString()}
   const {error:updateError}=await db.from("profiles").update(record).eq("id",user.id);
   if(updateError){
    if(path)await db.storage.from("shahada-safe-vault").remove([path]);
    throw Error("Couldn't complete your verification. Please try again.");
   }
   // Never strand a verified member on an unrelated badge-service failure.
   try{await db.rpc("award_profile_badge",{p_badge_key:"shahadah",p_badge_name:"Shahada Verified",p_description:"Completed Shahada verification during onboarding."})}catch{}
   if(!mounted.current)return;
   setState("complete");setMessage("Shahada step saved");
   try{sessionStorage.setItem("1muslim:shahada-welcome","yes")}catch{}
   window.dispatchEvent(new Event("1muslim:profile-saved"));
   window.setTimeout(()=>{
    if(!mounted.current)return;
    if(onComplete){onComplete();return}
    let next=returnTo;
    try{next=sessionStorage.getItem("1muslim:auth-return")||returnTo;sessionStorage.removeItem("1muslim:auth-return")}catch{}
    router.replace(safeDestination(next));
   },600);
  }catch(e){
   if(!mounted.current)return;
   saved.current=false;setMessage(e instanceof Error?e.message:"Couldn't save your Shahada. Please retry.");
   setState("unavailable");
  }
 },[language,onComplete,returnTo,router]);
 const finalizeRef=useRef(finalize);finalizeRef.current=finalize;
 useEffect(()=>{
  mounted.current=true;let activeComponent=true;
  (async()=>{
   const db=createClient();const {data:{user}}=await db.auth.getUser();
   if(!activeComponent)return;
   if(!user){setState("unavailable");setMessage("Please sign in before Shahada verification.");return}
   userId.current=user.id;
   const {data:profile}=await db.from("profiles").select("shahada_verified_at").eq("id",user.id).maybeSingle();
   if(!activeComponent)return;
   if(profile?.shahada_verified_at){setState("complete");setMessage("You're already verified.");
    window.setTimeout(()=>{if(!mounted.current)return;if(onComplete)onComplete();else router.replace(safeDestination(returnTo))},420);
    return;
   }
   setState("ready");
   // A fresh user gesture is required before opening the microphone.
   setMessage("Tap Start recording when you're ready.");
  })().catch(()=>{if(activeComponent){setState("unavailable");setMessage("We couldn't prepare HudHud. Please refresh or retry.")}});
  const visibility=()=>{
   if(!document.hidden)return;
   // Help/sample speech must also stop on background, even without a mic.
   stopGuidance();
   if(!attempts.current.capturing())return;
   stop(false);setState("ready");setMessage("Recording stopped while you were away. Tap Start to retry.");
  };
  document.addEventListener("visibilitychange",visibility);
  return()=>{
   activeComponent=false;mounted.current=false;
   document.removeEventListener("visibilitychange",visibility);
   stop(false);resetTimers();
  };
 // The session initializer must run once; language changes restart by choice.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 const begin=useCallback(async()=>{
  if(active.current||saved.current||!userId.current||!mounted.current||document.hidden)return;
  const token=attempts.current.begin();if(token===null)return;
  stopGuidance();setHeardError(false);setHeardSpeech(false);setSeconds(60);setState("permission");setMessage("");
  const navigatorMedia=navigator.mediaDevices;
  const w=window as Window&{SpeechRecognition?:new()=>WebRecognition;webkitSpeechRecognition?:new()=>WebRecognition};
  const Voice=w.SpeechRecognition||w.webkitSpeechRecognition;
  if(!navigatorMedia?.getUserMedia||typeof MediaRecorder==="undefined"||!Voice){
   attempts.current.cancel();setState("unavailable");setMessage("Speech recognition or recording is unavailable here. Tap Help for a written declaration.");return;
  }
  let granted:MediaStream|null=null;
  try{
   const stream=await navigatorMedia.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   granted=stream;
   if(!mounted.current||!attempts.current.owns(token)){stream.getTracks().forEach(t=>t.stop());return}
   if(document.hidden){stream.getTracks().forEach(t=>t.stop());stop(false);setState("ready");setMessage("Recording stopped while you were away. Tap Start to retry.");return}
   const mime=["audio/mp4","audio/webm;codecs=opus","audio/webm"].find(x=>MediaRecorder.isTypeSupported(x));
   const recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
   const s={token,stream,recorder,recognition:null as WebRecognition|null,chunks:[] as BlobPart[]};
   session.current=s;active.current=true;done.current=false;startedAt.current=Date.now();
   recorder.ondataavailable=e=>{if(session.current===s&&e.data.size)s.chunks.push(e.data)};
   const failCapture=()=>{
    if(!attempts.current.owns(token)||session.current!==s)return;
    stop(false);setState("unavailable");setMessage("Recording was interrupted. Tap Start to retry or Help for a written declaration.");
   };
   recorder.onerror=failCapture;
   recorder.onstop=()=>{
    s.stream.getTracks().forEach(t=>t.stop());
    if(attempts.current.consume(token)){
     resetTimers();
     if(session.current===s)session.current=null;
     if(mounted.current){
      const blob=new Blob(s.chunks,{type:recorder.mimeType||mime||"audio/webm"});
      s.chunks.length=0;
      void finalizeRef.current("speech-recognition-semantic-match",blob);
     }
    }else if(attempts.current.owns(token)){
     failCapture();
    }
   };
   recorder.start(250);
   setState("listening");setMessage("");
   let heardAnySpeech=false;
   {
    const recognizer=new Voice();s.recognition=recognizer;
    let previousText="",currentText="";
    let nudgeSent=false,nudgeTimer:ReturnType<typeof setTimeout>|null=null;
    recognizer.lang=language==="ar"?"ar-SA":"en-US";recognizer.continuous=true;recognizer.interimResults=true;
    recognizer.onresult=event=>{
     if(!active.current||session.current!==s)return;
     const parts=[];for(let i=0;i<event.results.length;i++)parts.push(event.results[i][0]?.transcript||"");
     currentText=parts.join(" ").trim();
     const value=[previousText,currentText].filter(Boolean).join(" ").slice(-850);
     if(value&&!heardAnySpeech){heardAnySpeech=true;setHeardSpeech(true)}
     if(nudgeTimer)clearTimeout(nudgeTimer);
     // A single fast, friendly response after a genuine pause, never a
     // repetitive loop and never reciting the declaration into the mic.
     if(value&&!nudgeSent&&Date.now()-startedAt.current>4000){
      nudgeTimer=setTimeout(()=>{
       if(active.current&&attempts.current.owns(token)&&!done.current){nudgeSent=true;guide("I'm here. You can say the full Shahada whenever you're ready.")}
      },1700);
      reminders.current.push(nudgeTimer);
     }
     if(hasShahada(value)&&!done.current){
      done.current=true;setState("recognized");setMessage("Shahada recognized");
      stop(true);
     }
    };
    recognizer.onerror=e=>{
     if(!attempts.current.owns(token)||session.current!==s)return;
     if(["not-allowed","service-not-allowed","audio-capture"].includes(e.error)){
      stop(false);setState("unavailable");setHeardError(true);setMessage("Speech recognition isn't available. Tap Start to retry or Help for a written declaration.");
     }
    };
    recognizer.onend=()=>{
     if(currentText){previousText=[previousText,currentText].filter(Boolean).join(" ").slice(-850);currentText="";}
     if(!active.current||session.current!==s||done.current)return;
     reminders.current.push(setTimeout(()=>{if(active.current&&session.current===s&&attempts.current.owns(token))try{recognizer.start()}catch{failCapture()}},180));
    };
    try{recognizer.start()}catch{failCapture();return}
   }
   timer.current=setInterval(()=>{
    if(!active.current||!attempts.current.owns(token))return;
    const elapsed=Math.floor((Date.now()-startedAt.current)/1000);
    setSeconds(Math.max(0,60-elapsed));
    if(elapsed>=60&&!done.current){
     done.current=true;stop(false);setState("ready");setMessage("You can try again whenever you’re ready. Tap Start to begin again.");
    }
   },300);
   reminders.current.push(setTimeout(()=>{
    if(active.current&&attempts.current.owns(token)&&!done.current)guide("As-salamu alaykum. I’m HudHud. The microphone is recording. You may begin your Shahada.");
   },950));
   reminders.current.push(setTimeout(()=>{
    if(active.current&&attempts.current.owns(token)&&!done.current&&!heardAnySpeech){setMessage("Take your time. I’m listening. Say your Shahada whenever you’re ready.");guide("Take your time. I’m listening. Say your Shahada when you’re ready.");}
   },30000));
  }catch(e){
   granted?.getTracks().forEach(track=>track.stop());
   if(!mounted.current||!attempts.current.owns(token))return;
   stop(false);setState("unavailable");
   const permission=e instanceof DOMException&&["NotAllowedError","PermissionDeniedError"].includes(e.name);
   setMessage(permission?"Allow microphone access in your browser, then tap Start to try again. You can also use Help.":"The microphone isn’t ready. Tap Start to retry or open Help.");
  }
 },[guide,language,stop,stopGuidance]);
 const openHelp=()=>{
  // Explicitly stop capture before accepting a procedural question.
  stop(false);stopGuidance();setState("help");setManual(false);setTerms(false);setMessage("");
  setHelpQuestion("");setHelpAnswer("");
 };
 const back=()=>{stopGuidance();setState("ready");setMessage("");setManual(false);setTerms(false)};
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
  if(!manual||!terms)return;
  stop(false);stopGuidance();void finalizeRef.current("self-attested-checkbox");
 };
 const exit=()=>{
  stop(false);stopGuidance();
  if(onExit){onExit();return}
  let next=returnTo;
  try{next=sessionStorage.getItem("1muslim:auth-return")||returnTo}catch{}
  router.replace(safeDestination(next));
 };
 return <section className={"hudV2Shahada "+(embedded?"isEmbedded":"")} aria-label="HudHud Shahada">
  {!embedded&&<header className="hudV2Brand"><button type="button" onClick={exit} aria-label="Back to 1Muslim Search Home">1Muslim<span>.live</span></button></header>}
  <div className="hudV2ShahadaBody">
   <h1>Shahada</h1>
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
     <label className="hudV2Check"><input type="checkbox" checked={terms} onChange={e=>setTerms(e.target.checked)}/> I agree to the <a href="/terms" target="_blank" rel="noopener noreferrer">community terms</a>.</label>
     <div className="hudV2HelpActions"><button onClick={back} type="button">← Back</button><button className="isPrimary" disabled={!manual||!terms||saved.current} onClick={completeManual} type="button">Continue →</button></div>
    </div>:<>
    <HudHudShahadaGuide
      state={state} seconds={seconds} heardSpeech={heardSpeech}
      message={state==="listening"&&!heardError&&!message?"":message}
    />
    {heardError&&state==="listening"&&<small className="hudV2Gentle">Your browser cannot recognize speech right now. Help offers another way.</small>}
    {(state==="ready"||state==="unavailable")&&<p id={privacyNoteId} className="hudV2PrivacyNote">Your browser may use its speech-recognition service to process your voice. If the Shahada is recognized, we save the recording in the private Shahada vault. You can choose a written affirmation in Help without recording.</p>}
    <div className="hudV2ShahadaActions">
     {(state==="ready"||state==="unavailable")&&<button type="button" className="hudV2Primary" aria-describedby={privacyNoteId} onClick={()=>void begin()}>Start recording</button>}
     {state==="permission"&&<button type="button" className="hudV2QuietButton" onClick={()=>{stop(false);setState("ready");setMessage("Microphone request cancelled. Tap Start when you're ready.");}}>Cancel microphone request</button>}
     {state==="listening"&&<><button type="button" className="hudV2QuietButton" onClick={()=>{stop(false);stopGuidance();setState("ready");setMessage("Recording paused. Tap Start when you're ready.");}}>Pause</button><button type="button" className="hudV2QuietButton" onClick={()=>{stop(false);stopGuidance();void begin()}}>Restart mic</button></>}
     <button type="button" className="hudV2QuietButton" onClick={openHelp} disabled={state==="checking"||state==="saving"||state==="recognized"||state==="complete"}>Help</button>
     <button type="button" className="hudV2QuietButton" aria-label={muted?"Unmute HudHud guidance":"Mute HudHud guidance"} aria-pressed={muted}
       onClick={()=>{const next=!muted;mutedRef.current=next;setMuted(next);stopGuidance()}}>{muted?"Unmute":"Mute"}</button>
    </div>
    </>}
   {state!=="checking"&&state!=="help"&&state!=="recognized"&&state!=="complete"&&state!=="saving"&&<div className="hudV2Language" aria-label="Language preference">
     <button type="button" aria-pressed={language==="ar"} onClick={()=>{stop(false);stopGuidance();setLanguage("ar");setState("ready")}}>العربية</button>
     <button type="button" aria-pressed={language==="en"} onClick={()=>{stop(false);stopGuidance();setLanguage("en");setState("ready")}}>English</button>
    </div>}
  </div>
  {embedded&&<button type="button" className="hudV2ShahadaExit" onClick={exit} aria-label="Close Shahada">✕</button>}
 </section>;
}
