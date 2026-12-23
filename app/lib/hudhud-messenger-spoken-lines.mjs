/**
 * TTS-driven, fixed-layout readable caption LINES for HudHud's white Home dock.
 * Split against the COMPLETE source sentence before speaking starts. Each
 * displayed line is one unit: new words reveal inside reserved slots, without
 * shifting the neighboring words left or jumping them onto another row.
 * No future word is visible and this never changes speech, transcripts or audio.
 */
const tokensOf=text=>[...String(text||"").matchAll(/\S+/gu)]
 .map((match,index)=>({text:match[0],start:match.index??0,index}));

export function hudHudMessengerSpokenLines(
 text,spokenChar,firstSeen,now,maximum=3,lifetimeMs=6200
){
 if(!Number.isFinite(spokenChar)||spokenChar<=0||!Number.isFinite(now))return [];
 const source=String(text||"");
 const tokens=tokensOf(source);
 if(!tokens.length)return [];
 const offset=Math.min(source.length,Math.max(0,spokenChar));
 let lastSpoken=-1;
 for(const token of tokens){if(token.start<offset)lastSpoken=token.index;else break}
 if(lastSpoken<0)return [];
 const groups=[];
 let from=0;
 while(from<tokens.length){
  let to=from,characters=0;
  while(to<tokens.length){
   const word=tokens[to].text,prev=tokens[to-1]?.text||"";
   const size=word.length+(to>from?1:0);
   // First decide the line break from the final sentence, not each frame.
   if(to>from&&(to-from>=4||characters+size>23||/[.!?;:]$/u.test(prev)))break;
   characters+=size;to++;
   if(/[.!?;:]$/u.test(word))break;
  }
  if(to===from)to++;
  groups.push({start:from,end:to});
  from=to;
 }
 const latest=groups.findLastIndex(group=>group.start<=lastSpoken);
 if(latest<0)return [];
 const visible=[];
 for(let i=0;i<=latest;i++){
  const group=groups[i],first=tokens[group.start];
  const key="line:"+group.start+":"+first.text;
  let born=firstSeen.get(key);
  if(born===undefined){
   // If the TTS cursor jumped ahead on one callback, stage already-spoken
   // lines farther up instead of stacking every newly discovered line at y=0.
   const spacing=lifetimeMs===4000?825:1100;
   born=now-(latest-i)*spacing;
   firstSeen.set(key,born);
  }
  const ageMs=Math.max(0,now-born);
  if(ageMs>=lifetimeMs)continue;
  const slots=tokens.slice(group.start,group.end).map(token=>({
   text:token.text,spoken:token.index<=lastSpoken,index:token.index
  }));
  visible.push({key,index:i,ageMs,slots,
   text:slots.filter(slot=>slot.spoken).map(slot=>slot.text).join(" "),
   fullText:slots.map(slot=>slot.text).join(" ")});
 }
 return visible.slice(-Math.max(1,Math.min(4,Math.floor(maximum)||3)));
}
