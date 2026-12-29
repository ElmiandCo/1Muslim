import {createHash} from 'node:crypto';
export const BEST_CUT_VERSION='best-cut-v1';
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const token=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const fail=()=>{throw new Error('invalid-best-cut-binding')};
export function validateTakes(takes,binding){
 if(!token(binding?.ownerId)||!token(binding?.jobId)||!int(binding?.revision,1,Number.MAX_SAFE_INTEGER)||!Array.isArray(takes)||takes.length<2||takes.length>3)fail();
 // Distinct take IDs cannot disguise identical media as independent evidence.
 const ids=new Set(),digests=new Set();
 for(const t of takes){
  if(!token(t?.id)||ids.has(t.id)||t.ownerId!==binding.ownerId||t.jobId!==binding.jobId||t.revision!==binding.revision||!Buffer.isBuffer(t.bytes)||!int(t.bytes.length,16,32*1024*1024)||t.sha256!==digest(t.bytes)||digests.has(t.sha256)||!int(t.frames,1,240))fail();
  ids.add(t.id);digests.add(t.sha256);
 }
}
// Trusted offline evaluation only: candidates describe observed ranges, not
// client/model claims. Semantic, identity and audio evaluators are not wired yet.
export function evaluateBestCut(takes,binding,{beats,candidates,minFrames,maxFrames}={}){
 validateTakes(takes,binding);
 if(!Array.isArray(beats)||beats.length<2||beats.length>8||beats.some(b=>!token(b))||new Set(beats).size!==beats.length||!int(minFrames,1,720)||!int(maxFrames,minFrames,720)||!Array.isArray(candidates)||candidates.length>64)fail();
 const byId=new Map(takes.map(t=>[t.id,t]));
 const groups=beats.map(()=>[]);
 for(const c of candidates){
  const t=byId.get(c?.takeId),i=beats.indexOf(c?.beat);
  if(!t||i<0||c.sha256!==t.sha256||!int(c.start,0,t.frames-1)||!int(c.end,c.start+1,t.frames)||!int(c.quality,0,100)||!token(c.entry)||!token(c.exit))fail();
  groups[i].push(c);
 }
 // Exhaustive bounded search: reject excess candidates rather than silently
 // returning an incomplete optimization. Exact ties prefer fewer switches.
 if(groups.some(g=>g.length===0||g.length>5))throw new Error('insufficient-best-cut-evidence');
 for(const g of groups)g.sort((a,b)=>a.takeId.localeCompare(b.takeId)||a.start-b.start||a.end-b.end||b.quality-a.quality||a.entry.localeCompare(b.entry)||a.exit.localeCompare(b.exit));
 let best=null,singleTake=null,straightConcat=null,visited=0;
 const better=(candidate,prior)=>!prior||candidate.score>prior.score||(candidate.score===prior.score&&candidate.switches<prior.switches);
 // A straight concat must cover whole source clips in uninterrupted, nonrepeating
 // runs, not merely be a lower-quality trimmed or reordered edit.
 function wholeClipConcat(path){
  const used=new Set();let active=null,end=0;
  for(const c of path){
   if(c.takeId!==active){
    if(active!==null&&end!==byId.get(active).frames)return false;
    if(used.has(c.takeId)||c.start!==0)return false;
    used.add(c.takeId);active=c.takeId;end=0;
   }
   if(c.start!==end)return false;
   end=c.end;
  }
  return used.size>=2&&end===byId.get(active).frames;
 }
 function search(path,frames,score,switches){
  if(++visited>500000)throw new Error('best-cut-search-limit');
  if(path.length===beats.length){
   if(frames<minFrames)return;
   const candidate={path:[...path],frames,score,switches};
   if(better(candidate,best))best=candidate;
   if(switches===0&&better(candidate,singleTake))singleTake=candidate;
   if(switches>0&&wholeClipConcat(path)&&better(candidate,straightConcat))straightConcat=candidate;
   return;
  }
  const prev=path.at(-1);
  for(const c of groups[path.length]){
   const duration=c.end-c.start;
   if(frames+duration>maxFrames||(prev&&prev.exit!==c.entry)||path.some(p=>p.takeId===c.takeId&&p.end>c.start))continue;
   search([...path,c],frames+duration,score+c.quality,switches+Number(!!prev&&prev.takeId!==c.takeId));
  }
 }
 search([],0,0,0);
 if(!best)throw new Error('no-compatible-best-cut');
 let offset=0;
 const segments=best.path.map(c=>{
  const s=Object.freeze({takeId:c.takeId,sha256:c.sha256,beat:c.beat,start:c.start,end:c.end,outputStart:offset,outputEnd:offset+c.end-c.start,quality:c.quality,entry:c.entry,exit:c.exit});
  offset=s.outputEnd;return s;
 });
 const body=Object.freeze({version:BEST_CUT_VERSION,ownerId:binding.ownerId,jobId:binding.jobId,revision:binding.revision,fps:24,minFrames,maxFrames,frames:best.frames,requiredBeats:Object.freeze([...beats]),sources:Object.freeze(takes.map(t=>Object.freeze({id:t.id,sha256:t.sha256,frames:t.frames}))),segments:Object.freeze(segments)});
 const decision=Object.freeze({...body,decisionHash:digest(JSON.stringify(body))});
 const summarize=value=>value===null?null:Object.freeze({score:value.score,frames:value.frames,switches:value.switches,takeIds:Object.freeze([...new Set(value.path.map(c=>c.takeId))])});
 // Diagnostic comparison only; the canonical EDL and its digest stay unchanged.
 // Null means no baseline satisfies the same required beats and duration bounds.
 return Object.freeze({decision,comparison:Object.freeze({version:'best-cut-comparison-v1',selected:summarize(best),singleTake:summarize(singleTake),straightConcat:summarize(straightConcat)})});
}
export function selectBestCut(takes,binding,plan){
 return evaluateBestCut(takes,binding,plan).decision;
}
export function validateBestCut(takes,binding,decision){
 validateTakes(takes,binding);
 if(!decision||decision.version!==BEST_CUT_VERSION||decision.ownerId!==binding.ownerId||decision.jobId!==binding.jobId||decision.revision!==binding.revision||decision.fps!==24)fail();
 const {decisionHash,...body}=decision;
 if(decisionHash!==digest(JSON.stringify(body)))fail();
 // Reconstruct the canonical decision from the selected evidence. This validates
 // range, beat order, duration, continuity, source manifest and all timing fields.
 const expected=selectBestCut(takes,binding,{beats:body.requiredBeats,candidates:body.segments,minFrames:body.minFrames,maxFrames:body.maxFrames});
 if(expected.decisionHash!==decisionHash)fail();
 return expected;
}
