/**
 * HudHud's visual-only motion intensity. Web Speech supplies genuine
 * speech-start / speech-end and changing transcript events, NOT microphone
 * RMS. The existing TTS PCM analyzer supplies real narrator amplitude.
 * We never open a second microphone, prompt for permission or store samples.
 * The orb ALWAYS remains a sphere; NO logo/bird morph or idle timer exists.
 */
export function hudHudOrbClamp(value){
 return Number.isFinite(value)?Math.max(0,Math.min(1,value)):0;
}
export function hudHudOrbMotionScene({
 transcript="",userSpeaking=false,transcriptAgeMs=Infinity,
 speaking=false,soundLevel=0,processing=false,soundActive=false
}={}){
 const fresh=Boolean(userSpeaking&&String(transcript).trim()&&transcriptAgeMs>=0&&transcriptAgeMs<550);
 const userDetected=fresh||Boolean(soundActive);
 const mode=userDetected?"user":speaking?"hudhud":processing?"processing":"idle";
 // Each *real* newly recognized word delivers a visible energetic attack.
 // A real speech-start without a word gives a softer sustained wave, never
 // a fabricated microphone decibel level.
 const user=fresh?hudHudOrbClamp(.54+.46*Math.exp(-transcriptAgeMs/250)):
  soundActive?.45:0;
 // Stronger, continuous response for the existing genuine PCM TTS meter.
 // Native speech synthesis can't expose PCM, so give only a subtle baseline.
 const hud=speaking&&!userDetected?
  Math.max(.20,hudHudOrbClamp(Math.pow(hudHudOrbClamp(soundLevel),.72))):0;
 return {mode,user,hud,processing:mode==="processing"?1:0};
}
export function hudHudOrbEase(current,target,deltaMs,attackMs=90,releaseMs=320){
 const dt=Math.max(0,Math.min(100,Number.isFinite(deltaMs)?deltaMs:0));
 const duration=target>current?Math.max(1,attackMs):Math.max(1,releaseMs);
 return current+(target-current)*(1-Math.exp(-dt/duration));
}
