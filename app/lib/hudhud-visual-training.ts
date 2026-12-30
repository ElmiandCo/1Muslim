import {HUDHUD_DOG_CAPTION,HUDHUD_PUBLIC_PHOTO_TOPICS,hudHudPublicBeatFocus} from "./hudhud-public-scene-topics.ts";
import {actTopic,restrictedInterim} from "./hudhud-act-first.ts";

// Only bounded, public concepts leave the speech recognizer. A free-form
// correction is private metadata and is never a provider query.
export const visualVersion="visual-5.0.1";
export const catalog:Record<string,string[]>={
 Animals:["dog","squirrel","cat","pelican","elephant","giraffe","butterfly","horse","dolphin","penguin","lion","zebra","camel","whale","blue whale","red panda","sea lion","mountain lion","polar bear"],
 Plants:["sunflower","oak tree","cactus","rose","palm tree"],People:["scientist","farmer","teacher","astronaut"],
 Geography:["waterfall","mountain","forest","desert","Egypt","Eiffel Tower","glacier","ocean"],
 Products:["bicycle","running shoes","wristwatch","sunglasses"],Technology:["iPhone 18 Pro","laptop","keyboard","camera","telescope"],
 Colors:["red rose","blue car","yellow flower","green apple"],Objects:["umbrella","chair","pencil","lantern"],
 Food:["banana","mango","bread","strawberry","orange fruit"],Science:["moon","Mars","solar system","volcano"],
 History:["pyramids of Giza","Great Wall of China","Roman Colosseum"],Architecture:["mosque","bridge","lighthouse"]
};
export const concepts=Object.values(catalog).flat();
const words=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export function categoryOf(s:string){return Object.keys(catalog).find(k=>catalog[k].some(t=>words(t)===words(s)))||"Other"}
export const productReference={model:"iPhone 18 Pro",source:"https://www.apple.com/iphone/",checked:"2026-12-09",expires:"2027-03-09"};
const recent=/\b(latest|current|new|newest|modern|today|upcoming|recent)\b/i;
const apple=/\b(apple (?:products?|devices?|phones?|technology|releases?|hardware)|iphones?|apple['’]s (?:new|latest|current))\b/i;
const colors=/\b(white|black|red|blue|yellow|green|orange|silver|purple|pink|brown|gray|grey|gold)\b/i;
// Compound names are indivisible. Never infer the species from a bare
// adjective or transfer a positive vote to another product or animal.
const specific=[
 ["red panda",/\b(?:red pandas?|ailurus fulgens)\b/],["blue whale",/\b(?:blue whales?|balaenoptera musculus)\b/],
 ["sea lion",/\bsea lions?\b/],["mountain lion",/\b(?:mountain lions?|cougars?|puma concolor)\b/],
 ["polar bear",/\b(?:polar bears?|ursus maritimus)\b/],
 ["laptop",/\b(?:laptops?|notebook computers?|macbooks?)\b/],
 ["headphones",/\b(?:headphones|headsets|earphones)\b/],
 ["bicycle",/\b(?:bicycles?|bikes?)\b/],["car",/\b(?:cars?|automobiles?|sedans?|suvs?)\b/],
 ["running shoes",/\b(?:running shoes?|running sneakers?|trainers)\b/]
] as const;
const cameraCredit=/\b(?:shot (?:on|with)|taken (?:on|with|using|by)|captured (?:on|with)|photographed (?:on|with)|iphone (?:\d{1,2} )?(?:pro )?(?:max )?(?:photography|photo walk|camera sample|sample shot))\b/;
const animals=[
 ["squirrel",/\bsquirrels?\b/i],["pelican",/\bpelicans?\b/i],
 ["dog",HUDHUD_DOG_CAPTION],
 ["cat",/\b(cats?|kittens?|tabb(?:y|ies)|kitt(?:y|ies))\b/i]
] as const;
const forbidden=/\b(hot dogs?|snoop dogg?|dog tags?|dogwood|squirrel (?:monkey|fish)|catfish|cat scan|logo|stuffed toy|mascot)\b/i;
export function subjectOf(raw:string){
 const q=words(raw);
 // Broad family travel is a multi-activity context, not an exact vehicle lock.
 if(hudHudPublicBeatFocus(raw)?.id==="family-road-trip"&&!colors.test(raw)&&!/\b(?:ferrari|porsche|lamborghini|mustang|toyota|bmw|tesla|honda|mercedes|19\d{2}|20\d{2})\b/i.test(raw))return "";
 if(apple.test(raw)){
  const model=q.match(/\biphone\s*\d{1,2}(?:e| pro max| pro| plus| mini)?\b/i)?.[0];
  if(model)return model;
  if(recent.test(q))return "current Apple product";
 }
 const explicit=q.match(/\b(?:galaxy s\d{2}(?: ultra)?|macbook (?:air|pro) m\d)\b/)?.[0];
 if(explicit)return explicit;
 const exact=specific.filter(([,r])=>r.test(q));
 if(exact.length===1&&!animals.some(([,pattern])=>pattern.test(q))&&!/\b(?:hot dogs?|toys?|cougar shoes|sports teams?|laptop bags?|car parks?|bike racks?)\b/.test(q))return exact[0][0];
 const hits=animals.filter(([,r])=>r.test(q));
 if(hits.length===1&&!forbidden.test(q)&&!/\b(big cats?|wild cats?|sea dogs?|prairie dogs?|savannah cats?|mountain lions?|dog breeds?|cat breeds?)\b/i.test(q))return hits[0][0];
 return "";
}
export function constraints(raw:string){
 const q=words(raw),entity=subjectOf(raw);
 const color=/^(?:red panda|blue whale)$/.test(entity)?"":q.match(colors)?.[0]||"",year=q.match(/\b(?:19|20)\d\d\b/)?.[0]||"";
 const model=q.match(/\b(?:iphone\s*\d{1,2}(?:e| pro max| pro| plus| mini)?|galaxy s\d{2}(?: ultra)?|macbook (?:air|pro) m\d)\b/i)?.[0]||"";
 return {entity,color,year,model,current:!model&&!year&&apple.test(raw)&&recent.test(raw)};
}
export function contextKey(raw:string){
 const c=constraints(raw);
 if(c.current&&!c.year&&Date.now()<=Date.parse(productReference.expires))
  return words([c.color,c.model||productReference.model].join(" "));
 return words([c.color,c.year,c.model||c.entity||words(raw).replace(/\b(cats|dogs|squirrels|pelicans)\b/g,x=>x.slice(0,-1)),c.current?"current":""].join(" "));
}
export function matchesContext(title:string,raw:string,today=Date.now()){
 const topic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(item=>words(item.query)===words(raw));
 if(topic&&["family-road-trip","halal-meals","family-learning","family-bonding","salah-prayer"].includes(topic.id))return topic.caption.test(title);
 // Bounded intent also applies when a broader exact entity is recognized
 // (e.g. greyhound is a dog, but a beagle is not a greyhound).
 if(topic&&!topic.caption.test(title))return false;
 const c=constraints(raw),caption=words(title);
 if(!c.entity&&!c.model){
  // Bounded public queries also need positive caption evidence, even when
  // the exact species/product recognizer has no corresponding entity.
  if(topic)return topic.caption.test(title);
  // A bare color or year in an unrelated conversation is not a product filter.
  if(!concepts.some(t=>words(t)===words(raw))||!c.color)return true;
  return (" "+caption+" ").includes(" "+c.color+" ");
 }
 if(!caption||forbidden.test(caption))return false;
 if((c.model||c.current)&&cameraCredit.test(caption))return false;
 // Captions returned by wildlife searches can describe a craft or anatomical
 // specimen. Keep those results scoped to an explicit request for that subject.
 const substitute=/\b(?:amigurumi|crochet(?:ed)?|knitted|stuffed|plush(?:ie)?s?|figurines?|toys?|taxidermy|skeletons?|carcass(?:es)?|blubber|specimens?)\b/;
 if((categoryOf(c.entity)==="Animals"||animals.some(([id])=>id===c.entity))&&
    substitute.test(caption)&&!substitute.test(words(raw)))return false;
 const exact=specific.find(([id])=>id===c.entity);
 if(exact&&(!exact[1].test(caption)||/\b(?:toys?|plush|mascot|logo|costume|laptop bags?|car parks?|bike racks?|cougar shoes)\b/.test(caption)))return false;
 const species=animals.find(([id])=>id===c.entity);
 if(species&&(!species[1].test(caption)||animals.some(([id,r])=>id!==c.entity&&r.test(caption))))return false;
 if(c.model&&constraints(title).model!==c.model)return false;
 if(c.entity==="current Apple product"&&c.year&&!/\b(iphone|ipad|macbook|imac|airpods|apple watch)\b/.test(caption))return false;
 if(c.current&&(today>Date.parse(productReference.expires)||constraints(title).model!==words(productReference.model)||
   /\b(vintage|retro|classic|macintosh|concept|mockup|rumor|case|cover|prototype|leak|replica)\b/.test(caption)))return false;
 return [c.color,c.year].every(term=>!term||(" "+caption+" ").includes(" "+term+" "));
}
export function sentenceSubject(question:string,narration:string,offset:number){
 const start=Math.max(0,offset);
 const sentences=Array.from(narration.matchAll(/[^.!?]+[.!?]*/g));
 const currentIndex=sentences.findIndex(m=>(m.index??0)+m[0].length>start);
 let sentence=sentences[currentIndex]?.[0]||"";
 // An implicit continuation belongs to the most recent explicit spoken beat,
 // not the opening question or a topic that has not been narrated yet.
 if(start>0&&!hudHudPublicBeatFocus(sentence)&&!subjectOf(sentence)){
  const prior=sentences.slice(0,currentIndex<0?sentences.length:currentIndex)
   .reverse().find(m=>hudHudPublicBeatFocus(m[0])||subjectOf(m[0]));
  if(prior)sentence=prior[0];
 }
 // At playback offsets, a later explicitly named facet must not inherit
 // the first heading's query. Keep heading precedence at scene entry.
 const localTopic=hudHudPublicBeatFocus(sentence);
 const sentenceExact=subjectOf(sentence),questionExact=subjectOf(question);
 const isFacet=(topic:ReturnType<typeof hudHudPublicBeatFocus>)=>!!topic&&["family-road-trip","halal-meals","family-learning","family-bonding","salah-prayer"].includes(topic.id);
 const sceneBeat=hudHudPublicBeatFocus(start>0?(localTopic||sentenceExact?sentence:question):narration);
 // A family activity heading remains the entry intent, but cannot own
 // a later sentence that explicitly names a different public topic.
 if(start>0&&localTopic&&isFacet(localTopic))return localTopic.query;
 if(sceneBeat&&isFacet(sceneBeat)&&(!start||(!localTopic&&!sentenceExact)))return sceneBeat.query;
 // Do not fall back to an earlier exact subject when the current sentence
 // names a different bounded public topic (e.g. robots or solar panels).
 // Preserve more precise constraints for mentions of the same exact subject.
 if(localTopic&&!sentenceExact&&!(questionExact&&localTopic.spoken.test(questionExact)))return localTopic.query;
 // Playback may only use the current or preceding spoken sentence. The
 // full scene is available for entry planning, never as a future-beat fallback.
 const active=sentenceExact?sentence:!start&&subjectOf(narration)?narration:question;
 const focus=subjectOf(active);
 if(!focus)return "";
 if(focus!==subjectOf(question))return active;
 const scoped=constraints(active);
 return scoped.color||scoped.model||scoped.year?active:question;
}
// Collapse only unqualified, bounded synonyms. A color, model, year or
// specific scene must not accidentally inherit a broader subject's choices.
export function canonicalVisual(raw:string){
 const plain=words(raw).replace(/^(?:show me |show |find |give me )?(?:(?:pictures?|images?|photos?|photographs?) (?:of )?)?(?:a |an |the )?/,"");
 const direct=concepts.find(t=>words(t)===plain||words(t)+"s"===plain);
 if(direct)return direct;
 const topic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(t=>words(t.query)===plain);
 if(topic)return concepts.find(t=>topic.spoken.test(t)&&words(t)===words(topic.id).replace(/s$/,""))||"";
 return "";
}
export function searchTerm(query:string){
 const exact=canonicalVisual(query);
 if(exact)return exact;
 const c=constraints(query);
 if(!c.current||c.model||c.year||Date.now()>Date.parse(productReference.expires))return query;
 return [c.color,productReference.model].filter(Boolean).join(" ");
}
export function publicTarget(raw:string,interim=false){
 if(interim&&restrictedInterim(raw))return "";
 if(!raw||raw.length>500||/[@:/]|\b(my|mine|private|address|account|medical|secret|password|contact|number|child|daughter|son|prophet|allah|jesus|muhammad|messages?|without images|no photos|no images|do not|don't|never show)\b/i.test(raw))return "";
 const exact=concepts.find(t=>words(t)===words(raw));
 if(exact)return exact;
 const product=constraints(raw);
 if(product.current&&!product.year&&!product.color&&(!product.model||product.model===words(productReference.model))&&
  Date.now()<=Date.parse(productReference.expires))return productReference.model;
 if(forbidden.test(words(raw)))return "";
 const act=actTopic(raw);
 if(!act&&/\d|\b(or|not|except|stop|wait|cancel|ignore|instead|never mind)\b/i.test(raw))return "";
 const phrase=words(act||raw);
 const matches=concepts.filter(t=>(" "+phrase+" ").match(new RegExp(" "+words(t)+"(?:s|es)? ")));
 if(matches.length>1&&!matches.some(t=>matches.every(u=>t.includes(u))))return "";
 return matches.sort((a,b)=>b.length-a.length)[0]||"";
}
export function voiceScore(raw:string){
 const s=words(raw).replace(/^(?:rate it|rating|i give it|give it|that is) (?:a )?/,"").replace(/ stars?$/,"");
 if(["skip","next","pass"].includes(s))return 0;
 if(["no","incorrect","wrong","thumbs down"].includes(s))return 1;
 if(["yes","correct","right","thumbs up"].includes(s))return 5;
 if(/^[1-5]$/.test(s))return Number(s);
 const i=["","one","two","three","four","five"].indexOf(s);
 return i>0?i:null;
}
export type Review={slide?:string;better?:string;revision?:string;metrics?:Record<string,number|string>;id:string;round:string;target:string;candidate:string;score:number;action:"rate"|"skip"|"reject";created_at:string;held_out:boolean;mode:string;latency_ms?:number|null;blank_ms?:number|null;repeated?:boolean;switched?:boolean;version:string;correction?:string};
export function bestRated(rows:Review[]){
 const seen=new Set<string>();
 return rows.filter(r=>{
  if(seen.has(r.candidate)||r.action==="skip")return false;
  seen.add(r.candidate);return r.action==="rate"&&r.score>1&&!r.correction;
 }).sort((a,b)=>b.score-a.score)[0];
}
export function latestScores(rows:Review[]){
 const scores=new Map<string,number>();
 for(const row of rows){
  if(row.held_out||row.version!==visualVersion||scores.has(row.candidate))continue;
  scores.set(row.candidate,row.action==="reject"||row.correction?-1:row.action==="skip"||row.score===5?10:row.score===1?-1:row.score-3);
 }
 return scores;
}
export function feedbackOrder<T>(items:T[],rows:Review[],key:(item:T)=>string){
 const scores=latestScores(rows),score=(item:T)=>scores.get(key(item))??0;
 return items.filter(item=>score(item)>=0).sort((a,b)=>score(b)-score(a));
}
export function dashboard(rows:Review[]){
 return Object.entries(catalog).map(([category,topics])=>{
  const samples=rows.filter(r=>r.action!=="skip"&&topics.includes(r.target));
  const unique=new Map<string,Review>();
  for(const sample of samples)if(sample.held_out)unique.set(sample.round,sample);
  const tests=Array.from(unique.values());
  const accuracy=tests.length?tests.filter(r=>r.score===5&&!r.correction).length/tests.length:null;
  const coverage=new Set(samples.map(r=>r.target)).size;
  const level=tests.length<5||new Set(tests.map(r=>r.target)).size<2||accuracy===null?"Unknown":accuracy>=.85?"High":accuracy>=.6?"Medium":"Low";
  return {category,coverage,total:topics.length,count:samples.length,tests:tests.length,accuracy,level};
 });
}
export function nextDrill(rows:Review[],pool:string[],last:string,random=Math.random){
 const weight=(s:string)=>{
  const seen=rows.filter(r=>r.target===s&&!r.held_out);
  const old=categoryOf(s)==="Technology"&&Date.now()-Date.parse(seen[0]?.created_at||"")>30*86400000;
  return (Array.from(latestScores(seen).values()).includes(10)?0:8)+(seen[0]?.score<3?4:0)+(old?5:0)+3/(1+seen.length);
 };
 return pool.filter(t=>t!==last||pool.length===1).map(t=>({t,n:weight(t)+random()*2})).sort((a,b)=>b.n-a.n)[0]?.t||"";
}
export function detectionDelay(rows:Review[],target:string,trial:boolean){
 const examples=rows.filter(r=>r.target===target&&r.mode==="act"&&!r.held_out&&r.version===visualVersion&&r.action!=="skip").slice(0,12);
 const checks=rows.filter(r=>r.target===target&&r.mode==="act"&&r.held_out&&r.version===visualVersion&&r.action!=="skip").slice(0,10);
 // Retain the default if independent first-choice results have deteriorated.
 if(!trial||examples.length<5||checks.length>=5&&checks.filter(r=>r.score===5&&!r.switched).length/checks.length<.8)return 320;
 return examples.filter(r=>r.score===5&&!r.switched).length/examples.length>=.9?260:440;
}
