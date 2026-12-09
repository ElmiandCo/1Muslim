"use client";
import {useState} from "react";
import {SALAH_STEPS} from "../components/PrayerEducationData";
import {PositionIllustration} from "../components/PrayerVisuals";
import PrayerAudioPlayer from "../components/PrayerAudioPlayer";

export function resolveSalahRequest(text:string):string[]|null {
 const q=text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[ʿʾ’']/g,"");
 if(!/\b(pray|prayer|salah|salat|takbir|qiyam|ruku|sujud|sujood|jalsah|tashahhud|taslim|itidal|salawat)\b/.test(q))return null;
 if(!/\b(how|teach|show|learn|practice|what|guide|perform|say|steps|positions)\b/.test(q))return null;
 if(/\b(times?|when|location|nearest|why|history|missed|valid|ruling)\b/.test(q))return null;
 const matches:[RegExp,string][]=[[/\b(takbir|opening)\b/,"takbir"],[/\b(qiyam|standing|fatiha)\b/,"qiyam"],[/\b(ruku|bowing|bow)\b/,"ruku"],[/\b(sujud|sujood|prostration|prostrate)\b/,"sujud"],[/\b(jalsah|between prostrations)\b/,"jalsah"],[/\b(tashahhud|testimony)\b/,"tashahhud"],[/\b(taslim|salam)\b/,"salam"],[/\b(itidal|rise from bowing)\b/,"rise"],[/\b(salawat)\b/,"salawat"]];
 const specific=matches.filter(([pattern])=>pattern.test(q)).map(([,id])=>id);
 if(specific.length)return specific;
 return /\b(how to pray|how do i pray|teach me (?:how to )?pray|learn (?:how to )?pray|(?:learn|teach|guide|show|practice|perform)\b.*\b(?:salah|salat|prayer)|prayer (?:steps|positions))\b/.test(q)?SALAH_STEPS.map(s=>s.id):null;
}

export default function HudHudGuidedSalah({stepIds,onClose}:{stepIds:string[];onClose:()=>void}){
 const steps=stepIds.flatMap(id=>SALAH_STEPS.filter(s=>s.id===id));
 const [index,setIndex]=useState(0);
 const [started,setStarted]=useState(steps.length===1);
 const step=steps[Math.min(index,steps.length-1)];
 if(!step)return null;
 return <section aria-label="HudHud guided Salah" style={{background:"#f8f2e6",color:"#173e35",borderRadius:24,padding:16,display:"grid",gap:10,overflow:"auto",maxHeight:"100%"}}>
 <header style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><strong>Guided Salah · {index+1}/{steps.length}</strong><button type="button" onClick={onClose} aria-label="Close prayer lesson">×</button></header>
 <progress aria-label="Lesson progress" value={index+1} max={steps.length} style={{width:"100%"}}/>
 {!started?<><h2>How to Pray Step by Step</h2><div style={{maxWidth:150,margin:"auto"}}><PositionIllustration stage="stand" stepId="takbir"/></div><button type="button" onClick={()=>setStarted(true)}>Start Prayer Lesson →</button></>:<>
 <h2>{step.title}</h2>
 {step.stage!=="rise"&&step.id!=="jalsah"&&<div style={{maxWidth:140,margin:"auto"}}><PositionIllustration stage={step.stage} stepId={step.id}/></div>}
 <p>{step.instructions}</p>{step.repeat&&<p>{step.repeat}</p>}
 <div dir="rtl" lang="ar" style={{fontSize:26,lineHeight:1.9}}>{step.arabic}</div>
 <p>{step.transliteration}</p><p>{step.meaning}</p>
 <PrayerAudioPlayer key={step.id} step={step}/>
 {step.source&&<a href={step.source} target="_blank" rel="noreferrer">View source ↗</a>}
 </>}
 <nav aria-label="Prayer lesson steps" style={{display:"flex",gap:8,overflowX:"auto"}}>{steps.map((s,i)=><button key={s.id} type="button" aria-pressed={index===i} onClick={()=>{setIndex(i);setStarted(true)}}>{i+1}. {s.term}</button>)}</nav>
 {started&&<div style={{display:"flex",justifyContent:"space-between"}}><button type="button" disabled={index===0} onClick={()=>setIndex(i=>i-1)}>Previous</button><button type="button" onClick={()=>index+1<steps.length?setIndex(i=>i+1):onClose()}>{index+1<steps.length?"Next step →":"Finish"}</button></div>}
 <small>Educational guide based on widely practiced Sunni forms; details may vary among recognized schools.</small>
 </section>;
}
