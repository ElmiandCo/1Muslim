/**
 * Visual-only, source-accurate HudHud voice motion.
 * The microphone recognizer supplies transcript cadence, not raw samples.
 * The existing HudHud PCM voice meter supplies real narrator energy.
 */
export function hudHudOrbClamp(value) {
 return Number.isFinite(value) ? Math.max(0,Math.min(1,value)) : 0;
}
export function hudHudOrbMotionScene({transcript="",userSpeaking=false,transcriptAgeMs=Infinity,
 speaking=false,soundLevel=0,processing=false,soundActive=false}={}) {
 const fresh=Boolean(userSpeaking&&String(transcript).trim()&&transcriptAgeMs>=0&&transcriptAgeMs<500);
 const mode=fresh||soundActive?"user":speaking?"hudhud":processing?"processing":"idle";
 const user=fresh?hudHudOrbClamp(.3+.7*Math.exp(-transcriptAgeMs/260)):soundActive ? .26 : 0;
 const hud=speaking&&!fresh&&!soundActive?Math.max(.16,hudHudOrbClamp(soundLevel)):0;
 return {mode,user,hud,bird:fresh?1:0,processing:mode==="processing"?1:0};
}
export function hudHudOrbEase(current,target,deltaMs,attackMs=100,releaseMs=380) {
 const dt=Math.max(0,Math.min(100,Number.isFinite(deltaMs)?deltaMs:0));
 const duration=target>current?Math.max(1,attackMs):Math.max(1,releaseMs);
 return current+(target-current)*(1-Math.exp(-dt/duration));
}
