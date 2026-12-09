/** Home presentation decisions are independent of the audio and microphone clocks. */
export type Edge="left"|"right"|"top"|"bottom";
type Point={x:number;y:number};
export function exitEdge(point:Point,velocity:Point,width:number,height:number):Edge|null{
 const speed=Math.hypot(velocity.x,velocity.y);
 if(speed<1850||!Number.isFinite(speed)||width<1||height<1)return null;
 const rim=Math.min(44,Math.max(24,Math.min(width,height)*.085));
 const edges:[Edge,number,number][]=[
  ["left",point.x,-velocity.x],["right",width-point.x,velocity.x],
  ["top",point.y,-velocity.y],["bottom",height-point.y,velocity.y]
 ];
 return edges.find(([,distance,outward])=>distance<=rim&&outward>=.83*speed)?.[0]??null;
}

export function avoidEdge(edge:Edge,w:number,h:number){
 const pad=Math.min(88,Math.min(w,h)*.19);
 return {left:edge==="right"?w-pad:0,right:edge==="left"?pad:w,
  top:edge==="bottom"?h-pad:0,bottom:edge==="top"?pad:h};
}

export const ambientTiming={invitation:3000,hold:3000,fade:1000,gap:500,intro:10000,rest:3000};
export function ambientStep(elapsed:number){
 const {fade,hold,gap,intro,rest}=ambientTiming;
 // The opening pair shares the middle white break. The longer pause doubles as the last fade.
 if(elapsed<intro){
  if(elapsed<hold)return {phase:"show",next:hold};
  if(elapsed<hold+fade)return {phase:"fade",next:hold+fade};
  if(elapsed<hold+fade+gap)return {phase:"white",next:hold+fade+gap};
  if(elapsed<intro-fade)return {phase:"show",next:intro-fade};
  return {phase:"fade",next:intro};
 }
 if(elapsed<intro+rest)return {phase:"white",next:intro+rest};
 const cycle=fade+hold+fade+gap;
 const at=elapsed-intro-rest;
 const start=intro+rest+Math.floor(at/cycle)*cycle;
 if(elapsed<start+fade+hold)return {phase:"show",next:start+fade+hold};
 if(elapsed<start+cycle-gap)return {phase:"fade",next:start+cycle-gap};
 return {phase:"white",next:start+cycle};
}

const greeting=/\b(?:hello|greetings?|greeting cards?|good (?:morning|evening|night)|welcome (?:back|to)|happy (?:birthday|holidays)|hello there|salaam alaikum|assalamu alaikum|eid mubarak|ramadan mubarak)\b/i;
export const africaRequest=(question:string)=>/\bafrica\b/i.test(question)&&
 !/\b(?:south africa|africa cup|out of africa|africa by|song|film|movie|album|book|team|league|brand)\b/i.test(question);
export const africaQueries=["Africa continent map","Sahara desert","Nile river","Africa Serengeti","Africa cities skyline"];
export function topicalTitle(title:string,question:string){
 if(!title||greeting.test(title)&&!greeting.test(question))return false;
 if(!africaRequest(question))return true;
 return /\b(?:africa|african|sahara|nile|serengeti|kilimanjaro|sahel|nairobi|cairo|marrakech|lagos|victoria falls|okavango|timbuktu)\b/i.test(title)
  &&!/\b(?:logo|merchandise|t[- ]shirt|coffee mug|album cover|african american|greeting|postcard|quote poster)\b/i.test(title);
}

type Photo={imageUrl:string;title:string};
const terms=(s:string)=>Array.from(new Set(s.toLowerCase().match(/[\p{L}]{3,}/gu)||[]))
 .filter(w=>!/^(?:the|and|for|you|from|this|that|with|about|have|which|what|when|there|their|show|images?|photos?|pictures?|here|these|more|would|some|like|also|into|your|they|then)$/.test(w));
/** Primary, three core beats and an optional closing visual. Never extend the spoken story. */
export function planHomeFrames<T extends Photo>(photos:readonly T[],question:string,passages:string[]){
 const seen=new Set<string>(),titles=new Set<string>();
 const candidates=photos.filter(p=>{
  const key=p.imageUrl.split(/[?#]/)[0],title=p.title.trim().toLowerCase();
  if(!key||!topicalTitle(title,question)||seen.has(key)||titles.has(title))return false;
  seen.add(key);titles.add(title);return true;
 });
 const spoken=passages.join(" ").toLowerCase();
 const focus=terms(question);
 const remaining=candidates.map((photo,index)=>{
  const label=photo.title.toLowerCase(),hits=terms(label).filter(w=>spoken.includes(w));
  const emphasis=hits.reduce((score,w)=>score+Math.min(4,spoken.split(w).length-1),0);
  const first=hits.reduce((pos,w)=>Math.min(pos,spoken.indexOf(w)),Infinity);
  const relevance=focus.filter(w=>label.includes(w)).length;
  return {photo,label,score:relevance*6+emphasis+(first<90?2:0)-index*.001};
 });
 const result:T[]=[];
 for(let slot=0;slot<5&&remaining.length;slot++){
  const words=terms(passages[Math.floor(slot*passages.length/Math.min(5,candidates.length))]||"");
  // A named detail in the active passage outranks another image of the broad topic.
  const score=(item:typeof remaining[number])=>item.score+words.filter(w=>item.label.includes(w))
   .reduce((n,w)=>n+(focus.includes(w)?8:16),0);
  remaining.sort((a,b)=>score(b)-score(a));
  result.push(remaining.shift()!.photo);
 }
 return result;
}

export function photoIntroduction(raw:string){
 const named=raw.trim().replace(/[.!?]+$/,"").replace(/^(?:an?|the)\s+/i,"");
 const moon=/^(?:earth['’]s )?moon$/i.test(named);
 const noun=moon?"the moon":/^(?:sun|earth|sky|ocean|kaaba|great wall of china|eiffel tower)$/i.test(named)?
  "the "+named:/^(?:an?|the) /i.test(raw)?raw:named;
 const offer=moon?"Would you like more detail about how the moon marks Islamic months?":
  "Would you like to explore this in more detail?";
 return "Here’s an image of "+noun+". "+offer;
}
export function photoContinuation(raw:string){
 const subject=raw.trim().replace(/[.!?]+$/,"").slice(0,110);
 if(!subject||/\b(?:my|our|private|personal|address|phone|password|account|secret)\b/i.test(subject))return "";
 if(/^(?:the )?(?:earth['’]s )?moon$/i.test(subject))
  return "Explain how the moon marks Islamic months using the verified meaning of Al-Baqarah 2:189. Cite the verse.";
 return "Tell me more about "+subject+". Add new facts, with sources. Include Islamic context only if directly relevant and verifiable.";
}

export function viewportBox(width:number,height:number,left:number,top:number){
 return {width:Math.max(1,Math.floor(width)),height:Math.max(1,Math.floor(height)),
  left:Math.max(0,Math.round(left)),top:Math.max(0,Math.round(top))};
}
