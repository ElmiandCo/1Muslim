"use client";

import Link from "next/link";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {createHudHudAiVoicePlayer} from "../lib/hudhud-ai-voice-player";
import {hudHudVoiceEnabled} from "../lib/hudhud-voice-preference";
import "./hudhud-image-studio.css";

export type HudHudCreatedImage={src:string;title:string;prompt:string;transparent:boolean};
type Props={request:string;onClose:()=>void;onCreated:(image:HudHudCreatedImage)=>void};

const narration=[
 "Before we create, a reminder from the Prophet, peace be upon him: Sahih al-Bukhari 5950 records that image makers are among those facing the severest punishment on the Day of Resurrection. Scholars differ over digital artwork. HudHud prefers abstract designs, back-facing figures and obscured eyes.",
 "If you still wish to continue, please enter your name and acknowledge responsibility for your instructions and your use of the image. One Muslim continues to follow its own safety rules. This is a one-time acknowledgement."
];

export function HudHudCreatedImageCard({image,onRefine}:{image:HudHudCreatedImage;onRefine:()=>void}){
 return <section className="hgiResult" aria-label="HudHud generated PNG presentation">
  <div className="hgiResultVisual"><img src={image.src} alt={"Custom artwork generated for: "+image.title}/></div>
  <div className="hgiResultInfo">
   <span>HUDHUD · CREATED FOR YOU</span>
   <strong>{image.title}</strong>
   <div><a href={image.src} download="hudhud-design.png" className="hgiDownload" aria-label="Download generated PNG">↓ Download PNG</a>
    <button type="button" onClick={onRefine}>Refine</button></div>
  </div>
 </section>;
}

