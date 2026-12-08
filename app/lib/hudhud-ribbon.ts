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
 const tau=target>previous?22:126;
 return previous+(target-previous)*(1-Math.exp(-Math.max(0,dt)/tau));
}
export function strandPath(strand:number,progress:number,level:number,phase:number,
 samples:Float32Array,output=false){
 const side=strand<2?-1:1,rail=strand%2?1:-1;
 const parts:string[]=[];
 const points=128;
 for(let i=0;i<=points;i++){
  const t=i/points;
  if(t>progress)break;
  // Intertwine behind the moving leading edge. On exit that edge travels
  // back to the left and progressively unbraids the four strands.
  const curl=limit((progress-t)*5+Math.max(0,progress-.8)*5);
  const envelope=Math.sin(Math.PI*t);
  const helix=side*(1-curl)*11+side*curl*20*Math.sin(4.5*Math.PI*t+phase);
  const sample=samples[Math.floor(t*(samples.length-1))]||0;
  const voice=(Math.tanh(sample*10)*21+
    Math.sin(t*23+phase*3+strand*.38)*12+Math.sin(t*51-phase*5+strand*.61)*9)*envelope;
  const blend=output?1:limit(level*3.4);
  const y=60+rail*(2+level*2)+(1-blend)*helix+level*voice;
  parts.push((i?"L":"M")+(600*t).toFixed(2)+" "+y.toFixed(2));
 }
 return parts.join(" ");
}
