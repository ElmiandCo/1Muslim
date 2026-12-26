/** Local visualization of actual microphone samples. Never used to verify speech. */
export function shahadaVoiceLevel(samples:Uint8Array):number{
 if(!samples.length)return 0;
 let power=0;
 for(const sample of samples){const value=(sample-128)/128;power+=value*value}
 return Math.min(1,Math.sqrt(power/samples.length)*5);
}
export function shahadaClock(seconds:number):string{
 const value=Number.isFinite(seconds)?Math.max(0,Math.floor(seconds)):0;
 return Math.floor(value/60)+":"+String(value%60).padStart(2,"0");
}
