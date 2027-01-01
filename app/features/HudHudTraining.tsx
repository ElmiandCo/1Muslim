"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {HUDHUD_TRAINING_LESSON_IDS,completedHudHudTrainingLessons,type HudHudTrainingLesson} from "../lib/profile-verification-checklist";
import styles from "./hudhud-training.module.css";

const lessons: {id:HudHudTrainingLesson;title:string;goal:string;command:string;alternative:string;feedback:string;href:string;choices?:string[]}[]=[
 {id:"ask",title:"Start a conversation",goal:"Ask about a subject using natural language.",command:"What is a hoopoe?",alternative:"Tell me about the hoopoe",feedback:"HudHud can answer questions in your own words. Open the assistant to try a real conversation.",href:"/search"},
 {id:"quran",title:"Find a Qur’an verse",goal:"Ask HudHud to find Surah An-Naml, verse 20.",command:"Show me Quran 27:20",alternative:"Open Quran 27:20",feedback:"A verse reference helps HudHud find the passage. Check the Arabic and translation against the source.",href:"/search"},
 {id:"next",title:"Continue your reading",goal:"With a verse already open on Home, ask to move forward one verse.",command:"Next verse",alternative:"Go to the next verse",feedback:"You can continue a reading without repeating the original reference. Try this after opening a verse.",href:"/search"},
 {id:"messages",title:"Navigate to your inbox",goal:"Ask to open your messages. Signing in is required for the real inbox.",command:"Open my messages",alternative:"Show my messages",feedback:"HudHud can help you navigate. Your private messages remain subject to account access rules.",href:"/search"},
 {id:"watch",title:"Discover DeepWatch",goal:"Ask to open the video library.",command:"Open DeepWatch",alternative:"Go to DeepWatch",feedback:"HudHud connects your conversation to other parts of 1Muslim.",href:"/search"},
 {id:"profile",title:"Open your profile",goal:"Ask to open your own member profile.",command:"Open my profile",alternative:"Show my profile",feedback:"After signing in, you can navigate to your profile and use its editing controls.",href:"/search"},
 {id:"discovery",title:"Explore without a filter bubble",goal:"Which view should you choose to explore broad search results instead of tailored recommendations?",command:"All Results",alternative:"All search results",choices:["For You","All Results"],feedback:"Personalize the experience, not your access to information. Broad search is different from optional personalized discovery. Results still depend on sources, permissions and explicit filters.",href:"/search"}
];
const normalize=(value:string)=>value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
type Recognition={lang:string;onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onerror:(()=>void)|null;onend:(()=>void)|null;start:()=>void;stop:()=>void;abort:()=>void};
type RecognitionWindow=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
type Account={id:string;guest:false}|{id:null;guest:true};
const nextLesson=(done:HudHudTrainingLesson[])=>Math.max(0,lessons.findIndex(item=>!done.includes(item.id)));

