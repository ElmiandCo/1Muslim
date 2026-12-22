import {hudHudVoiceEnabled,hudHudSpeakerOptedIn} from "../lib/hudhud-voice-preference";
let last=-Infinity;
/** Quiet procedural chirp; never opens a microphone, changes the narrator or retries blocked autoplay. */
export function hudHudPaneChirp(){
 if(typeof window==="undefined"||document.hidden||!hudHudVoiceEnabled()||
    (!hudHudSpeakerOptedIn()&&!navigator.userActivation?.isActive)||
    performance.now()-last<700)return;
 const Audio=window.AudioContext||(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
 if(!Audio)return;
 let context:AudioContext|undefined;
 try{
  context=new Audio();const audio=context;last=performance.now();
  const play=()=>{
   if(audio.state!=="running"||!hudHudVoiceEnabled()){void audio.close().catch(()=>{});return}
   const start=audio.currentTime,gain=audio.createGain(),tone=audio.createOscillator();
   tone.type="sine";tone.frequency.setValueAtTime(640,start);tone.frequency.exponentialRampToValueAtTime(1040,start+.065);tone.frequency.exponentialRampToValueAtTime(780,start+.16);
   gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.016,start+.035);gain.gain.exponentialRampToValueAtTime(.0001,start+.19);
   tone.connect(gain);gain.connect(audio.destination);tone.onended=()=>{void audio.close().catch(()=>{})};tone.start(start);tone.stop(start+.20);
  };
  if(audio.state==="running")play();else{void audio.resume().then(play).catch(()=>{void audio.close().catch(()=>{})});window.setTimeout(()=>{if(audio.state==="suspended")void audio.close().catch(()=>{})},600)}
 }catch{if(context)void context.close().catch(()=>{})}
}
