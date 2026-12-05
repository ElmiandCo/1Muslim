export type Cue="step"|"jump"|"land";
export type Surface="stone"|"earth"|"road";
/** Game-authored sounds: no downloaded samples, playback only after gesture. */
export const cadence=(speed:number)=>Math.max(225,Math.min(520,620-Math.max(0,Number.isFinite(speed)?speed:0)*23));
export function cueShape(kind:Cue,surface:Surface="road") {
 if(kind==="jump")return {from:240,to:105,duration:.17,gain:.065};
 if(kind==="land")return {from:145,to:48,duration:.20,gain:.115};
 return surface==="earth"?{from:95,to:48,duration:.085,gain:.052}:surface==="stone"?{from:185,to:78,duration:.065,gain:.05}:{from:128,to:62,duration:.08,gain:.054};
}
export function playCue(ctx:AudioContext|null,kind:Cue,surface:Surface="road"):boolean {
 if(!ctx||ctx.state!=="running")return false;
 const v=cueShape(kind,surface);
 try{
  const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
  osc.type=kind==="step"?"triangle":"sine";
  osc.frequency.setValueAtTime(v.from,now);
  osc.frequency.exponentialRampToValueAtTime(v.to,now+v.duration);
  gain.gain.setValueAtTime(v.gain,now);
  gain.gain.exponentialRampToValueAtTime(.001,now+v.duration);
  osc.connect(gain);gain.connect(ctx.destination);osc.start(now);osc.stop(now+v.duration+.005);
  return true;
 }catch{return false;}
}
