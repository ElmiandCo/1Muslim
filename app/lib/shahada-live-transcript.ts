/** UI-only speech state. No audio, persistence, or network calls. */
export const SHAHADA_NO_WORDS_MS=4000;
type SpeechResult={0?:{transcript?:string};isFinal?:boolean};
const clean=(value:string)=>value.replace(/\s+/g," ").trim().slice(-850);
export function readShahadaRecognition(results:ArrayLike<SpeechResult>){
 const all:string[]=[],final:string[]=[];
 for(let i=0;i<results.length;i++){
  const result=results[i],part=clean(result?.[0]?.transcript||"");
  if(part){all.push(part);if(result.isFinal===true)final.push(part);}
 }
 return {text:clean(all.join(" ")),finalText:clean(final.join(" "))};
}
export function mergeShahadaSpeech(previous:string,next:string){
 const a=clean(previous),b=clean(next);
 if(!a||!b)return a||b;
 const x=a.split(" "),y=b.split(" ");
 let overlap=Math.min(x.length,y.length);
 while(overlap>0&&x.slice(-overlap).join(" ")!==y.slice(0,overlap).join(" "))overlap--;
 return clean([...x,...y.slice(overlap)].join(" "));
}
export function shahadaMicHealth(now:number,lastWordsAt:number,heard:boolean):"waiting"|"active"|"empty"|"paused"{
 if(now-lastWordsAt>=SHAHADA_NO_WORDS_MS)return heard?"paused":"empty";
 return heard?"active":"waiting";
}
export function shahadaTranscriptWindow(transcript:string){
 const words=clean(transcript).split(" ").filter(Boolean);
 return {older:words.slice(Math.max(0,words.length-24),Math.max(0,words.length-13)).join(" "),newest:words.slice(-13).join(" "),hidden:words.length>24};
}
