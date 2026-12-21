import {hudHudExactPublicEntityCues} from "./hudhud-exact-public-entities.ts";
import {hudHudPublicPersonMention} from "./hudhud-live-followup.ts";
import {hudHudProphetVisual} from "./hudhud-prophet-visual.ts";

export type PersonCue={scene:number;start:number;name:string;role:string};
type Passage={narration:string;kind:string};
const sensitive=/@|\b\d{6,}\b|\b(?:my|our|your|private|personal|neighbor|patient|classmate|colleague|coworker|friend|profile|account|password|passcode|address|phone|email|confidential|diagnosis|medical|ssn|text[- ]only|just text|do not show|don.t show|(?:no|without) (?:images?|pictures?|photos?))\b/i;
const ambiguous=/\b(?:which .{0,40} do you mean|could refer to|may refer to|several people|multiple people|more than one person|can you clarify|not sure who|could you clarify)\b/i;
const presidents=[
 "George Washington","John Adams","Thomas Jefferson","James Madison","James Monroe","John Quincy Adams",
 "Andrew Jackson","Martin Van Buren","William Henry Harrison","John Tyler","James K. Polk","Zachary Taylor",
 "Millard Fillmore","Franklin Pierce","James Buchanan","Abraham Lincoln","Andrew Johnson","Ulysses S. Grant",
 "Rutherford B. Hayes","James A. Garfield","Chester A. Arthur","Grover Cleveland","Benjamin Harrison",
 "Grover Cleveland","William McKinley","Theodore Roosevelt","William Howard Taft","Woodrow Wilson",
 "Warren G. Harding","Calvin Coolidge","Herbert Hoover","Franklin D. Roosevelt","Harry S. Truman",
 "Dwight D. Eisenhower","John F. Kennedy","Lyndon B. Johnson","Richard Nixon","Gerald Ford","Jimmy Carter",
 "Ronald Reagan","George H. W. Bush","Bill Clinton","George W. Bush","Barack Obama","Donald Trump",
 "Joe Biden","Donald Trump"
];
const ordinalWords="first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth".split(" ");
const ordinal=/\b(\d{1,2}(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth)\b/gi;
const office=/\b(?:(?:U\.?S\.?A?\.?|American|United States)\s+presidents?|presidents? of (?:the )?(?:United States|U\.?S\.?A?\.?|America))\b/i;
const rolePattern=/\b(president|prime minister|scientist|physicist|chemist|mathematician|astronaut|engineer|inventor|historian|physician|scholar|philosopher|poet|author|writer|novelist|activist|politician|artist|painter|composer|singer|musician|actor|actress|director|athlete|footballer|basketball player|tennis player|journalist|entrepreneur|founder|architect|explorer|educator|economist|biologist|astronomer|leader|king|queen|sultan|caliph|imam)s?\b/i;
const properName=/(?<![\p{L}\p{N}])(?:\p{Lu}[\p{L}’'-]+|\p{Lu}\.)(?:\s+(?:(?:al|von|van|de|da|bin|ibn)\s+)?(?:\p{Lu}[\p{L}’'-]+|\p{Lu}\.)){1,4}(?![\p{L}\p{N}])/gu;
const nonPerson=/\b(?:United States|New York|World War|White House|University|School|College|Museum|House|City|Company|Foundation|Republic|Kingdom|America|Europe|Africa|Asia|Nobel Prize|Civil War|National|South|North|East|West|Mount|Islamic|Empire|Court|Government|Society|Party|First|Second|Third|Fourth|Fifth|The|This|He|She|They|His|Her|Who|What|How|Where|When|Why|Which|Tell|About|Show|Did|Was|Were|And|During|In|For|From|Of)\b/;
export function publicPortraitName(name:string){
 return name.length<=76&&!sensitive.test(name)&&!nonPerson.test(name)&&
  /^[\p{Lu}][\p{L}’'.-]*(?: (?:[\p{Lu}][\p{L}’'.-]*|al|von|van|de|da|bin|ibn)){1,6}$/u.test(name)&&
  !hudHudProphetVisual(name);
}
export function publicPortraitRole(role:string){
 return role===""||rolePattern.exec(role)?.[0]===role;
}
function ordinalCues(text:string,context:string,scene:number):PersonCue[]{
 if(!office.test(context))return [];
 const result:PersonCue[]=[];
 for(const m of text.matchAll(ordinal)){
  const start=m.index!,tail=text.slice(start+m[0].length,start+m[0].length+75);
  if(/(?:twenty|thirty|forty)[ -]$/i.test(text.slice(0,start)))continue;
  if(!/^(?:\s*(?:,|and|&)\s*(?:the )?\w+){0,3}\s+(?:(?:U\.?S\.?A?\.?|American|United States)\s+)?presidents?\b/i.test(tail))continue;
  const n=parseInt(m[0],10)||ordinalWords.indexOf(m[0].toLowerCase())+1;
  if(presidents[n-1])result.push({scene,start,name:presidents[n-1],role:"president"});
 }
 return result;
}

