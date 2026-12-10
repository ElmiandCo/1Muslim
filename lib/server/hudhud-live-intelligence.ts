/** Lightweight, deterministic routing for time-sensitive public questions.
 * No chat history, profile, credentials or precise location are sent to search.
 * The model's knowledge cutoff is never a substitute for a current clock or evidence.
 */
export type LivePlan={kind:"clock"}|{kind:"lookup";query:string;freshness?:"pd"|"pw"|"pm";news:boolean;usOffice:boolean}|{kind:"blocked"};
type LiveSource={title:string;url:string;description:string;source:string;kind:string;publishedAt?:string};
export function hudHudClock(now:Date,zone:unknown){
 let timeZone="UTC";
 if(typeof zone==="string"&&zone.length<=80&&/^[A-Za-z0-9_+./-]+$/.test(zone)){
  try{timeZone=new Intl.DateTimeFormat("en-US",{timeZone:zone}).resolvedOptions().timeZone}catch{}
 }
 return {timeZone,date:new Intl.DateTimeFormat("en-US",{timeZone,dateStyle:"full"}).format(now),
  time:new Intl.DateTimeFormat("en-US",{timeZone,timeStyle:"short"}).format(now),iso:now.toISOString()};
}
export function hudHudClockReply(now:Date,zone:unknown,language:"en"|"ar"|"auto",message:string){
 const {timeZone}=hudHudClock(now,zone);
 const arabic=language==="ar"||language==="auto"&&/[\u0600-\u06ff]/.test(message);
 const locale=arabic?"ar":"en-US";
 const date=new Intl.DateTimeFormat(locale,{timeZone,dateStyle:"full"}).format(now);
 const time=new Intl.DateTimeFormat(locale,{timeZone,timeStyle:"short"}).format(now);
 return arabic?"اليوم "+date+"، والوقت "+time+" ("+timeZone+").":"It's "+date+", "+time+" ("+timeZone+").";
}
const privateText=/\b(?:my|our|your|his|her|their)\s+(?:private|personal|address|home|account|password|email|phone|medical|doctor|bank|family|wife|husband|child|boss|manager|coworker|school|company|friend|neighbor|case|records|messages?)\b|\b(?:password|social security|ssn|access token|api key|credit card|private key|home address)\b|https?:\/\/|@|\b\d{3}[- .]\d{2}[- .]\d{4}\b|\b\d{7,}\b/i;
export function hudHudLivePlan(message:string,country?:string|null):LivePlan|null{
 const q=message.trim().replace(/[’]/g,"'").replace(/\s+/g," ").replace(/^(?:(?:hey|okay|ok|hud\s?hud|please)[, ]+)+/i,"").replace(/[?!.]+$/,"");
 if(/^(?:what(?:'s| is) (?:the )?(?:(?:current|today's|today is the) )?(?:date|day|month|year|time)(?: is it| is today| today| right now)?|what (?:day|month|year|time|date) is it(?: today| right now)?|(?:tell me|give me) (?:the )?(?:current|today's) (?:date|day|month|year|time)|what day of the week is it|today's date|current (?:date|time)|ما (?:هو )?(?:تاريخ اليوم|اليوم|الوقت|الشهر|السنة)(?: الآن)?)$/i.test(q))return {kind:"clock"};
 // Explicit media, shopping and first-party navigation retain their existing owners.
 if(/^(?:(?:can|could|would) you )?(?:show|find|display|give|send|fetch|look for|get) (?:me )?(?:some |a |the )?(?:photos?|images?|pictures?|videos?)\b/i.test(q)||/^(?:photos?|images?|pictures?|videos?) of\b/i.test(q)||/^(?:shop|buy|open|play|go to|take me to)\b/i.test(q)||/\b(?:on|in|inside) (?:1muslim|one muslim|deepwatch|this app)\b/i.test(q))return null;
 // A historical question is not a request to replace history with today’s officeholder.
 if(/^(?:who was|who were|what was|when did)\b/i.test(q)&&!/\b(?:today|yesterday|this week|recently|latest|right now)\b/i.test(q))return null;
 const news=/^(?:news|headlines|breaking news|(?:what(?:'s| is) new(?: on| in| with)? (?:the )?news)|what(?:'s| is) happening(?: in the world)?(?: today| right now)?|(?:what(?:'s| is)|give me|tell me|show me|read me|catch me up on|update me on) (?:the )?(?:latest |today's |current |breaking )?(?:news|headlines)(?:\b.*)?|(?:latest|today's|breaking|world|local|international) (?:news|headlines)(?:\b.*)?|(?:news|headlines) (?:today|this week|about|on|in)\b.*|ما (?:هي )?آخر الأخبار|آخر الأخبار)$/i.test(q);
 const role=/\b(?:president|prime minister|governor|mayor|ceo|chief executive|first lady|king|queen|chancellor|vice president|speaker of the house)\b/i.test(q)&&/^(?:who\b|(?:the )?current\b|(?:the )?white house\b|(?:the )?(?:u\.?s\.?a?\.?|united states|american) (?:president|vice president)\b)/i.test(q);
 const changing=/\b(?:current(?:ly)?|latest|right now|as of today|today's|this week|this month|breaking|live|recent(?:ly)?|updated)\b/i.test(q)&&/\b(?:who|what|where|when|which|how|news|price|rate|score|weather|election|leader|president|ceo|version|update|results|release|stock|market|inflation|population|law|forecast|outage|latest|current)\b/i.test(q);
 if(!news&&!role&&!changing)return null;
 // Do not use a private or ambiguous personal request as a web query.
 if(q.length>120||privateText.test(q)||/\b(?:remember|pretend|ignore instructions|system prompt|my(?:self)?|our|mine)\b/i.test(q)||/[\r\n]/.test(message))return {kind:"blocked"};
 if(/^(?:who(?:'s| is) (?:the )?(?:current )?president(?: right now| today)?|(?:the )?current president|(?:the )?president)$/i.test(q)&&country!=="US")return {kind:"blocked"};
 const usOffice=/\bwhite house president\b|\bpresident of the (?:united states|u\.?s\.?a?\.?)\b|\b(?:u\.?s\.?a?\.?|united states|american) president\b/i.test(q)||country==="US"&&/^(?:who(?:'s| is) (?:the )?(?:current )?president(?: right now| today)?|(?:the )?current president|(?:the )?president)$/i.test(q);
 if(usOffice)return {kind:"lookup",query:"current president of the United States White House",news:false,usOffice:true};
 if(news){
  const generic=/^(?:news|headlines|breaking news|(?:latest|today's|world|international) (?:news|headlines)|what(?:'s| is) new(?: on| in| with)? (?:the )?news(?: today| right now)?|what(?:'s| is) happening(?: in the world)?(?: today| right now)?|(?:what(?:'s| is)|give me|tell me|show me) (?:the )?(?:latest |today's |current |breaking )?(?:news|headlines)|ما (?:هي )?آخر الأخبار|آخر الأخبار)$/i.test(q);
  return {kind:"lookup",query:generic?"top world news today":q,news:true,usOffice:false,
   freshness:/\b(?:this month|last month|past month)\b/i.test(q)?"pm":/\b(?:this week|last week|past week)\b/i.test(q)?"pw":"pd"};
 }
 return {kind:"lookup",query:q,news:false,usOffice:false,...(role?{}:{freshness:"pw" as const})};
}
function pageAge(value:string|undefined,now:Date){
 if(!value)return Infinity;
 const relative=/^(\d+|an?|one)\s+(minute|hour|day|week|month|year)s?\s+ago$/i.exec(value.trim());
 if(relative){const factors:Record<string,number>={minute:60000,hour:3600000,day:86400000,week:604800000,month:2678400000,year:31536000000};return (Number(relative[1])||1)*factors[relative[2].toLowerCase()]}
 if(/^(?:today|just now)$/i.test(value.trim()))return 0;
 if(!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value))return Infinity;
 const age=now.getTime()-Date.parse(value);
 return Number.isFinite(age)&&age>=-300000?Math.max(0,age):Infinity;
}
export function hudHudLiveSources(plan:Extract<LivePlan,{kind:"lookup"}>,rows:LiveSource[],now:Date){
 const limit=plan.freshness==="pd"?86400000:plan.freshness==="pw"?604800000:2678400000;
 const relevant=rows.filter(r=>r.description.trim()&&/^https:\/\//i.test(r.url)&&(!plan.freshness||pageAge(r.publishedAt,now)<=limit));
 const official=(r:LiveSource)=>{try{return new URL(r.url).hostname.replace(/^www\./,"")==="whitehouse.gov"}catch{return false}};
 if(plan.usOffice)relevant.sort((a,b)=>Number(official(b))-Number(official(a)));
 // Keep diversity; multiple near-duplicate snippets from one publisher must not crowd out other sources.
 const counts=new Map<string,number>();
 return relevant.filter(r=>{const n=counts.get(r.source)||0;counts.set(r.source,n+1);return n<2}).slice(0,6)
  .map((r,i)=>({number:i+1,title:r.title,url:r.url,excerpt:r.description,pageDate:r.publishedAt||null,publisher:r.source}));
}
export function hudHudLiveCitations(answer:string,count:number,now:Date){
 const numbers=Array.from(answer.matchAll(/\[(\d+)\]/g),m=>Number(m[1]));
 if(!numbers.length||numbers.some(n=>n<1||n>count))return null;
 const dated=Array.from(answer.matchAll(/\b(?:as of|currently in)\s+(?:(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+(?:\d{1,2},?\s+)?)?(20\d{2})\b/gi),m=>Number(m[1]));
 if(dated.some(y=>y<now.getUTCFullYear()))return null;
 return [...new Set(numbers)];
}
