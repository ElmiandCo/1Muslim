import {HUDHUD_PUBLIC_PHOTO_TOPICS} from "./hudhud-public-scene-topics.ts";

type Store=Pick<Storage,"getItem"|"setItem">;
export const ACT_FADE_MS=1500;
export const STABLE_MS=320;

// Store only the capped visit count. A remount in the same tab is not a new visit.
export function arrivalVisit(local:Store,session:Store,owner:string){
 const key="1muslim:arrival:v1:"+owner;
 const existing=Number(session.getItem(key));
 if([1,2,3,4].includes(existing))return existing;
 const stage=Math.min(4,Math.max(0,Math.trunc(Number(local.getItem(key)))||0)+1);
 session.setItem(key,String(stage));
 local.setItem(key,String(stage));
 return stage;
}
export function arrivalScript(stage:number,hello:string,demo:string){
 if(stage===1)return hello+demo;
 if(stage===2)return hello+" Welcome back to One Muslim. Let’s look for a mountain lion. You can say, expand the picture, to take a closer look. Now I’ll restore both panes. What would you like to see?";
 if(stage===3)return hello+" Welcome back. Watch the theme button change the lighting. Now we’re back to your theme. Try saying, switch to night mode.";
 return "";
}

// Use speech offsets, never wall-clock timers. No future words after an interruption.
export function arrivalWord(text:string,offset:number,active:boolean){
 if(!active||offset<0)return "";
 let word="";
 for(const match of text.matchAll(/\b(?:Welcome|One Muslim|our game)\b/gi)){
  if((match.index??0)>offset)break;
  const spoken=match[0].toLowerCase();
  word=spoken==="our game"?"":spoken==="one muslim"?"1Muslim":match[0];
 }
 return word;
}

const restricted=/[0-9@:\/_]|https?|\b(?:my|mine|our|ours|your|their|private|personal|secret|confidential|address|location|near me|account|email|password|passcode|code|phone|bank|credit|card|ssn|medical|health|patient|diagnos\w*|child|daughter|son|school|message|chat|profile|named|call|text only|without (?:photos?|pictures?|images?)|no (?:photos?|pictures?|images?|web)|do not|don['’]?t|never show|no search|offline|qur['’]?an|koran|surah?|ayah|verse|prophet|muhammad|jesus|allah|god|sex\w*|nude|naked|blood|dead|kill\w*|violent|weapon\w*|shoot\w*|attack\w*|bloody|gore|porn\w*|fetish|violence|abuse|murder|suicide|graphic|lingerie|underwear|erotic|naked|video\w*|movies?|deepwatch|directions?|qibla|recite|translate)\b/i;
export const restrictedInterim=(s:string)=>restricted.test(s);
const correction=/\b(?:never\s*mind|scratch that|forget that|no wait|wait no|actually|i mean[t]?|instead|make that|rather|cancel|stop)\b/i;
const compounds:[RegExp,string][]=[
 [/\bmountains?[- ]+lions?\b|\bcougars?\b|\bpumas?\b/i,"mountain lion"],
 [/\bred (?:high )?heels?\b/i,"red heels"],[/\bred pandas?\b/i,"red panda"],
 [/\bsea lions?\b/i,"sea lion"],[/\bpolar bears?\b/i,"polar bear"],
 [/\bnew york(?: city)?\b/i,"New York"],[/\bblue whales?\b/i,"blue whale"],
 [/\b(?:solar eclipses?|eclipse of the sun)\b/i,"solar eclipse"],[/\b(?:lunar eclipses?|eclipse of the moon)\b/i,"lunar eclipse"],
 [/\bEgypt\b/i,"Egypt"],[/\bAfrica\b/i,"Africa"],[/\bmoon\b/i,"moon"],[/\bsolar system\b/i,"solar system"],
 [/\bgreat wall of china\b/i,"Great Wall of China"],[/\beiffel tower\b/i,"Eiffel Tower"]
];
const publicLabels=HUDHUD_PUBLIC_PHOTO_TOPICS.filter(t=>
 !/^(?:shahada|salah-prayer|zakat|sawm-ramadan|hajj-kaaba|.*-landmark|texas-map)$/.test(t.id));

// Only a fixed public label may leave this parser. Unknowns wait for the normal settled turn.
export function actTopic(raw:string){
 if(!raw||raw.length>500||restricted.test(raw))return "";
 const phrase=raw.replace(/\s+/g," ").split(correction).at(-1)?.trim()||"";
 if(/\b(?:south africa|africa cup|out of africa)\b/i.test(phrase))return "";
 if(!phrase||/\b(?:not|except|ignore|nevermind|wait|cancel|stop|and|or|versus|vs)\b/i.test(phrase))return "";
 const specific=compounds.filter(([pattern])=>pattern.test(phrase));
 if(specific.length>1)return "";
 if(/\b(?:puma|cougar)\b.*\b(?:shoes?|sneakers?|brand|car|ford|team|os x)\b/i.test(phrase))return "";
 if(specific.length===1){
  const [pattern,topic]=specific[0];
  return publicLabels.some(t=>t.spoken.test(phrase.replace(pattern," ")))?"":topic;
 }
 const topics=publicLabels.filter(t=>t.spoken.test(phrase));
 if(topics.length!==1)return "";
 // Don't reduce an unrecognized compound to one of its parts.
 if(/\b(?:snow|black|brown|white|red|sea|mountain|blue|polar|african|asian)[ -]+(?:bears?|lions?|pandas?|cats?|dogs?|whales?|leopards?|elephants?|tigers?)\b/i.test(phrase))return "";
 return topics[0].id.replace(/-/g," ");
}

// Preserve explicit image mode when shortening the public search pill.
export function actSearchTopic(raw:string){
 const label=actTopic(raw);
 if(!label)return "";
 return /\b(?:images?|pictures?|photos?|photographs?|show me|see (?:a|an|the))\b/i.test(raw)?"images of "+label:label;
}

export function actAcknowledgment(topic:string){
 if(!topic)return "";
 if(topic==="moon"||topic==="solar system"||topic==="Great Wall of China"||topic==="Eiffel Tower")return "Let’s look at the "+topic+".";
 if(["mountain lion","sea lion","blue whale","polar bear","red panda"].includes(topic))return "Let’s look at the "+topic+".";
 return "Let’s look at "+topic+".";
}
// A landscape is not a decoded image of a newly specified animal. Only an
// exact canonical subject can carry a photo while the next asset is loading.
export function canCarryPhoto(prior:string,next:string){
 return Boolean(prior&&next&&prior===next);
}
// The existing short ASR-to-settled bridge is allowed only when there is
// no new subject. It must never override a concrete conflicting subject.
export function canDisplayActPhoto(prior:string,next:string,bridge:boolean){
 return Boolean(prior&&(next?canCarryPhoto(prior,next):bridge));
}
export function currentActResult(expected:string,actual:string,signal:AbortSignal){
 return !signal.aborted&&!!expected&&expected===actual;
}
