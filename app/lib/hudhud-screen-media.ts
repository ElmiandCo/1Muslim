/**
 * Public film/TV illustration subjects extracted only from bounded, visible
 * titles. No full spoken query, answer, history or profile leaves the browser.
 * Movie posters remain externally hosted source-linked search results; this
 * module does not generate artwork or claim license ownership.
 */
export type HudHudScreenTitle={title:string;year:string|null;start:number};
const PRIVATE=/\b(?:my child|my spouse|private|confidential|password|passcode|account number|street address|medical|diagnosis|email address|phone number|ssn|secret|payment)\b|@|\b\d{6,}\b/i;
const NO_MEDIA=/\b(?:no\s+(?:images?|photos?|posters?|pictures?)|without\s+(?:images?|photos?|posters?|pictures?)|text[- ]only)\b/i;
const SACRED=/\b(?:prophet\s+(?:muhammad|musa|isa|ibrahim|adam|noah)|messenger\s+of\s+allah|qur['’]?an|surah|ayah|hadith)\b/i;
const FILM_CONTEXT=/\b(?:movies?|films?|cinema|filmography|movie\s+(?:posters?|covers?|artwork)|theatrical\s+posters?|film\s+series|franchise|screen\s+posters?|tv\s+(?:shows?|series))\b/i;
const PREFIX=/^(?:(?:hey|okay|ok|hudhud)[,:]?\s*)*(?:(?:please|chronologically|in\s+order|all\s+of)\s+)*(?:(?:show|tell|give|find|list|display|pull\s+up|search|explain|compare|watch|see|get|name|identify)\s+(?:me|us\s+)?|(?:what|which)\s+(?:are|is|were)\s+|(?:can|could|would)\s+you\s+(?:show|find|list|name)\s+(?:me\s+)?)?(?:(?:all|the|every|each|main|latest)\s+)*/i;
const END_FILLER=/\s+(?:in\s+(?:chronological|release|story)\s+order|chronologically|in\s+order|timeline|watch\s+order|release\s+order)$/i;
const STOP_TITLE=/^(?:movies?|films?|film|cinema|pictures?|posters?|covers?|popular|latest|good|great|best|top|new|old|scary|funny|favorite|chronological|chronologically|these|those|some|any|all|list|watch)$/i;
const cleanTitle=(value:string)=>value.trim().replace(/\s+/g," ")
 .replace(/^(?:the\s+)(?=\S)/i,"").trim();

/** A franchise/title, not an arbitrary movie-related sentence. */
export function hudHudScreenMediaSeries(question:string):string|null{
 const q=question.trim().slice(0,300);
 if(!q||PRIVATE.test(q)||NO_MEDIA.test(q)||SACRED.test(q)||!FILM_CONTEXT.test(q))return null;
 const clean=q.replace(/[?!.,]+$/,"").replace(/\s+/g," ");
 const before=/^(.{2,145}?)\s+(?:movies?|films?|film\s+series|franchise|movie\s+(?:posters?|covers?|artwork)|theatrical\s+posters?|tv\s+(?:shows?|series))\b/i.exec(clean)?.[1];
 const after=/\b(?:posters?|covers?|films?|movies?)\s+(?:of|from|for|about)\s+(.{3,90})$/i.exec(clean)?.[1];
 const input=(before||after||"").replace(PREFIX,"").replace(END_FILLER,"").trim();
 if(!input||input.length>75||input.split(/\s+/).length>9||STOP_TITLE.test(input))return null;
 // A generic request for movies of a genre is not a named film franchise.
 if(/^(?:how|why|what|which|where|when|any|some|all|movies?|films?|best|top|new|old|funny|scary|action|romantic|popular|upcoming|recent|different|many)\b/i.test(input))return null;
 if(!/[A-Za-z]{2}/.test(input)||/[\r\n\\<>]/.test(input))return null;
 return cleanTitle(input).slice(0,70)||null;
}
const titlePattern=/^(.{3,96}?)\s*[([]\s*((?:19[3-9]\d|20[0-3]\d))\s*[)\]]/;
const NOT_HEADING=/^(?:released|the\s+film\s+was|this\s+movie|directed|starring|it\s+stars|plot|the\s+first\s+time|in\s+the\s+year)\b/i;
/** Screen titles are read from actual numbered/headed response lines, never
 * fabricated as a list of assumed franchise installments. */
export function hudHudScreenTitles(question:string,answer:string,limit=8):HudHudScreenTitle[]{
 if(!hudHudScreenMediaSeries(question)||!answer.trim())return [];
 const out:HudHudScreenTitle[]=[],seen=new Set<string>();
 const capped=answer.slice(0,9000);
 for(const match of capped.matchAll(/(?:^|\n)([^\n]{3,180})/g)){
  const raw=match[1],at=(match.index||0)+(match[0].startsWith("\n")?1:0);
  const head=raw.trim().replace(/^#{1,5}\s*/,"").replace(/^[-•]\s*/,"")
   .replace(/^\*{1,2}(?=\d)/,"").replace(/^\d{1,2}[.)]\s*/,"")
   .replace(/^\*{1,2}/,"").trim();
  const hit=titlePattern.exec(head);
  if(!hit)continue;
  const title=hit[1].replace(/\*+$/,"").replace(/\s+[-–—:]$/,"").trim();
  if(NOT_HEADING.test(title)||title.split(/\s+/).length>12||title.length>85||
   !/[A-Za-z]{3}/.test(title))continue;
  const key=title.toLowerCase()+"|"+hit[2];
  if(seen.has(key))continue;
  const titleStart=raw.indexOf(title);
  if(titleStart<0)continue;
  seen.add(key);out.push({title,year:hit[2],start:at+titleStart});
  if(out.length>=Math.max(1,Math.min(limit,12)))break;
 }
 return out;
}
/** Search query contains only a short public screen title and optionally its
 * source-stated year, plus genre words—not the conversation or synopsis. */
export function hudHudScreenPosterQuery(title:string,year:string|null=null):string{
 return [title,year,"movie poster"].filter(Boolean).join(" ").replace(/\s+/g," ").slice(0,115);
}
export function hudHudScreenPosterTopics(question:string,answer:string):string[]{
 const series=hudHudScreenMediaSeries(question);
 if(!series)return [];
 const headings=hudHudScreenTitles(question,answer,9);
 return [...new Set([
  hudHudScreenPosterQuery(series),
  ...headings.map(entry=>hudHudScreenPosterQuery(entry.title,entry.year)),
  ...hudHudScreenCastActors(question,answer,4).map(entry=>hudHudScreenActorQuery(entry.name))
 ])].slice(0,10);
}
/** Optional sourced portraits for ACTORS explicitly named in the public
 * answer. Character names and unverified assumptions never become search
 * subjects; only exact credited names following a cast/role label qualify. */
export type HudHudScreenActor={name:string;start:number};
const PERSON_NAME="[A-Z][a-zA-Z'’.-]{1,22}(?:[ \\t]+[A-Z][a-zA-Z'’.-]{1,22}){1,3}";
const actorPattern=new RegExp(
 "\\b(?:played|portrayed|voiced)\\s+by\\s+("+PERSON_NAME+")|"+
 "\\b("+PERSON_NAME+")\\s+(?=plays\\b|portrays\\b|as\\s+[A-Z])","g");
const castLine=/\b(?:starring|cast\s*(?:includes|:)|actors?\s*:)\s*([^\n.!?]{6,140})/gi;
const NOMINATIVE=/^(?:The|A|An|These|They|One|First|Second|Third|Marvel|Studios|Avengers)\b/;
export function hudHudScreenCastActors(question:string,answer:string,limit=4):HudHudScreenActor[]{
 if(!hudHudScreenMediaSeries(question)||!answer.trim())return [];
 const text=answer.slice(0,6000),seen=new Set<string>(),out:HudHudScreenActor[]=[];
 const add=(name:string,start:number)=>{
  const clean=name.trim().replace(/[.,:;]+$/,"").replace(/\s+/g," ");
  const key=clean.toLowerCase();
  if(clean.split(/\s+/).length<2||NOMINATIVE.test(clean)||seen.has(key))return;
  if(/\b(?:Avengers|America|Ultron|Wakanda|Infinity|Endgame|Man|Woman|Thor|Loki|Thanos)\b/i.test(clean))return;
  seen.add(key);out.push({name:clean,start});
 };
 for(const match of text.matchAll(actorPattern)){
  const value=match[1]||match[2];
  if(value)add(value,(match.index||0)+match[0].indexOf(value));
 }
 for(const line of text.matchAll(castLine)){
  const people=line[1],start=(line.index||0)+line[0].indexOf(people);
  const expression=new RegExp(PERSON_NAME,"g");
  for(const found of people.matchAll(expression))add(found[0],start+(found.index||0));
 }
 return out.sort((a,b)=>a.start-b.start).slice(0,Math.max(1,Math.min(limit,6)));
}
export function hudHudScreenActorQuery(name:string):string{
 return (name.trim()+" actor portrait").slice(0,110);
}
const parseActor=/^(.{3,85}?)\s+actor\s+portrait$/i;
export function hudHudScreenPortraitSubject(query:string):{name:string}|null{
 const found=parseActor.exec(query.trim());
 return found?{name:found[1].trim()}:null;
}
export function hudHudScreenPortraitCaptionMatches(caption:string,person:{name:string}):boolean{
 if(!caption||!person.name||MERCH.test(caption))return false;
 const name=normalize(person.name),source=normalize(caption);
 return name.length>=5&&(" "+source+" ").includes(" "+name+" ")&&
  /\b(?:portrait|photograph|photo|headshot|actor|actress|premiere|red\s+carpet)\b/i.test(caption);
}
const parsePoster=/^(.{2,90}?)\s+(?:(19[3-9]\d|20[0-3]\d)\s+)?(?:official\s+)?(?:movie|film|tv)\s+(?:posters?|covers?|key\s+art)$/i;
export function hudHudScreenPosterSubject(query:string):{title:string;year:string|null}|null{
 const m=parsePoster.exec(query.trim());
 return m?{title:m[1].trim(),year:m[2]||null}:null;
}
const normalize=(v:string)=>v.toLowerCase().normalize("NFKD")
 .replace(/[\u0300-\u036f]/g,"").replace(/&(?:amp|#38);?/g," and ")
 .replace(/[^a-z0-9]+/g," ").replace(/\s+/g," ").trim();
const MERCH=/\b(?:toy\s+sale|toys?|lego|legos|minifigures?|plush|figurine|mugs?|shirts?|tshirts?|t-shirts?|socks?|action\s+figures?|cake\s+topper|costumes?|stickers?|funko|wallpaper|fan\s+edit|fan\s+art|cosplay|playset|3d\s+render|unboxing)\b/i;
const VISUAL_TYPE=/\b(?:poster|one.?sheet|cover\s*art|cover|key\s*art|theatrical\s*artwork|promo\s*artwork)\b/i;
/** Validate source-caption agreement, including exact subtitle/year. A poster
 * of another installment never illustrates the current narrated movie. */
export function hudHudScreenPosterCaptionMatches(caption:string,subject:{title:string;year:string|null}):boolean{
 if(!caption||!subject.title||MERCH.test(caption)||!VISUAL_TYPE.test(caption))return false;
 const title=normalize(cleanTitle(subject.title)),source=normalize(caption);
 if(!title||!(" "+source+" ").includes(" "+title+" "))return false;
 const years=[...new Set(caption.match(/\b(?:19[3-9]\d|20[0-3]\d)\b/g)||[])];
 if(subject.year){
  // Reject known conflicts outright. A source may omit the year even when
  // it names the exact distinctive sequel title and says "poster".
  if(years.length&&(!years.includes(subject.year)||years.some(year=>year!==subject.year)))return false;
  if(!years.length){
   const words=title.split(" ");
   if(words.length<=1){
    // For one-word originals, require poster immediately after the film
    // name, not a sequel subtitle accidentally sharing the franchise word.
    const after=source.slice(source.indexOf(title)+title.length).trim();
    if(!/^(?:(?:official|theatrical|marvel|studios?|movie|film)\s+){0,3}(?:poster|cover|one\s+sheet|key\s+art)\b/.test(after))return false;
   }
  }
 }
 return true;
}
