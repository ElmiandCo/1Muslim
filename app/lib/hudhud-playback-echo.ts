/** Only output that really started playing can contribute to the short echo
 * tail. Nothing is persisted or sent over the network. Each player owns its
 * own stop token, so a stale completion cannot clear the next utterance. */
const normalize=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const direct=/^(?:hud ?hud|wait|stop|stop right there|pause|hold on|yes|no|next|back|never mind|resume)$/u;
export function makePlaybackGuard(now=()=>performance.now()){
 type Output={words:string;expires:number};
 let recent:Output[]=[];
 function begin(text:string){
  const entry={words:normalize(text),expires:Infinity};
  recent=[entry,...recent.filter(o=>o.expires>now())].slice(0,3);
  return ()=>{
   entry.expires=now()+1900;
   // Preserve only the trailing words for delayed Web Speech finals.
   entry.words=entry.words.split(" ").slice(-32).join(" ");
   setTimeout(()=>{recent=recent.filter(o=>o!==entry)},2000);
  };
 }
 function matches(heard:string){
  const words=normalize(heard);
  // Check a leaked name against actual playback before allowing direct commands.
  // An explicit "HudHud, stop" or a wake during unrelated output still works.
  if(/^(?:hud ?hud|head head|hood hood)$/.test(words)&&recent.some(o=>
    o.expires>now()&&/\bhud ?hud\b/.test(o.words)))return true;
  if(!words||direct.test(words))return false;
  return recent.some(o=>{
   if(o.expires<=now()||!o.words)return false;
   if(words===o.words)return true;
   if(o.expires===Infinity&&o.words.startsWith(words+" "))return true;
   return words.includes(" ")&&(" "+o.words+" ").includes(" "+words+" ");
  });
 }
 return {begin,matches};
}
export const playbackGuard=makePlaybackGuard();

/** Web Speech returns all previous final segments again. Drop a final echo
 * permanently for this recognizer, but never commit an interim hypothesis. */
export function echoSegments(){
 const decisions=new Map<number,boolean>();
 return (index:number,text:string,final:boolean)=>{
  const prior=decisions.get(index);
  if(prior!==undefined)return prior;
  const match=playbackGuard.matches(text);
  // Preserve accepted user prefixes even if a later answer quotes the question.
  if(final)decisions.set(index,match);
  return match;
 };
}
