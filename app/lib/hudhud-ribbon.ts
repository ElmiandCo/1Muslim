// A one-second wipe can reverse midway without a discontinuity. The crest
// positions are decorative. Only measured PCM can change the speech envelope.
export const RIBBON_MS=1000;
export const limit=(n:number)=>Math.max(0,Math.min(1,n));
export function progressAfter(from:number,on:boolean,ms:number,reduced:boolean){
 return reduced?Number(on):limit(from+(on?1:-1)*Math.max(0,ms)/RIBBON_MS);
}
export function soundEnergy(samples:Float32Array){
 if(!samples.length)return 0;
 let sum=0;
 for(const value of samples)sum+=value*value;
 const rms=Math.sqrt(sum/samples.length);
 // Soft knee for quiet consonants without amplifying the digital noise floor.
 return Number.isFinite(rms)?1-Math.exp(-Math.max(0,rms-.0025)*29):0;
}
export function followEnergy(previous:number,target:number,dt:number){
 const ms=Math.max(0,dt);
 // The offset makes release finish in finite time. A full-scale pause
 // reaches zero in 112 * ln(6) ms, independent of display refresh rate.
 if(target<previous)return Math.max(target,(previous-target+.2)*Math.exp(-ms/112)-.2+target);
 return previous+(target-previous)*(1-Math.exp(-ms/16));
}
export const HUDHUD_OUTPUT_ENERGY="1muslim:hudhud:voice-energy";
export function measuredOutput(value:number,ageMs:number){
 return Number.isFinite(value)&&ageMs>=0&&ageMs<65?limit(value):0;
}
// Each helix has two opposing strands, each traced by a fine second rail.
export const RIBBON_STRANDS = 8;
export function strandPath(strand:number, progress:number, level:number, phase:number,
 samples:Float32Array, output=false){
 const secondary = strand >= 4;
 const side = strand % 4 < 2 ? -1 : 1;
 const rail = strand % 2 ? 1 : -1;
 const parts:string[] = [];
 const points = 128;
 const blend = output ? 1 : limit(level * 3.4);
 const rotation = secondary ? 1.3 - phase * .78 : phase;
 const twist = Math.PI * (secondary ? 5 : 5.5);
 for(let i=0; i<=points; i++){
  const t = i / points;
  if(t > progress) break;
  // Keep the leading edge straight as the mic opens or closes.
  const curl = limit((progress - t) * 5 + Math.max(0, progress - .8) * 5);
  const envelope = Math.sin(Math.PI * t);
  const angle = twist * t + rotation;
  const radius = secondary ? 15 : 22;
  const axis = 5 * Math.sin(2 * Math.PI * t + rotation);
  const helix = side * (1 - curl) * radius * .5 +
    curl * (axis + side * radius * Math.sin(angle + rail * .095));
  const sample = samples[Math.floor(t * (samples.length - 1))] || 0;
  const voice = (Math.tanh(sample * 10) * 21 +
    Math.sin(t * 23 + phase * 3 + strand * .38) * 12 +
    Math.sin(t * 51 - phase * 5 + strand * .61) * 9) * envelope;
  const y = 60 + rail * (2 + level * 2) + (1 - blend) * helix + level * voice;
  parts.push((i ? "L" : "M") + (600 * t).toFixed(2) + " " + y.toFixed(2));
 }
 return parts.join(" ");
}
