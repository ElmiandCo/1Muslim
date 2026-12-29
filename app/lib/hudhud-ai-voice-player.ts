"use client";
import {playbackGuard} from "./hudhud-playback-echo";
import {HUDHUD_OUTPUT_ENERGY,soundEnergy} from "./hudhud-ribbon";

/** HudHud owns one audible reply at a time. Recognition is suspended by the
 * caller before playback; this player never opens a microphone.
 *
 * On an iPhone a TTS HTTP response can outlive the tap that requested it.
 * Prime WebAudio during a real tap, stream 24 kHz PCM once the answer exists,
 * and fall back to HTMLAudio when PCM cannot play. Device-native speech
 * requires an explicit opt-in; HudHud's default is the cloud voice only.
 * Silent hardware or browser-autoplay restrictions cannot be overridden. */
/** Original narration transport data, not a microphone or speaker recording.
 * The opt-in caller owns authorization, retention, and release of these bytes. */
export type HudHudOriginalAudio=
 |{kind:"pcm";sampleRate:24000;channels:1;encoding:"s16le";durationMs:number;chunks:ReadonlyArray<{startMs:number;bytes:Blob}>}
 |{kind:"encoded";durationMs:number;bytes:Blob}
 |{kind:"unavailable";reason:"native-voice"|"capture-limit"|"unknown-duration"};