export default function HudHudTraining(){
 const [account,setAccount]=useState<Account|null>(null);
 const [done,setDone]=useState<HudHudTrainingLesson[]>([]);
 const [index,setIndex]=useState(0);
 const [input,setInput]=useState("");
 const [notice,setNotice]=useState("");
 const [passed,setPassed]=useState(false);
 const [saving,setSaving]=useState(false);
 const [listening,setListening]=useState(false);
 const [voiceAvailable,setVoiceAvailable]=useState(false);
 const [retry,setRetry]=useState(0);
 const recognition=useRef<Recognition|null>(null);
 const accountId=useRef<string|null>(null);
 const operation=useRef(0);
 const lesson=lessons[index];
 useEffect(()=>{
  const db=createClient();let live=true;let revision=0;
  const w=window as RecognitionWindow;setVoiceAvailable(Boolean(w.SpeechRecognition||w.webkitSpeechRecognition));
  const load=async()=>{
   const ticket=++revision;
   try{
    const {data:{user},error}=await db.auth.getUser();
    if(!live||ticket!==revision)return;
    if(error&&error.name!=="AuthSessionMissingError"){setNotice("We couldn’t load your account. Retry before starting.");return;}
    accountId.current=user?.id??null;
    const saved=completedHudHudTrainingLessons(user?.user_metadata);
    setDone(saved);setIndex(nextLesson(saved));setAccount(user?{id:user.id,guest:false}:{id:null,guest:true});
   }catch{if(live&&ticket===revision)setNotice("We couldn’t load your account. Retry before starting.");}
  };
  void load();
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
   if(event==="INITIAL_SESSION"||event==="USER_UPDATED"||event==="TOKEN_REFRESHED")return;
   if((session?.user.id??null)!==accountId.current){
    operation.current++;accountId.current=session?.user.id??null;setSaving(false);
    setAccount(null);setDone([]);setPassed(false);setInput("");setNotice("");
    recognition.current?.abort();recognition.current=null;setListening(false);
    window.setTimeout(()=>{if(live)void load()},0);
   }
  });
  return()=>{live=false;revision++;operation.current++;subscription.unsubscribe();recognition.current?.abort();recognition.current=null;};
 },[retry]);
 function choose(i:number){recognition.current?.abort();recognition.current=null;setListening(false);setIndex(i);setInput("");setNotice("");setPassed(false);}
 async function submit(value:string){
  if(!account||saving||passed)return;
  recognition.current?.abort();recognition.current=null;setListening(false);
  if(![lesson.command,lesson.alternative].some(command=>normalize(command)===normalize(value))){
   setNotice("Not quite. Try the example command or choose the broad search view.");return;
  }
  if(done.includes(lesson.id)){setPassed(true);setNotice(lesson.feedback);return;}
  const next=[...done,lesson.id];
  if(account.guest){setDone(next);setPassed(true);setNotice(lesson.feedback);return;}
  const owner=account.id;const ticket=++operation.current;
  setSaving(true);setNotice("");
  try{
   const db=createClient();const {data:{user},error}=await db.auth.getUser();
   if(error||user?.id!==owner||accountId.current!==owner||ticket!==operation.current)throw new Error("Account changed");
   const merged=Array.from(new Set([...completedHudHudTrainingLessons(user.user_metadata),...next]));
   // Private, self-attested practice progress only. Never use this metadata for authorization, badges or identity.
   const {data,error:saveError}=await db.auth.updateUser({data:{hudhud_training_v1:merged}});
   if(ticket!==operation.current||accountId.current!==owner)return;
   if(saveError||data.user?.id!==owner)throw new Error("Save failed");
   const saved=completedHudHudTrainingLessons(data.user.user_metadata);
   if(!saved.includes(lesson.id))throw new Error("Save incomplete");
   setDone(saved);setPassed(true);setNotice(lesson.feedback);
  }catch{if(ticket===operation.current&&accountId.current===owner)setNotice("Your progress could not be saved. Please try again.");}
  finally{if(ticket===operation.current)setSaving(false);}
 }
 function speak(){
  if(listening){recognition.current?.stop();return;}
  const w=window as RecognitionWindow;const Speech=w.SpeechRecognition||w.webkitSpeechRecognition;
  if(!Speech){setNotice("Voice practice is not supported here. Type or select the command instead.");return;}
  try{
   const recognizer=new Speech();recognizer.lang="en-US";
   recognizer.onresult=event=>{if(recognition.current===recognizer)setInput(event.results[0]?.[0]?.transcript??"");};
   recognizer.onerror=()=>{if(recognition.current===recognizer)setNotice("Voice practice was unavailable. You can still type or tap.");};
   recognizer.onend=()=>{if(recognition.current===recognizer){recognition.current=null;setListening(false);}};
   recognition.current=recognizer;setListening(true);recognizer.start();
  }catch{recognition.current=null;setListening(false);setNotice("Microphone unavailable. Use the typing or tap option.");}
 }
 const complete=done.length===HUDHUD_TRAINING_LESSON_IDS.length;
 return <section className={styles.academy} aria-label="HudHud training">
  <div className={styles.hero}>
   <div className={styles.mark} aria-hidden="true"><span/><span/><img src="/assets/hudhud-logo.PNG" alt=""/></div>
   <div><p className={styles.kicker}>HUDHUD ACADEMY · 01</p><h1>Meet your voice.<br/>Meet HudHud.</h1><p>Learn by doing. Seven short practice missions to help you navigate 1Muslim with confidence.</p></div>
  </div>
  <div className={styles.progress}><div><span>YOUR TRAINING</span><strong>{done.length} / {lessons.length}</strong></div><progress max={lessons.length} value={done.length} aria-label="Training progress"/></div>
  <p className={styles.mode}>Guided practice · Commands are rehearsed here; real actions happen in HudHud. This training does not verify your identity or grant access privileges.</p>
  {!account?<div className={styles.stage} role="status"><p>{notice||"Loading training…"}</p>{notice&&<button onClick={()=>{setNotice("");setRetry(n=>n+1)}}>Retry</button>}</div>:<>
   <div className={styles.steps} aria-label="Training lessons">{lessons.map((item,i)=><button key={item.id} type="button" onClick={()=>choose(i)} disabled={saving} aria-current={i===index?"step":undefined} aria-label={item.title+(done.includes(item.id)?", complete":"")} data-complete={done.includes(item.id)}>{done.includes(item.id)?"✓":String(i+1).padStart(2,"0")}</button>)}</div>
   {complete&&<div className={styles.success} role="status"><strong>{account.guest?"Practice complete":"Training complete"}</strong><p>{account.guest?"Guest practice is not saved to a profile. Sign in to complete the account training step.":"Your private profile training progress is saved."}</p><Link href={account.guest?"/auth?next=%2Ffeatures%2Fhudhud-ai":"/profile?edit=shahada"}>{account.guest?"Sign in":"Return to your profile"} →</Link></div>}
   <div className={styles.stage}>
    <p className={styles.kicker}>MISSION {String(index+1).padStart(2,"0")} · {lesson.id==="discovery"?"DISCOVER":"PRACTICE"}</p>
    <h2>{lesson.title}</h2><p>{lesson.goal}</p>
    {lesson.choices?<div className={styles.choices}>{lesson.choices.map(choice=><button key={choice} type="button" onClick={()=>void submit(choice)} disabled={saving||passed}>{choice}</button>)}</div>:<>
     <p className={styles.example}>“{lesson.command}”</p>
     <form onSubmit={event=>{event.preventDefault();void submit(input)}}>
      <label htmlFor="hudhud-practice-input">Practice the command</label><input id="hudhud-practice-input" placeholder="Type the command…" value={input} onChange={event=>setInput(event.target.value)} disabled={saving||passed} autoComplete="off"/>
      <div className={styles.choices}><button type="submit" disabled={!input.trim()||saving||passed}>Check command</button><button type="button" disabled={saving||passed} onClick={()=>void submit(lesson.command)}>Practice by tapping</button>{voiceAvailable&&<button type="button" disabled={saving||passed} aria-pressed={listening} onClick={speak}>{listening?"Stop microphone":"Practice by voice"}</button>}</div>
     </form>
     {voiceAvailable&&<small>Voice practice uses your browser’s speech recognition only when you activate it. HudHud Academy does not store your recording.</small>}
    </>}
    <p role="status" aria-live="polite" className={styles.feedback}>{saving?"Saving your progress…":notice}</p>
    {passed&&<div className={styles.actions}><Link href={lesson.href} target="_blank" rel="noopener noreferrer">Try in HudHud ↗</Link>{index<lessons.length-1&&<button type="button" onClick={()=>choose(index+1)}>Next mission →</button>}</div>}
   </div>
   {account.guest&&!complete&&<p className={styles.mode}>Guest practice is temporary. <Link href="/auth?next=%2Ffeatures%2Fhudhud-ai">Sign in</Link> to save progress to your profile.</p>}
  </>}
  <div className={styles.promise}><p className={styles.kicker}>OUR SEARCH PHILOSOPHY</p><h2>Personalize the experience, not your access to information.</h2><p>Use broad search to explore beyond your usual interests. Choose personalized recommendations when you want them.</p></div>
 </section>;
}