// Extract candidates locally from public narration only. Unknown names must
// have a biographical role, checked independently against the public record.
// A question can supply context but its unreviewed free text is never sent.
export function personTimeline(question:string,scenes:readonly Passage[]):PersonCue[]{
 const answer=scenes.map(s=>s.narration).join(" ").slice(0,7000);
 const context=question+" "+answer;
 if(!question||sensitive.test(context)||ambiguous.test(context)||hudHudProphetVisual(question,answer))return [];
 const officeContext=office.test(context)||(/\bpresidents?\b/i.test(context)&&/\bJohn Adams\b/i.test(answer)&&/\bJames Monroe\b/i.test(answer));
 const requested=ordinalCues(question,context,0);
 const cues:PersonCue[]=[];
 let remaining=7000;
 for(const [scene,part] of scenes.entries()){
  if(remaining<=0)break;
  const text=part.narration.slice(0,remaining);
  remaining-=text.length;
  if(part.kind!=="answer"&&part.kind!=="passage")continue;
  const names=hudHudExactPublicEntityCues(question,text,20).filter(c=>c.kind==="person")
   .map(c=>c.query);
  const known=hudHudPublicPersonMention(text);
  if(known)names.push(known);
  if(officeContext)names.push(...presidents);
  const candidates:PersonCue[]=[];
  for(const name of new Set(names)){
   const rx=new RegExp("(?<![\\p{L}])"+name.replaceAll(".","\\.?")+"(?![\\p{L}])","giu");
   for(const m of text.matchAll(rx)){
    const suffix=text.slice(m.index!+m[0].length);
    if(/^\s+(?:University|School|Bridge|Museum|Airport|Foundation|Park|Highway|Memorial|Monument|Institute|Carver)\b/.test(suffix))continue;
    candidates.push({scene,start:m.index!,name,role:officeContext&&presidents.includes(name)?"president":""});
   }
  }
  for(const m of text.matchAll(properName)){
   const name=m[0].replace(/^(?:The |Dr\. |Professor |President |King |Queen |Imam |Sir |In |And |Then |Next |First |Second |Finally )+/,"").trim().replace(/[’']s$/,"");
   if(!publicPortraitName(name))continue;
   const start=m.index!+m[0].indexOf(name);
   const before=text.slice(Math.max(0,start-65),start).split(/[.!?;]/).pop()||"";
   const after=text.slice(start+name.length,start+name.length+105).split(/[.!?;]/)[0];
   if(/^\s+(?:University|Foundation|Museum|Memorial|Airport|Bridge|School)\b/i.test(after))continue;
   const role=(after.match(rolePattern)||before.match(rolePattern)||question.match(rolePattern))?.[1]?.toLowerCase();
   if(!role&&!/^\s*(?:\(\d{4}[–—-]|(?:was |is )?born (?:in |on )?\d{4}\b)/i.test(after))continue;
   candidates.push({scene,start,name,role:role||""});
  }
  // Prefer an explicit name to an ordinal restatement in the same sentence.
  for(const cue of ordinalCues(text,context,scene)){
   if(!candidates.some(c=>c.name===cue.name))candidates.push(cue);
  }
  candidates.sort((a,b)=>a.start-b.start||b.name.length-a.name.length);
  for(const cue of candidates){
   const last=cues.at(-1);
   if(last?.scene===scene&&(last.name===cue.name||cue.start===last.start))continue;
   cues.push(cue);
  }
 }
 if(!cues.length&&requested.length===1&&scenes.length&&/^(?:answer|passage)$/.test(scenes[0].kind)&&/\b(?:he|his|served|president|term)\b/i.test(answer))
  return [{...requested[0],start:0}];
 return cues;
}

export function spokenPerson(cues:readonly PersonCue[],scene:number,offset:number){
 const here=cues.filter(c=>c.scene===scene);
 // An opening introduction may precede the first name. Never jump forward
 // to a second person merely because their portrait finished downloading.
 return here.filter(c=>c.start<=offset).at(-1)??(here[0]===cues[0]?here[0]:undefined);
}
