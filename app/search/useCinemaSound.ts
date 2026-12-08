"use client";
import {useEffect,useRef,useState} from "react";

const preference="1muslim:deepwatch:transition-sounds";
const effects={
 // duration, filter start/end in Hz, peak gain, stereo position
 enter:[.39,290,2700,.075,0],card:[.16,600,3400,.04,0],select:[.32,350,2200,.075,0],
 player:[.27,370,110,.1,0],close:[.38,2300,260,.065,0],outro:[.26,850,190,.05,-.25]
} as const;
/** Short filtered air impulses. No music, external samples or autoplay unlock attempts. */
export function useCinemaSound(speaker:boolean,narrating:boolean){
 const [enabled,setEnabled]=useState(true);
 const audio=useRef<{ctx:AudioContext;noise:AudioBuffer;bus:GainNode}|null>(null);
 const sources=useRef(new Set<AudioBufferSourceNode>());
 const cancel=()=>{
  for(const node of sources.current)node.stop();
  sources.current.clear();
 };
 useEffect(()=>{
  try{setEnabled(localStorage.getItem(preference)!=="off")}catch{}
  const hide=()=>{if(document.hidden)cancel()};
  document.addEventListener("visibilitychange",hide);
  return()=>{
   document.removeEventListener("visibilitychange",hide);cancel();
   void audio.current?.ctx.close().catch(()=>{});audio.current=null;
  };
 },[]);
 useEffect(()=>{
  if(!speaker||!enabled)cancel();
  const a=audio.current;
  if(a)a.bus.gain.setTargetAtTime(speaker&&enabled?(narrating?.19:1):0,a.ctx.currentTime,.018);
 },[speaker,enabled,narrating]);
 function prime(force=false){
  if(!speaker||(!enabled&&!force)||document.hidden||!navigator.userActivation?.isActive)return;
  try{
   if(!audio.current){
    const ctx=new AudioContext();
    const noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.45),ctx.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    const bus=ctx.createGain();bus.gain.value=narrating?.19:1;
    bus.connect(ctx.destination);audio.current={ctx,noise,bus};
   }
   if(audio.current.ctx.state==="suspended")void audio.current.ctx.resume().catch(()=>{});
  }catch{/* Playback and controls work without a Web Audio device. */}
 }
 function play(cue:keyof typeof effects,delayMs=0,pan?:number){
  const a=audio.current;
  if(!enabled||!speaker||!a||document.hidden||a.ctx.state!=="running")return;
  const {ctx,noise,bus}=a;
  const [duration,start,end,peak,position]=effects[cue];
  const t=ctx.currentTime+delayMs/1000;
  const source=ctx.createBufferSource();source.buffer=noise;
  const filter=ctx.createBiquadFilter();filter.type="bandpass";filter.Q.value=.65;
  filter.frequency.setValueAtTime(start,t);filter.frequency.exponentialRampToValueAtTime(end,t+duration);
  const env=ctx.createGain();env.gain.setValueAtTime(0,t);
  env.gain.linearRampToValueAtTime(peak,t+duration*.38);
  env.gain.exponentialRampToValueAtTime(.0001,t+duration);
  const stereo=ctx.createStereoPanner();stereo.pan.value=pan??position;
  source.connect(filter).connect(env).connect(stereo).connect(bus);
  sources.current.add(source);
  source.onended=()=>{sources.current.delete(source);source.disconnect();filter.disconnect();env.disconnect();stereo.disconnect()};
  source.start(t,0,duration);
 }
 function toggle(){
  if(!enabled)prime(true);else cancel();
  try{localStorage.setItem(preference,enabled?"off":"on")}catch{}
  setEnabled(!enabled);
 }
 return {prime,play,toggle,cancel,enabled};
}
