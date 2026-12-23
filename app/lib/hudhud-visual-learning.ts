import {actTopic,restrictedInterim} from "./hudhud-act-first.ts";
import {hudHudLiveColorCue} from "./hudhud-live-color-intent.ts";
import {canonicalVisual,concepts,constraints,contextKey,matchesContext,publicTarget,type Review} from "./hudhud-visual-training.ts";

const modifier=/\b(sleeping|running|playing|sitting|flying|swimming|walking|jumping|standing|black|white|brown|orange|red|yellow|blue|green|gray|grey|gold|pink|purple|silver|kitten|kittens|puppy|puppies)\b/i;
export function learningContext(raw:string){
 const target=canonicalVisual(raw);
 if(target)return contextKey(target);
 const base=contextKey(raw),m=raw.match(modifier)?.[0]?.toLowerCase();
 if(!m||base.split(" ").includes(m)||!constraints(raw).entity)return base;
 return (m==="kittens"?"kitten":m==="puppies"?"puppy":m)+" "+base;
}
export function correctionOptions(target:string){
 return [...new Set([...concepts,...["sleeping","running","playing","sitting","walking","flying","swimming","standing","jumping","black","white","brown","orange","gray","blue","green","red","yellow","pink","purple","silver","gold"].map(m=>m+" "+target),
  ...(target==="cat"?["kitten cat"]:target==="dog"?["puppy dog"]:[])])].filter(t=>learningContext(t)!==learningContext(target));
}
export function suggestedContext(text:string,target:string){
 if(!text.trim()||/[@:/\d]|\b(?:private|password|account|address|medical|child|family)\b/i.test(text))return "";
 const phrase=text.toLowerCase().split(/\b(?:actually|rather|instead|better for|really|but|because|it is|it's)\b/).at(-1)!.trim();
 if(/\b(?:not|never|wrong|no)\b/.test(phrase))return "";
 const subject=publicTarget(phrase);
 const tag=phrase.match(modifier)?.[0]?.toLowerCase();
 const option=tag&&/kittens?/.test(tag)?"kitten cat":tag&&/pupp(?:y|ies)/.test(tag)?"puppy dog":
  tag?tag+" "+(subject||target):subject;
 return correctionOptions(target).find(item=>item.toLowerCase()===option.toLowerCase())||"";
}

export type VisualRule={key:string;asset:string;score:number};
export function compileRules(rows:Review[]){
 // Newest first. A direct decision in a context outranks a suggested transfer.
 const direct=new Map<string,VisualRule>(),transfers=new Map<string,VisualRule>();
 for(const row of rows){
  if(row.held_out||row.action==="skip")continue;
  const key=learningContext(row.target),asset=row.candidate,id=key+":"+asset;
  if(direct.has(id))continue;
  if(!concepts.includes(row.target)||!/^[a-f0-9]{64}$/.test(asset)||!Number.isInteger(row.score)||row.score<1||row.score>5)throw Error("Invalid review");
  const score=row.action==="reject"||row.correction||row.score<=3?0:row.score;
  direct.set(id,{key,asset,score});
  if(row.score===3&&row.better&&correctionOptions(row.target).includes(row.better)){
   const alt=learningContext(row.better);
   transfers.set(alt+":"+asset,{key:alt,asset,score:5});
  }
 }
 return [...direct.values(),...[...transfers].filter(([id])=>!direct.has(id)).map(([,rule])=>rule)];
}
export function applyRules<T extends {title:string}>(items:T[],target:string,rules:VisualRule[],identify:(p:T)=>string){
 const key=learningContext(target);
 const matches=rules.filter(r=>r.key===key);
 // Break ties in favor of the latest explicit rating. Unknown assets keep source order.
 const scores=new Map(matches.map((r,i)=>[r.asset,r.score?r.score+(matches.length-i)/(matches.length+1):0]));
 const priority=(p:T)=>scores.get(identify(p))??1;
 return items.filter(p=>matchesContext(p.title,target)&&priority(p)>0).sort((a,b)=>priority(b)-priority(a));
}

export function liveVisualIntent(raw:string){
 const reset=/\b(?:never\s*mind|forget that|scratch that|cancel|stop)\b/i;
 const cleared=reset.test(raw);
 const phrase=raw.split(reset).at(-1)!.trim();
 const none={reset:cleared,topic:"",color:null};
 if(!phrase||raw.length>500||restrictedInterim(raw))return {...none,reset:cleared||restrictedInterim(raw)};
 const last=phrase.split(/\b(?:now|instead|actually|change to|switch to|i mean|make that|and then|moving on to)\b/i).at(-1)!.trim();
 if(/\b(?:not|except|or|versus|ignore|wait|without)\b/i.test(last))return none;
 const cue=last.match(/\b(?:the )?(?:topic|colou?r|subject) (?:is|will be) (?:the colou?r )?([a-z]+)(?=$|[,.!?]|\s+(?:and|while|um|uh|so|for|please|today|that|as|i)\b)/i);
 const color=hudHudLiveColorCue(last)||hudHudLiveColorCue(cue?.[1]||"");
 if(color)return {reset:cleared,topic:"",color};
 const label=actTopic(last)||publicTarget(last,true);
 if(!label||/\b(?:snow|black|brown|white|red|sea|mountain|blue|polar|african|asian)[ -]+(?:bears?|lions?|pandas?|cats?|dogs?|whales?|leopards?|elephants?|tigers?)\b/i.test(last)&&!["red panda","blue whale","mountain lion","sea lion","polar bear"].includes(label))return none;
 const topic=canonicalVisual(label)||publicTarget(label,true)||actTopic(last);
 return {...none,topic};
}

export function heldOutStats(rows:Review[],revision:string){
 const firsts=new Map<string,Review>();
 for(const r of rows)if(r.held_out&&r.action!=="skip"&&(r.revision||"baseline")===revision)firsts.set(r.round,r);
 const trials=[...firsts.values()],correct=trials.filter(r=>r.score===5);
 const times=correct.flatMap(r=>r.latency_ms&&r.latency_ms>0?[r.latency_ms]:[]).sort((a,b)=>a-b);
 return {count:trials.length,accuracy:trials.length?Math.round(100*correct.length/trials.length):null,
  median:times[Math.ceil(times.length*.5)-1]??null,p95:times[Math.ceil(times.length*.95)-1]??null};
}

export type Timing={key:string;kind:"color"|"image";path:"local"|"warm"|"cache"|"cold";mic:number|null;request:number|null;decode:number|null;paint:number|null;valid:boolean;failure:boolean;version:string};
export function timingStats(samples:Timing[],key:string){
 const group=samples.filter(s=>s.key===key);
 const sorted=group.filter(s=>s.valid&&!s.failure&&s.paint!==null&&Number.isFinite(s.paint)&&s.paint>0).map(s=>s.paint!).sort((a,b)=>a-b);
 const percentile=(p:number)=>sorted[Math.ceil(sorted.length*p)-1]??null;
 return {count:sorted.length,fastest:sorted[0]??null,median:percentile(.5),p95:percentile(.95),failures:group.filter(s=>s.failure).length};
}