const ORIGINAL_AUDIO_LIMIT=8_000_000;
const ORIGINAL_CHUNK_LIMIT=1800;
export type HudHudVoiceTiming={
 signal?:AbortSignal;
 /** First measured non-silent PCM, or a native/media playback event on fallback. */
 onOutput?:()=>void;
 onProgress?:(elapsedMs:number,durationMs:number|null)=>void;
 /** Exact word start from native speech onboundary where supported. */
 onBoundary?:(charIndex:number)=>void;
 /** Supply only for an explicitly authorized saved presentation. Called after
  * successful completion, never for retired/failed/aborted playback. No upload
  * or additional synthesis occurs here. Native speech has no original bytes. */
 onOriginalAudio?:(original:HudHudOriginalAudio)=>void;
};
function emitOriginalAudio(events:HudHudVoiceTiming|undefined,original:HudHudOriginalAudio){
 if(!events?.onOriginalAudio||events.signal?.aborted)return;
 try{events.onOriginalAudio(original)}catch{/* Capture cannot interrupt narration. */}
}
export function createHudHudAiVoicePlayer(options?:{allowNativeFallback?:boolean}){
 let epoch=0;
 let request:AbortController|null=null;
 let audio:HTMLAudioElement|null=null;
 let objectUrl:string|null=null;
 let settle:((played:boolean)=>void)|null=null;
 let fallback:SpeechSynthesisUtterance|null=null;
 let context:AudioContext|null=null;
 const sources=new Set<AudioBufferSourceNode>();
 let pcmGain:GainNode|null=null;
 let spectrum:AnalyserNode|null=null;
 let silenceTap:GainNode|null=null;
 let spectrumClock:ReturnType<typeof setInterval>|null=null;
 let primed=false;
 const stopSpectrum=()=>{
  if(spectrumClock!==null){clearInterval(spectrumClock);spectrumClock=null}
  try{spectrum?.disconnect()}catch{}
  try{silenceTap?.disconnect()}catch{}
  spectrum=null;silenceTap=null;
  if(typeof window!=="undefined"){
   window.dispatchEvent(new CustomEvent(HUDHUD_OUTPUT_ENERGY,{detail:0}));
   window.dispatchEvent(new CustomEvent("1muslim:hudhud:audio-bands",{detail:{bass:0,mid:0,treble:0,peak:0}}));
  }
 };
 const attachSpectrum=(ctx:AudioContext,source:AudioNode,onOutput?:()=>void)=>{
  stopSpectrum();
  try{
   const analyser=ctx.createAnalyser();analyser.fftSize=512;analyser.smoothingTimeConstant=0;
   const silent=ctx.createGain();silent.gain.value=0;
   source.connect(analyser);analyser.connect(silent);silent.connect(ctx.destination);
   spectrum=analyser;silenceTap=silent;
   const values=new Uint8Array(analyser.frequencyBinCount),step=ctx.sampleRate/analyser.fftSize;
   const samples=new Float32Array(analyser.fftSize);
   let lastBands=-Infinity,quiet=true;
   const band=(low:number,high:number)=>{
    const a=Math.min(values.length-1,Math.max(0,Math.floor(low/step)));
    const b=Math.min(values.length,Math.ceil(high/step));
    let sum=0;for(let i=a;i<b;i++)sum+=values[i];
    return Math.min(1,(sum/Math.max(1,b-a))/118);
   };
   spectrumClock=setInterval(()=>{
    if(document.hidden||ctx.state!=="running"||playbackPaused)return;
    analyser.getFloatTimeDomainData(samples);
    const peak=soundEnergy(samples);
    if(peak>0&&onOutput){const first=onOutput;onOutput=undefined;first()}
    // The fast meter is independent of the much heavier Home React tree.
    window.dispatchEvent(new CustomEvent(HUDHUD_OUTPUT_ENERGY,{detail:peak}));
    const now=performance.now();
    if(now-lastBands<100&&quiet===(peak===0))return;
    lastBands=now;quiet=peak===0;
    analyser.getByteFrequencyData(values);
    const bass=band(75,280),mid=band(280,2100),treble=band(2100,6400);
    // Only real measured frequencies leave the PCM node. Never send audio
    // samples, transcript text, or personal data in visualizer events.
    window.dispatchEvent(new CustomEvent("1muslim:hudhud:audio-bands",
     {detail:{bass,mid,treble,peak}}));
   },20);
  }catch{stopSpectrum()}
 };
 let playbackPaused=false;
 let voiceFadeTimeout:ReturnType<typeof setTimeout>|null=null;
 let voiceFadeTick:ReturnType<typeof setInterval>|null=null;
 const cancelVoiceFade=()=>{
  if(voiceFadeTimeout!==null)clearTimeout(voiceFadeTimeout);
  if(voiceFadeTick!==null)clearInterval(voiceFadeTick);
  voiceFadeTimeout=null;voiceFadeTick=null;
 };

 function prime(){
  if(playbackPaused)return; // Unrelated taps must never resume a bookmark.
  if(typeof window==="undefined")return;
  const WebAudio=window.AudioContext||(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  if(!WebAudio)return;
  try{
   if(!context)context=new WebAudio();
   const ctx=context;
   // resume() MUST run synchronously in the user's tap/keypress handler.
   if(ctx.state!=="running"&&ctx.state!=="closed")void ctx.resume().catch(()=>{});
   if(!primed){
    const silent=ctx.createBuffer(1,128,24000);
    const source=ctx.createBufferSource();source.buffer=silent;
    source.connect(ctx.destination);source.start(0);
    primed=true;
   }
  }catch{/* Some browsers do not expose a usable AudioContext. */}
 }

 // A paused presentation has no deadline. Preserve the remaining watchdog
 // budget across repeated pauses, including audio still arriving over HTTP.
 let freezeWatch:(()=>void)|null=null,thawWatch:(()=>void)|null=null;
 function watchPlayback(ms:number,expire:()=>void){
  let timer:number|null=null,started=0;
  const freeze=()=>{
   if(timer===null)return;
   clearTimeout(timer);timer=null;ms-=performance.now()-started;
  };
  const thaw=()=>{
   if(timer!==null||playbackPaused)return;
   started=performance.now();timer=window.setTimeout(expire,Math.max(0,ms));
  };
  freezeWatch=freeze;thawWatch=thaw;thaw();
  return ()=>{freeze();if(freezeWatch===freeze){freezeWatch=null;thawWatch=null}};
 }
 let endOutput:(()=>void)|undefined;
 function stop(){
  endOutput?.();endOutput=undefined;
  cancelVoiceFade();
  stopSpectrum();
  playbackPaused=false;
  epoch++;
  request?.abort();request=null;
  // Fade the outgoing waveform instead of stopping at a non-zero sample.
  // Sudden PCM stops are the repeated "click" heard on iOS scene changes.
  const retiring=pcmGain;pcmGain=null;
  const oldSources=[...sources];sources.clear();
  if(retiring&&context?.state==="running"&&oldSources.length){
   const now=context.currentTime;
   retiring.gain.cancelScheduledValues(now);
   retiring.gain.setValueAtTime(Math.max(.0001,retiring.gain.value),now);
   retiring.gain.linearRampToValueAtTime(0,now+.028);
   window.setTimeout(()=>{for(const source of oldSources){try{source.stop()}catch{}try{source.disconnect()}catch{}}
    try{retiring.disconnect()}catch{}},42);
  }else{
   for(const source of oldSources){try{source.stop()}catch{}try{source.disconnect()}catch{}}
   try{retiring?.disconnect()}catch{}
  }
  if(audio){
   audio.onplaying=null;audio.onended=null;audio.onerror=null;
   // Avoid forcing Safari to reload its output route between spoken segments.
   audio.pause();audio.removeAttribute("src");audio=null;
  }
  if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null}
  if(fallback&&typeof window!=="undefined"&&"speechSynthesis" in window){window.speechSynthesis.cancel();fallback=null}
  const done=settle;settle=null;done?.(false);
 }

 /** Subtle user-floor handoff on real interim recognition. The active WebAudio
  * waveform or HTMLAudio volume fades for ~420 ms, with no new permission,
  * network request or competing player. Native speech has no trustworthy
  * runtime gain control, so it stops immediately instead of talking over
  * the user. A newer play() invalidates this timer through stop().
  */
 function fadeOut(durationMs=420){
  if(voiceFadeTimeout!==null)return;
  const duration=Math.max(150,Math.min(650,Math.round(durationMs)));
  const turn=epoch;
  const pcm=pcmGain&&context?.state==="running"?pcmGain:null;
  const html=audio&&!audio.paused?audio:null;
  if(!pcm&&!html){stop();return}
  if(pcm&&context){
   const now=context.currentTime;
   pcm.gain.cancelScheduledValues(now);
   pcm.gain.setValueAtTime(Math.max(.0001,pcm.gain.value),now);
   pcm.gain.linearRampToValueAtTime(.0001,now+duration/1000);
  }
  if(html){
   const startVolume=html.volume,started=Date.now();
   voiceFadeTick=setInterval(()=>{
    if(epoch!==turn||audio!==html)return;
    html.volume=Math.max(0,startVolume*(1-(Date.now()-started)/duration));
   },30);
  }
  voiceFadeTimeout=setTimeout(()=>{
   voiceFadeTimeout=null;
   if(epoch===turn)stop();
  },duration);
 }

 /** Pause the actual audio transport, not merely its visual highlighter.
  * A suspended WebAudio clock preserves the exact PCM sample position. */
 function pause(){
  if(playbackPaused)return;
  playbackPaused=true;freezeWatch?.();
  if(audio&&!audio.paused)audio.pause();
  if(context?.state==="running")void context.suspend().catch(()=>{});
  if(fallback&&typeof window!=="undefined"&&"speechSynthesis" in window)window.speechSynthesis.pause();
 }
 async function resume(){
  if(!playbackPaused)return;
  playbackPaused=false;thawWatch?.();
  // Called directly from the user tap: preserve Safari user activation.
  const resumeContext=context&&context.state!=="running"&&context.state!=="closed"?context.resume().catch(()=>{}):null;
  const resumeAudio=audio?.paused?audio.play().catch(()=>{}):null;
  if(fallback&&typeof window!=="undefined"&&"speechSynthesis" in window)window.speechSynthesis.resume();
  if(resumeContext)await resumeContext;
  if(resumeAudio)await resumeAudio;
 }

 // Uses the browser's local voice only when cloud voice couldn't play.
 function nativeSpeak(text:string,turn:number,onStart?:()=>void,events?:HudHudVoiceTiming):Promise<boolean>{
  if(options?.allowNativeFallback!==true)return Promise.resolve(false);
  if(typeof window==="undefined"||!("speechSynthesis" in window)||!("SpeechSynthesisUtterance" in window)||epoch!==turn)return Promise.resolve(false);
  return new Promise<boolean>(resolve=>{
   const synth=window.speechSynthesis;
   const utterance=new SpeechSynthesisUtterance(text);fallback=utterance;
   utterance.lang="en-US";utterance.rate=1;utterance.pitch=1;
   let done=false;
   const cancel=watchPlayback(Math.min(120000,Math.max(20000,text.length*125)),()=>finish(false));
   const finish=(ok:boolean)=>{if(done)return;done=true;cancel();if(fallback===utterance)fallback=null;if(settle===finish)settle=null;resolve(ok)};
   settle=finish;
   utterance.onstart=()=>{if(epoch===turn){onStart?.();events?.onOutput?.()}};
   utterance.onboundary=event=>{if(epoch===turn&&Number.isFinite(event.charIndex))events?.onBoundary?.(event.charIndex)};
   utterance.onend=()=>{
    if(!done&&epoch===turn)emitOriginalAudio(events,{kind:"unavailable",reason:"native-voice"});
    finish(epoch===turn);
   };utterance.onerror=()=>finish(false);
   try{if(playbackPaused)synth.pause();synth.speak(utterance);if(!playbackPaused)synth.resume()}catch{finish(false)}
  });
 }

 const postVoice=(text:string,signal:AbortSignal,stream:boolean)=>fetch("/api/hudhud/speech",{
  method:"POST",credentials:"same-origin",cache:"no-store",
  headers:{"Content-Type":"application/json"},
  body:JSON.stringify({text:text.trim().slice(0,1800),stream}),signal
 });

 // Chunked PCM can become audible before the entire reply has been synthesized.
 // Keep small sample buffers scheduled back-to-back to prevent Safari gaps.
 async function playStream(text:string,turn:number,onStart?:()=>void,events?:HudHudVoiceTiming):Promise<{played:boolean;started:boolean}>{
  const ctx=context;
  if(!ctx||ctx.state!=="running"||epoch!==turn)return {played:false,started:false};
  let started=false;
  let streamComplete=false;
  let clock:ReturnType<typeof setInterval>|null=null;
  let firstAt:number|null=null;
  // Copy only scheduled original PCM when the calling presentation explicitly
  // opts in. Keep it in-memory and bounded; discard partial/retired speech.
  let captured:Array<{startMs:number;bytes:Blob}>|null=events?.onOriginalAudio?[]:null;
  let capturedBytes=0;
  const signal=new AbortController();request=signal;
  // Network streams can hang after iOS records a question. Abort an idle
  // speech connection so the Home replay control never stays on Pause forever.
  let stallTimer:number|null=null;
  const resetStall=()=>{
   if(stallTimer!==null)clearTimeout(stallTimer);
   stallTimer=window.setTimeout(()=>signal.abort(),18000);
  };
  resetStall();
  try{
   const response=await postVoice(text,signal.signal,true);
   // A response may resolve just as a new turn retires this request. Never
   // attach its output graph or spectrum to the new turn.
   if(epoch!==turn||signal.signal.aborted)return {played:false,started};
   if(!response.ok||!response.body||!response.headers.get("content-type")?.startsWith("audio/L16"))return {played:false,started:false};
   const reader=response.body.getReader();
   // Give Safari's output route time to settle before the first voiced sample.
   // A short pre-roll prevents the first phoneme from being lost on wake.
   // Use a shorter lead only for an active measured response on a running
   // output clock. Preserve cold-start protection on wake and unknown routes.
   let lead=0.16;
   if(events?.onOutput&&ctx.state==="running"&&ctx.getOutputTimestamp){
    try{
     const stamp=ctx.getOutputTimestamp();
     const age=performance.now()-(stamp.performanceTime??-Infinity);
     if((stamp.contextTime??0)>.3&&age>=0&&age<100)lead=.045;
    }catch{/* Retain the full pre-roll on an unknown device. */}
   }
   let queued=new Uint8Array(0),nextAt=ctx.currentTime+lead,last:AudioBufferSourceNode|null=null;
   const output=ctx.createGain();output.gain.setValueAtTime(0,ctx.currentTime);
   output.gain.linearRampToValueAtTime(1,nextAt+.025);
   output.connect(ctx.destination);pcmGain=output;
    // Passive tap of the *existing* TTS PCM graph; no new microphone or player.
    attachSpectrum(ctx,output,events?.onOutput);
   const schedule=(bytes:Uint8Array)=>{
    if(bytes.byteLength<2||epoch!==turn||signal.signal.aborted)return;
    const samples=Math.floor(bytes.byteLength/2);
    const buffer=ctx.createBuffer(1,samples,24000),channel=buffer.getChannelData(0);
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    for(let i=0;i<samples;i++)channel[i]=view.getInt16(i*2,true)/32768;
    const source=ctx.createBufferSource();source.buffer=buffer;source.connect(output);
    sources.add(source);source.onended=()=>{sources.delete(source);try{source.disconnect()}catch{}};
    nextAt=Math.max(nextAt,ctx.currentTime+0.025);
    const scheduledAt=nextAt;
    source.start(nextAt);nextAt+=buffer.duration;last=source;
    if(captured){
     const size=samples*2;
     if(capturedBytes+size>ORIGINAL_AUDIO_LIMIT||captured.length>=ORIGINAL_CHUNK_LIMIT||events?.signal?.aborted){
      captured=null;capturedBytes=0;
     }else{
      // Blob takes an independent snapshot; record real scheduling gaps
      // against the same WebAudio clock used for visual progress.
      const copy=new Uint8Array(size);copy.set(bytes.subarray(0,size));
      captured.push({startMs:Math.max(0,(scheduledAt-(firstAt??scheduledAt))*1000),bytes:new Blob([copy.buffer])});
      capturedBytes+=size;
     }
    }
    if(!started){
     started=true;firstAt=nextAt-buffer.duration;onStart?.();
     if(events?.onProgress)clock=setInterval(()=>{
      if(epoch!==turn||firstAt===null||signal.signal.aborted||playbackPaused)return;
      // During a network gap the context clock can run past the last voiced
      // sample. Freeze the reported timeline at the scheduled audio boundary;
      // otherwise a late EOF would rewind the final recorded visual clock.
      events.onProgress?.(Math.max(0,(Math.min(ctx.currentTime,nextAt)-firstAt)*1000),streamComplete?Math.max(0,(nextAt-firstAt)*1000):null);
     },180);
    }
   };
   while(epoch===turn){
    const {value,done}=await reader.read();
    if(epoch!==turn||signal.signal.aborted)return {played:false,started};
    if(done)break;
    resetStall();
    if(!value?.byteLength)continue;
    const joined=new Uint8Array(queued.length+value.length);
    joined.set(queued);joined.set(value,queued.length);queued=joined;
    while(queued.length>=4800){schedule(queued.slice(0,4800));queued=queued.slice(4800)}
   }
   // EOF ends the network watchdog, not the remaining audible playback.
   // Otherwise a long buffered response or pause aborts valid original capture.
   if(stallTimer!==null){clearTimeout(stallTimer);stallTimer=null}
   if(epoch!==turn||signal.signal.aborted)return {played:false,started};
   if(queued.length>=2)schedule(queued.slice(0,queued.length-queued.length%2));
   streamComplete=true;
   if(!last)return {played:false,started};
   // The previous output gain ramp prevents a start click. Fade out the
   // final 40ms of PCM too: otherwise an unfinished waveform can end at an
   // arbitrary non-zero sample, producing a sharp iPhone speaker click.
   if(nextAt>ctx.currentTime+.045){
    const endFadeFrom=Math.max(ctx.currentTime+.006,nextAt-.04);
    output.gain.setValueAtTime(1,endFadeFrom);
    output.gain.linearRampToValueAtTime(.0001,nextAt);
   }
   const finalSource:AudioBufferSourceNode=last;
   const played=await new Promise<boolean>(resolve=>{
    // The final scheduled buffer can finish before the HTTP reader returns EOF.
    // Its existing onended handler removes it from sources; do not wait for
    // an event that has already fired or lose the original audio.
    if(!sources.has(finalSource)){resolve(epoch===turn);return}
    let done=false;
    const cancel=watchPlayback(Math.min(120000,Math.max(15000,(nextAt-ctx.currentTime)*1000+5000)),()=>finish(false));
    const finish=(value:boolean)=>{if(done)return;done=true;cancel();if(settle===finish)settle=null;resolve(value)};
    settle=finish;
    finalSource.addEventListener("ended",()=>finish(epoch===turn),{once:true});
   });
   if(played&&firstAt!==null){
    // The final ended event may resolve just before a replacement turn starts.
    // Do not publish that retired clock to the new presentation.
    if(epoch!==turn||signal.signal.aborted||events?.signal?.aborted)return {played:false,started};
    const durationMs=(nextAt-firstAt)*1000;
    events?.onProgress?.(durationMs,durationMs);
    if(epoch===turn&&!signal.signal.aborted&&events?.onOriginalAudio)
     emitOriginalAudio(events,captured&&captured.length?{kind:"pcm",sampleRate:24000,channels:1,encoding:"s16le",durationMs,chunks:captured}:{kind:"unavailable",reason:"capture-limit"});
   }
   // A progress or capture callback may synchronously retire this turn.
   return {played:played&&epoch===turn&&!signal.signal.aborted&&!events?.signal?.aborted,started};
  }catch{return {played:false,started}}
  finally{
   if(stallTimer!==null)clearTimeout(stallTimer);
   if(clock)clearInterval(clock);
   if(request===signal)request=null;
  }
 }

 async function playMp3(text:string,turn:number,onStart?:()=>void,events?:HudHudVoiceTiming):Promise<boolean>{
  const signal=new AbortController();request=signal;
  let clock:ReturnType<typeof setInterval>|null=null;
  try{
   const res=await postVoice(text,signal.signal,false);
   if(!res.ok||!res.headers.get("content-type")?.startsWith("audio/"))return await nativeSpeak(text,turn,onStart,events);
   const bytes=await res.blob();
   if(signal.signal.aborted||epoch!==turn)return false;
   if(bytes.size===0)return await nativeSpeak(text,turn,onStart,events);
   objectUrl=URL.createObjectURL(bytes);
   const player=new Audio(objectUrl);
   player.preload="auto";player.setAttribute("playsinline","");audio=player;
   // Only attach to an already unlocked context. Plain HTML playback
   // stays available on browsers without Web Audio output analysis.
   if(context?.state==="running"&&context.createMediaElementSource){
    try{
     const output=context.createMediaElementSource(player);
     output.connect(context.destination);attachSpectrum(context,output);
    }catch{/* The browser can refuse a media-element tap. */}
   }
   let heardAudio=false;
   const played=await new Promise<boolean>(resolve=>{
    let finished=false;
    let cancelStart:(()=>void)|null=null;
    let progressTimer:number|null=null;
    let lastPosition=0,stillTicks=0;
    const finish=(success:boolean)=>{
     if(finished)return;
     finished=true;
     cancelStart?.();
     if(progressTimer!==null)clearInterval(progressTimer);
     player.onplaying=null;player.onended=null;player.onerror=null;
     if(!success)player.pause();
     if(settle===finish)settle=null;
     resolve(success);
    };
    settle=finish;
    // iOS can resolve play() without a single playing event.
    cancelStart=watchPlayback(10000,()=>finish(false));
    player.onplaying=()=>{
     if(epoch!==turn)return;
     cancelStart?.();cancelStart=null;
     if(!heardAudio){heardAudio=true;onStart?.();events?.onOutput?.()}
     // Measure actual media progress, not elapsed wall time: owners may
     // pause a scene for an entire class and resume it without timeout.
     if(progressTimer===null)progressTimer=window.setInterval(()=>{
      if(epoch!==turn||playbackPaused)return;
      const at=player.currentTime;
      if(player.ended||(Number.isFinite(player.duration)&&player.duration>0&&at>=player.duration)){
       finish(heardAudio&&epoch===turn&&!signal.signal.aborted);return;
      }
      if(at>lastPosition+.015){lastPosition=at;stillTicks=0}
      else if(++stillTicks>=12)finish(false);
     },1000);
     if(events?.onProgress&&!clock)clock=setInterval(()=>{
      if(epoch!==turn)return;
      events.onProgress?.(player.currentTime*1000,Number.isFinite(player.duration)?player.duration*1000:null);
     },180);
    };
    player.onended=()=>finish(heardAudio&&epoch===turn&&!signal.signal.aborted);player.onerror=()=>finish(false);
    if(!playbackPaused)void player.play().catch(()=>finish(false));
   });
   // An old promise continuation must not clear the next turn\'s stop hook.
   if(epoch!==turn||signal.signal.aborted)return false;
   // Deliver the measured final clock before sealing original media. The
   // progress callback can retire the turn synchronously, so recheck below.
   if(played&&heardAudio&&Number.isFinite(player.duration)&&player.duration>0)
    events?.onProgress?.(player.duration*1000,player.duration*1000);
   if(played&&heardAudio&&epoch===turn&&!signal.signal.aborted&&events?.onOriginalAudio){
    const durationMs=player.duration*1000;
    const original:HudHudOriginalAudio=bytes.size>ORIGINAL_AUDIO_LIMIT
     ?{kind:"unavailable",reason:"capture-limit"}
     :!Number.isFinite(durationMs)||durationMs<=0?{kind:"unavailable",reason:"unknown-duration"}
     :{kind:"encoded",durationMs,bytes};
    emitOriginalAudio(events,original);
   }
   // Do not repeat a partly heard sentence in a second voice.
   if(!played&&!heardAudio&&epoch===turn&&!signal.signal.aborted)
    return await nativeSpeak(text,turn,onStart,events);
   return played&&epoch===turn&&!signal.signal.aborted&&!events?.signal?.aborted;
  }catch{return epoch===turn&&!signal.signal.aborted?await nativeSpeak(text,turn,onStart,events):false}
  finally{if(clock)clearInterval(clock);if(request===signal)request=null}
 }

 async function play(text:string,onStart?:()=>void,events?:HudHudVoiceTiming):Promise<boolean>{
  if(events?.signal?.aborted)return false;
  stop();
  const turn=epoch;
  if(!text.trim())return false;
  // A retired reader must never stop a newer answer that shares the player.
  const cancelTurn=()=>{if(epoch===turn)stop()};
  events?.signal?.addEventListener("abort",cancelTurn,{once:true});
  const audible=()=>{
   if(epoch!==turn||endOutput)return;
   endOutput=playbackGuard.begin(text);
   onStart?.();
  };
  try{
   // A primed context continues to work after the initiating gesture expires.
   if(context){
    if(context.state==="suspended"){
     await Promise.race([context.resume().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,250))]);
    }
    if(context.state==="running"){
     const result=await playStream(text,turn,audible,events);
     if(result.played)return true;
     if(result.started||epoch!==turn)return false; // Do not repeat partial speech.
    }
   }
   return epoch===turn?await playMp3(text,turn,audible,events):false;
  }catch{return false}
  finally{events?.signal?.removeEventListener("abort",cancelTurn);if(epoch===turn)stop()}
 }
 /** A barely audible, ~250 ms airy transition made with the existing
  * primed AudioContext. No audio asset, extra request or new AudioContext.
  * Stops immediately with narration and cannot run when voice is muted. */
 async function playTransitionWhoosh():Promise<boolean>{
  const ctx=context;
  if(!ctx||ctx.state!=="running")return false;
  const turn=epoch;
  try{
   const seconds=.25;
   const size=Math.max(1,Math.floor(ctx.sampleRate*seconds));
   const buffer=ctx.createBuffer(1,size,ctx.sampleRate);
   const data=buffer.getChannelData(0);
   for(let i=0;i<size;i++)data[i]=Math.random()*2-1;
   const source=ctx.createBufferSource();source.buffer=buffer;
   const filter=ctx.createBiquadFilter();filter.type="bandpass";filter.frequency.value=850;filter.Q.value=.48;
   const gain=ctx.createGain();
   const start=ctx.currentTime+.007;
   gain.gain.setValueAtTime(.0001,start);
   gain.gain.linearRampToValueAtTime(.043,start+.075);
   gain.gain.exponentialRampToValueAtTime(.0001,start+seconds);
   source.connect(filter);filter.connect(gain);gain.connect(ctx.destination);
   sources.add(source);
   return await new Promise<boolean>(resolve=>{
    let settled=false;
    const finish=()=>{if(settled)return;settled=true;sources.delete(source);
     try{source.disconnect();filter.disconnect();gain.disconnect()}catch{}
     resolve(epoch===turn);
    };
    source.onended=finish;
    try{source.start(start);source.stop(start+seconds)}catch{finish()}
   });
  }catch{return false}
 }
 /** Very quiet celebratory double chirp, used only for a thoughtful
  * question while the microphone is closed. It never accompanies swipes,
  * turn boundaries, routine answers, or autoplay without a user gesture. */
 function playExcitedChirp():boolean{
  const ctx=context;
  if(!ctx||ctx.state!=="running"||typeof window==="undefined")return false;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return false;
  try{
   const start=ctx.currentTime+.012;
   for(let i=0;i<2;i++){
    const t=start+i*.115;
    const tone=ctx.createOscillator(),gain=ctx.createGain();
    tone.type="sine";
    tone.frequency.setValueAtTime(i?970:830,t);
    tone.frequency.exponentialRampToValueAtTime(i?1200:1080,t+.085);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(.011,t+.024);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.095);
    tone.connect(gain);gain.connect(ctx.destination);
    tone.onended=()=>{try{tone.disconnect();gain.disconnect()}catch{}};
    tone.start(t);tone.stop(t+.10);
   }
   return true;
  }catch{return false}
 }
 function dispose(){
  stop();
  const ctx=context;context=null;
  if(ctx)void ctx.close().catch(()=>{});
 }
 return {play,stop,fadeOut,pause,resume,prime,playTransitionWhoosh,playExcitedChirp,dispose};
}