export default function HudHudImageStudio({request,onClose,onCreated}:Props){
 const [stage,setStage]=useState<"checking"|"signin"|"warning"|"sign"|"working"|"ready"|"failed">("checking");
 const [name,setName]=useState("");
 const [checked,setChecked]=useState(false);
 const [error,setError]=useState("");
 const [prompt,setPrompt]=useState(request);
 const [transparent,setTransparent]=useState(/\b(?:transparent|no background|remove (?:the )?background|clear background)\b/i.test(request));
 const [result,setResult]=useState<HudHudCreatedImage|null>(null);
 const [isSpeaking,setIsSpeaking]=useState(false);
 const [saving,setSaving]=useState(false);
 const [slide,setSlide]=useState(0);
 const player=useRef<ReturnType<typeof createHudHudAiVoicePlayer>|null>(null);
 const ctrl=useRef<AbortController|null>(null);
 const alive=useRef(true);
 const onCreatedRef=useRef(onCreated);onCreatedRef.current=onCreated;
 const initialPrompt=useRef(request);

 const speak=(index:number)=>{
  if(!hudHudVoiceEnabled())return;
  const engine=player.current||(player.current=createHudHudAiVoicePlayer());
  engine.prime();engine.stop();
  setIsSpeaking(true);
  void engine.play(narration[index],()=>setIsSpeaking(true)).then(()=>{if(alive.current)setIsSpeaking(false)})
   .catch(()=>{if(alive.current)setIsSpeaking(false)});
 };
 const generate=async(text:string,alpha:boolean)=>{
  if(!text.trim()||!alive.current)return;
  ctrl.current?.abort();const controller=new AbortController();ctrl.current=controller;
  player.current?.stop();setIsSpeaking(false);setError("");setStage("working");setResult(null);
  try{
   const response=await fetch("/api/hudhud/image-generate",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({prompt:text.trim(),transparent:alpha}),
    signal:controller.signal,cache:"no-store"
   });
   const data=await response.json() as {ok?:boolean;image?:string;error?:string;title?:string};
   if(!response.ok||!data.ok||!data.image?.startsWith("data:image/png;base64,"))
    throw Error(data.error||"No image was generated.");
   if(!alive.current||controller.signal.aborted)return;
   const item:HudHudCreatedImage={src:data.image,title:data.title||text.trim().slice(0,100),prompt:text.trim(),transparent:alpha};
   setResult(item);setStage("ready");onCreatedRef.current(item);
  }catch(err){
   if(!alive.current||controller.signal.aborted)return;
   setError(err instanceof Error?err.message:"The image is unavailable.");
   setStage("failed");
  }
 };
 useEffect(()=>{
  alive.current=true;
  const controller=new AbortController();
  void fetch("/api/hudhud/image-consent",{cache:"no-store",signal:controller.signal})
   .then(async response=>{
    const data=await response.json() as {signedIn?:boolean;accepted?:boolean;name?:string;error?:string};
    if(!response.ok)throw Error(data.error||"Could not check consent.");
    if(!alive.current||controller.signal.aborted)return;
    setName(data.name||"");
    if(!data.signedIn){setStage("signin");return}
    if(data.accepted){void generate(initialPrompt.current,/\b(?:transparent|no background|remove (?:the )?background|clear background)\b/i.test(initialPrompt.current));return}
    setStage("warning");
    // A real request triggers this; on restrictive mobile browsers the
    // visible Hear button remains available rather than faking narration.
    if(hudHudVoiceEnabled())window.setTimeout(()=>{if(alive.current)speak(0)},180);
   }).catch(err=>{if(alive.current&&!controller.signal.aborted){setError(err instanceof Error?err.message:"Image advisory unavailable.");setStage("checking")}});
  return()=>{alive.current=false;controller.abort();ctrl.current?.abort();player.current?.dispose();player.current=null};
 // The studio is mounted once per user request.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 const accept=async(event:FormEvent)=>{
  event.preventDefault();
  if(!checked||name.trim().length<2){setError("Enter your name and check the acknowledgement.");return}
  setSaving(true);setError("");
  try{
   const response=await fetch("/api/hudhud/image-consent",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({name:name.trim(),accepted:true}),cache:"no-store"
   });
   const data=await response.json() as {accepted?:boolean;error?:string};
   if(!response.ok||!data.accepted)throw Error(data.error||"Could not save your acknowledgement.");
   if(alive.current)void generate(prompt,transparent);
  }catch(err){setError(err instanceof Error?err.message:"Could not save consent.");}
  finally{if(alive.current)setSaving(false)}
 };
 const close=()=>{ctrl.current?.abort();player.current?.stop();onClose()};
 const retry=(event:FormEvent)=>{event.preventDefault();void generate(prompt,transparent)};
 return <div className="hgiShade" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)close()}}>
  <section className="hgiPanel" role="dialog" aria-modal="true" aria-label="HudHud image studio" aria-describedby="hgiDescription">
   <header className="hgiHeader"><span>HUDHUD <i>CREATIVE STUDIO</i></span><button type="button" onClick={close} aria-label="Close image studio">×</button></header>
   {stage==="checking"&&<p className="hgiWait" role="status">Checking your image advisory… {error}</p>}
   {stage==="signin"&&<div className="hgiContent"><span className="hgiEyebrow">ONE MUSLIM · IMAGE CREATION</span><h2>Make something beautiful.</h2><p id="hgiDescription">Sign in to create, refine and download PNG images using HudHud.</p><Link className="hgiPrimary" href="/auth?next=%2Fhudhud&login=1">Sign in →</Link></div>}
   {stage==="warning"&&<div className="hgiContent"><span className="hgiEyebrow">1 / 2 · A GENTLE REMINDER</span><h2>Before we create…</h2><p id="hgiDescription">The Prophet ﷺ warned that those receiving the severest punishment on the Day of Resurrection include image-makers. <a href="https://sunnah.com/bukhari:5950" target="_blank" rel="noreferrer">Sahih al-Bukhari 5950 ↗</a></p>
    <p>Scholars differ on digital imagery. HudHud prefers abstract logos, landscapes, back-facing characters or obscured eyes. We do not depict Allah or the prophets.</p>
    <div className="hgiAdvisoryActions"><button type="button" onClick={()=>speak(0)}>{isSpeaking?"↻ Replay reminder":"▶ Hear HudHud"}</button><button className="hgiPrimary" type="button" onClick={()=>{player.current?.stop();setStage("sign");setSlide(1);speak(1)}}>Continue →</button><button type="button" className="hgiQuiet" onClick={()=>{player.current?.stop();setStage("sign");setSlide(1)}}>Skip explanation</button></div>
   </div>}
   {stage==="sign"&&<form className="hgiContent" onSubmit={accept}><span className="hgiEyebrow">{slide?"2 / 2 · YOUR CHOICE":"YOUR ACKNOWLEDGEMENT"}</span><h2>One time, {name.trim().split(" ")[0]||"friend"}.</h2>
    <p id="hgiDescription">I understand HudHud's Islamic image-making advisory and take responsibility for my request and use of the result. 1Muslim remains responsible for its own platform safeguards.</p>
    <label className="hgiNameLabel" htmlFor="hgiSignature">Your name</label><input id="hgiSignature" value={name} onChange={event=>setName(event.target.value)} maxLength={90} autoComplete="name" required placeholder="Enter your name"/>
    <label className="hgiCheck"><input type="checkbox" checked={checked} onChange={event=>setChecked(event.target.checked)} required/><span>I understand and agree to continue creating images.</span></label>
    <small className="hgiFinePrint">A one-time, named acknowledgement is saved to your account with its date. No purchase, subscription, or promise of legal immunity. You may close this screen without creating an image.</small>
    <div className="hgiAdvisoryActions"><button type="button" onClick={()=>speak(1)}>▶ Hear</button><button type="submit" className="hgiPrimary" disabled={!checked||saving||name.trim().length<2}>{saving?"Saving…":"Agree & create →"}</button></div>
    {error&&<p className="hgiError" role="alert">{error}</p>}
   </form>}
   {stage==="failed"&&<div className="hgiContent"><span className="hgiEyebrow">IMAGE STUDIO</span><h2>Let’s try that again.</h2><p id="hgiDescription">{error||"Image generation is temporarily unavailable."}</p><form onSubmit={retry} className="hgiRefine"><label htmlFor="hgiRetryPrompt">Your image request</label><textarea id="hgiRetryPrompt" value={prompt} rows={2} maxLength={600} onChange={event=>setPrompt(event.target.value)}/><label className="hgiCheck"><input type="checkbox" checked={transparent} onChange={event=>setTransparent(event.target.checked)}/><span>Transparent PNG background</span></label><button type="submit">Try again ↗</button></form></div>}
   {stage==="working"&&<div className="hgiContent"><span className="hgiEyebrow">HUDHUD IS CREATING</span><h2>Making your image…</h2><p id="hgiDescription">Your request is being illustrated. You can close this whenever you like.</p><div className="hgiLoader" aria-hidden="true"/><button type="button" className="hgiQuiet" onClick={close}>Cancel</button></div>}
   {stage==="ready"&&result&&<div className="hgiContent hgiPreview"><span className="hgiEyebrow">YOUR PNG IS READY</span><div className="hgiPreviewImage"><img src={result.src} alt={"AI-created "+result.title}/></div><div className="hgiAdvisoryActions"><a className="hgiPrimary" href={result.src} download="hudhud-design.png">↓ Download PNG</a><button type="button" onClick={close}>Done</button></div><form onSubmit={retry} className="hgiRefine"><label htmlFor="hgiRefinement">Make another version</label><textarea id="hgiRefinement" value={prompt} rows={2} maxLength={600} onChange={event=>setPrompt(event.target.value)}/><label className="hgiCheck"><input type="checkbox" checked={transparent} onChange={event=>setTransparent(event.target.checked)}/><span>Transparent PNG background</span></label><button type="submit">Refine ↗</button></form></div>}
  </section>
 </div>;
}
