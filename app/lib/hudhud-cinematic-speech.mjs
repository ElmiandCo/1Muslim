/** A source-bound typographic view of the actual HudHud TTS cursor.
 * Never invent, translate, or show future spoken words. No timers own speech:
 * narrator progress remains the sole source of truth for caption advancement.
 */
export function hudHudCinematicSpeech(text,spokenChar,complete=false){
 const tokens=[...String(text||"").matchAll(/\S+/gu)].map(match=>({
  word:match[0],start:match.index
 }));
 if(!tokens.length||(!complete&&(!Number.isFinite(spokenChar)||spokenChar<=0)))
  return {phrase:"",words:0,group:0,motion:"fade",density:"normal"};
 const offset=complete?text.length:Math.max(0,Math.min(text.length,spokenChar));
 let current=-1;
 for(let i=0;i<tokens.length;i++){
  if(tokens[i].start<offset||complete)current=i;
  else break;
 }
 if(current<0)return {phrase:"",words:0,group:0,motion:"fade",density:"normal"};
 const chunks=[];
 for(let i=0;i<tokens.length;){
  let end=i,length=0;
  while(end<tokens.length){
   const word=tokens[end].word;
   const prior=tokens[end-1]?.word||"";
   const separator=/[.!?;:]$/.test(prior);
   const add=word.length+(end>i?1:0);
   if(end>i&&(separator||length+add>30||
     end-i>=5||(end-i>=3&&length>=18)))break;
   length+=add;end++;
   if(/[.!?;:]$/.test(word))break;
  }
  if(end===i)end++;
  chunks.push({start:i,end});
  i=end;
 }
 let group=chunks.findIndex(chunk=>current>=chunk.start&&current<chunk.end);
 if(group<0)group=chunks.length-1;
 const chunk=chunks[group];
 // Show only words whose TTS offsets have already started.
 const visible=tokens.slice(chunk.start,Math.min(chunk.end,current+1));
 const phrase=visible.map(item=>item.word).join(" ");
 const words=visible.length;
 const longest=Math.max(0,...visible.map(item=>item.word.length));
 return {phrase,words,group,motion:["fade","slide","drop","lift","soft"][group%5],
  density:longest>12||phrase.length>25?"compact":"normal"};
}
