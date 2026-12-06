"use client";
import {useState,type FormEvent} from "react";
import Link from "next/link";
import HudHudNanoOrb from "../../components/HudHudNanoOrb";
import ProfileQiblaCompass from "../../components/ProfileQiblaCompass";
import HudHudUserIntentCanvas from "../../search/HudHudUserIntentCanvas";
import HudHudSpectralWaves from "../../components/HudHudSpectralWaves";
import "../../search/hudhud-user-intent-canvas.css";
import "../../search/hudhud-voice-magnetic-upgrade.css";
import "./preview.css";

const palette:Record<string,string>={blue:"#2563eb",green:"#22c55e",red:"#ef4444",purple:"#7c3aed",yellow:"#fde047",orange:"#fb923c",white:"#ffffff",black:"#10131c"};
export default function HudHudNanotechQiblaPreview(){
 const [text,setText]=useState("");
 const [userSpeaking,setUserSpeaking]=useState(false);
 const [hudhudSpeaking,setHudhudSpeaking]=useState(false);
 const [processing,setProcessing]=useState(false);
 const [slide,setSlide]=useState<string|null>(null);
 const [slideColor,setSlideColor]=useState<string|null>(null);
 const [celebrate,setCelebrate]=useState(true);
 const [demoText,setDemoText]=useState("I'm good. Hey, can you tell me a story about cats?");
 const [demoVolume,setDemoVolume]=useState(72);
 const demoPeak=demoVolume/100;
 const onSubmit=(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  const clean=text.trim();
  if(!clean)return;
  const color=Object.keys(palette).find(name=>new RegExp("\\b"+name+"\\b","i").test(clean));
  setUserSpeaking(false);setHudhudSpeaking(false);setProcessing(false);
  setSlide(clean);setSlideColor(color?palette[color]:null);
 };
 const reset=()=>{setText("");setSlide(null);setSlideColor(null);setUserSpeaking(false);setHudhudSpeaking(false);setProcessing(false)};
 return <main className="hqpPage">
  <header className="hqpHeader">
   <Link href="/search" className="hqpLogo">1Muslim<span>.Live</span></Link>
   <span className="hqpVersion">HUDHUD · 3D EXPERIENCE LAB</span>
   <Link href="/search" className="hqpHome">← Search Home</Link>
  </header>
  <section className="hqpIntro">
   <span className="hqpEyebrow">✦ PEARLESCENT ORB · LIQUID-GLASS REFERENCE ✦</span>
   <h1>Meet HudHud <em>in motion.</em></h1>
   <p>A new pearlescent liquid-glass AI orb inspired by the soft cyan, pink, lavender and white reference. No dark planet or sharp orbit wires. While new words arrive, nanotech particles form HudHud’s bird; half a second after the words stop changing, the bird melts gracefully back into the floating orb.</p>
   {celebrate&&<button type="button" className="hqpCelebrate" onClick={()=>setCelebrate(false)} aria-label="Dismiss the celebration announcement">🎉 A new chapter for 1Muslim.Live · ✕</button>}
  </section>
  <section className="hqpStage" aria-label="HudHud nanotech home preview">
   <div className="hqpTopline"><span className="hqpStatus"><i/> HUDHUD VISUAL COMPANION</span><span>FAMILY-FRIENDLY · NO AUTOMATIC MICROPHONE</span></div>
   <form className="hqpSearch" role="search" onSubmit={onSubmit}>
    <label htmlFor="hqpAsk">Search 1Muslim with HudHud</label>
    <div><input id="hqpAsk" value={text} onChange={e=>{setText(e.target.value);if(slide){setSlide(null);setSlideColor(null)}}} placeholder="Ask about a color, a place, or a story…" maxLength={180}/>
     <button type="submit" disabled={!text.trim()} aria-label="Submit preview search">↗</button></div>
   </form>
   <div className="hqpVisual" style={{background:slideColor||"#fff"}}>
    {slide?<div className="hqpSlide" style={{color:slideColor==="#10131c"?"#fff":slideColor?"#10131c":"#173552"}}>
     {slideColor?<><span>IMMERSIVE COLOR PRESENTATION</span><strong>{text.match(/blue|green|red|purple|yellow|orange|white|black/i)?.[0]||"Color"}</strong></>:
      <><span>SEARCH PREVIEW SUBMITTED</span><strong>{slide}</strong><Link href={"/search?q="+encodeURIComponent(slide)}>Open full HudHud results ↗</Link></>}
     </div>:
     <HudHudNanoOrb className="hqpOrb" listening={true} userSpeaking={userSpeaking}
      transcript={userSpeaking?text:""} soundLevel={hudhudSpeaking?demoPeak:0}
      speaking={hudhudSpeaking} processing={processing} hasSearchText={Boolean(text.trim())}
      reactions={[]}/>}
   </div>
   <div className="hqpControls" role="group" aria-label="Simulated voice events for testing animation">
    <button type="button" aria-pressed={userSpeaking} onClick={()=>{setUserSpeaking(v=>!v);setHudhudSpeaking(false);setProcessing(false);setSlide(null)}}>{userSpeaking?"■ Stop speaking":"◉ Simulate your voice"}</button>
    <button type="button" aria-pressed={processing} onClick={()=>{setProcessing(v=>!v);setUserSpeaking(false);setHudhudSpeaking(false);setSlide(null)}}>{processing?"✓ Finish processing":"◌ Processing"}</button>
    <button type="button" aria-pressed={hudhudSpeaking} onClick={()=>{setHudhudSpeaking(v=>!v);setUserSpeaking(false);setProcessing(false);setSlide(null)}}>{hudhudSpeaking?"Ⅱ Quiet HudHud":"♫ Simulate HudHud speaking"}</button>
    <button type="button" onClick={reset}>↺ Reset arrival</button>
   </div>
   <p className="hqpNote">Preview controls simulate the visual state only. The live Search Home retains its existing microphone, recognition, answer, and submission systems.</p>
  </section>
  <section className="hqpSpeechLab" aria-label="Extended cinematic speech preview">
   <span className="hqpEyebrow">LIVE WORDS · MORE SPACE · NO FONT REPLACEMENT</span>
   <h2>Words that float through the entire canvas.</h2>
   <p>The existing editorial typeface remains, now blended with blue and violet emphasis. Each new word enters smoothly; earlier words travel toward the upper edge before fading. Bass, midrange, and treble only appear with sufficiently strong measured audio.</p>
   <label htmlFor="hqpDemoText">Try your own sentence</label>
   <input id="hqpDemoText" value={demoText} maxLength={230}
    onChange={event=>setDemoText(event.target.value)} aria-label="Test cinematic transcript typography"/>
   <div className="hqpSpeechViewport smhPage smhEditorialFit">
    <div className="shcRestoredCommandDock" data-messenger-dock="true">
     <div className="shcSpeechNow" data-active-speaker="user">
      <span className="hqpSpeechYou">You</span>
      <HudHudSpectralWaves bands={{bass:demoPeak,mid:demoPeak*.89,treble:demoPeak*.75,peak:demoPeak}}
       hasText={Boolean(demoText.trim())} wordCount={demoText.trim().split(/\\s+/u).length}/>
      <div className="shcInlineSpeech" data-intent-canvas="true">
       <HudHudUserIntentCanvas text={demoText} active={Boolean(demoText.trim())}/>
      </div>
     </div>
    </div>
   </div>
   <div className="hqpLevel">
    <label htmlFor="hqpLevel">Demonstrate volume: <strong>{demoVolume}%</strong></label>
    <input id="hqpLevel" type="range" min="0" max="100" value={demoVolume}
     onChange={event=>setDemoVolume(Number(event.target.value))}/>
    <small>Preview slider simulates volume. On Search Home, the waveform is tied to real measured HudHud audio and is hidden below the loudness threshold.</small>
   </div>
  </section>
  <section className="hqpCompassSection" aria-label="3D Qibla navigator preview">
   <div className="hqpCompassIntro"><span className="hqpEyebrow">REAL DIRECTIONS · REAL PHOTOGRAPHY</span><h2>The Qibla compass goes 3D.</h2>
    <p>Try <strong>3D tilt</strong> and drag down or sideways. Flip the dial to see a real photograph of Masjid al-Haram in Makkah. Location and phone-heading access remain opt-in and unaffected by visual tilting.</p></div>
   <ProfileQiblaCompass/>
   <p className="hqpNote">The photo is a flat photographic view on the back of the 3D dial, not a Google Street View panorama. Real location and compass direction still require browser permission.</p>
  </section>
  <footer className="hqpFooter"><Link href="/search">← Return to the real 1Muslim.Live Home</Link><span>✦ HudHud creative preview ✦</span></footer>
 </main>;
}
