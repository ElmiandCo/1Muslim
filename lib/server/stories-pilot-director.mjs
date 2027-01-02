import {readApprovedStoriesPresentationShot} from './stories-pilot-private-media.mjs';

// Session-local coordination of already-classified visual intents. The trusted Home
// controller supplies canonical semantic keys, not raw speech, model-provided
// approvals, URLs, prompts or credentials. This is not a durable job store,
// budget reservation, provider dispatcher, or permission authority.
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const key=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(s);
const counter=n=>Number.isSafeInteger(n)&&n>=0&&n<=2147483647;
const kinds=new Set(['still','shop','scripture','map','approved-video','atlas-image','atlas-video']);
const creative=k=>k==='atlas-image'||k==='atlas-video';
const unavailable=()=>({kind:'unavailable'});

// Pure, no-provider compiler for trusted structured, single-reference scene drafts.
// Internal prompt only; never serialize this object as a provider authorization.
export function compileAtlasSceneDraft(spec, ownerId) {
 if(!uuid(ownerId)||!spec||typeof spec!=='object'||!key(spec.sceneKey)||!spec.reference||spec.reference.ownerId!==ownerId)return null;
 const r=spec.reference;
 const bounded=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n&&!/[\u0000-\u001f\u007f]/.test(v);
 if(r.characterId==='self'||!bounded(r.characterId,80)||!/^[A-Za-z0-9_-]+$/.test(r.characterId)||typeof r.version!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(r.version)||typeof r.sha256!=='string'||!/^[a-f0-9]{64}$/.test(r.sha256))return null;
 if(!counter(spec.sceneRevision)||spec.sceneRevision<1||!Number.isInteger(spec.seconds)||spec.seconds<2||spec.seconds>10)return null;
 const fields=[['Character canon',spec.canon,600],['Action',spec.action,600],['Setting',spec.setting,400],['Camera',spec.camera,240],['Lighting and style',spec.style,240],['Continuity',spec.continuity,400],['Locked details',spec.locked,400]];
 if(fields.some(([,v,n])=>!bounded(v,n))||!bounded(spec.avoid,240)||!Array.isArray(spec.requiredBeats)||spec.requiredBeats.length<1||spec.requiredBeats.length>5||spec.requiredBeats.some(v=>!bounded(v,120)))return null;
 const prompt=['character1 (Image 1) is the approved single character reference. Preserve identity.',...fields.map(([label,v])=>label+': '+v.trim()),'Required beats: '+spec.requiredBeats.map(v=>v.trim()).join('; '),'Avoid: '+spec.avoid.trim(),'Duration: '+spec.seconds+' seconds.'].join('\n');
 if(prompt.length>4500||/\bcharacter(?!1\b)\d+\b/i.test(prompt))return null;
 return Object.freeze({kind:'storyboard-draft',model:'alibaba/wan-2.7/reference-to-video',sceneKey:spec.sceneKey,sceneRevision:spec.sceneRevision,seconds:spec.seconds,prompt,reference:Object.freeze({characterId:r.characterId,version:r.version,sha256:r.sha256}),providerDispatch:false});
}

export function createStoriesVisualDirector({verifiedOwnerId,sessionKey}={}){
 if(!uuid(verifiedOwnerId)||!key(sessionKey))throw Error('invalid-director-owner-or-session');
 let turn=-1,sequence=-1,revision=0,closed=false,settled=false,active=null;
 const snapshot=()=>active?{action:active.action,lease:{...active.lease},previewKey:active.previewKey}:{action:'voice',lease:null,previewKey:null};
 const current=b=>Boolean(active&&b&&['ownerId','sessionKey','intentKey','sceneKey','role'].every(k=>b[k]===active.lease[k]));
 const reject=()=>({accepted:false,...snapshot()});
 function advance(plan){
  if(closed||!plan||plan.ownerId!==verifiedOwnerId||plan.sessionKey!==sessionKey||
    !counter(plan.turn)||!counter(plan.sequence)||!['interim','settled','cancel'].includes(plan.phase)||
    plan.turn<turn||(plan.turn===turn&&plan.sequence<=sequence))return reject();
  // Finalized speech cannot be replaced by a delayed interim recognition
  // event. A user correction after finalization gets a new trusted turn.
  if(plan.turn===turn&&settled&&plan.phase!=='cancel'){
   // A later trusted privacy/visual opt-out is not a speech correction.
   // Revoke immediately, even after finalization, without reopening the turn.
   if(plan.visualAllowed!==false&&plan.exposure!=='private'&&plan.exposure!=='unknown')return reject();
   sequence=plan.sequence;active=null;return {accepted:true,...snapshot()};
  }
  if(plan.turn!==turn){turn=plan.turn;sequence=-1;revision=0;settled=false;active=null;}
  sequence=plan.sequence;
  if(plan.phase==='cancel'){settled=true;active=null;return {accepted:true,...snapshot()};}
  // Explicit privacy withdrawal is terminal for this turn, including interim
  // recognition. Later positive speech tokens cannot undo that decision.
  if(plan.visualAllowed===false||plan.exposure==='private'){settled=true;active=null;return {accepted:true,...snapshot()};}
  if(plan.phase==='settled')settled=true;
  // Fail closed on privacy ambiguity, explicit opt-out, missing intent, or
  // invalid route. A later event must never resurrect an invalidated lease.
  if(plan.exposure!=='public'||plan.visualAllowed!==true||!kinds.has(plan.kind)||
    !key(plan.semanticKey)||!key(plan.sceneKey)||!['base','foreground'].includes(plan.role)){
   active=null;return {accepted:true,...snapshot()};
  }
  // The preview token is just an opaque, trusted public catalog key. The
  // existing Home resolver must independently validate it before lookup.
  const previewKey=key(plan.previewKey)?plan.previewKey:null;
  const signature=JSON.stringify([plan.kind,plan.semanticKey,plan.sceneKey,plan.role,previewKey]);
  // Keep the same decoded asset/lease through repeated interim tokens and
  // finalization of identical intent; changes invalidate the old result.
  if(!active||active.signature!==signature)revision++;
  const lease={ownerId:verifiedOwnerId,sessionKey,intentKey:'t'+turn+'-v'+revision,
   sceneKey:plan.sceneKey,role:plan.role,kind:plan.kind,semanticKey:plan.semanticKey,
   phase:plan.phase,turn};
  const action=creative(plan.kind)?(settled?'await-authorization':'prepare'):
   plan.kind==='still'?'preview':settled?'route':'preview-route';
  const same=active?.signature===signature;
  const draft=same?active.draft:null,draftRevision=same?active.draftRevision:0;
  active={signature,lease,action,previewKey,draft,draftRevision,draftEpoch:same?active.draftEpoch:null,confirmedDraft:same?active.confirmedDraft:null};
  return {accepted:true,...snapshot()};
 }
 // The caller supplies structured, trusted scene details, never a raw partial transcript.
 // A draft is intentionally NOT a durable render approval or a paid job.
 function prepareSceneDraft(binding,spec){
  if(closed||active?.lease.kind!=='atlas-video'||!current(binding)||binding.phase!==active.lease.phase)return unavailable();
  // Finalized intent cannot be replaced by late interim prompt compilation.
  // A payload explicitly addressed to another scene is not a revision of this scene.
  if(key(spec?.sceneKey)&&spec.sceneKey!==active.lease.sceneKey)return unavailable();
  // A delayed malformed payload for an older, identifiable revision must not
  // revoke the current confirmation. A newer malformed revision, conversely,
  // consumes that revision so delayed valid content cannot resurrect it.
  const identifiable=spec?.sceneKey===active.lease.sceneKey&&counter(spec.sceneRevision)&&spec.sceneRevision>0;
  if(identifiable&&spec.sceneRevision<active.draftRevision)return unavailable();
  const compiled=compileAtlasSceneDraft(spec,verifiedOwnerId);
  if(!compiled||compiled.sceneKey!==active.lease.sceneKey){
   if(identifiable)active.draftRevision=Math.max(active.draftRevision,spec.sceneRevision);
   active.draft=null;active.confirmedDraft=null;active.draftEpoch={};return unavailable();
  }
  const prior=active.draft;
  if(compiled.sceneRevision===active.draftRevision){
   const known=prior??active.confirmedDraft;
   if(known&&JSON.stringify(compiled)!==JSON.stringify(known)){
    // Conflicting content at one revision is ambiguous, not a valid edit.
    // Revoke the preview and in-flight clip. Recovery requires a higher
    // revision; identical retransmission is harmless.
    active.draft=null;active.confirmedDraft=null;active.draftEpoch={};
    return unavailable();
   }
   return prior??unavailable();
  }
  active.draftRevision=compiled.sceneRevision;
  active.draft=compiled;
  active.confirmedDraft=null;
  active.draftEpoch={};
  return compiled;
 }
 function confirmSceneDraft(binding,draft,decision){
  if(closed||active?.lease.phase!=='settled'||active.lease.kind!=='atlas-video'||
    !current(binding)||binding.phase!=='settled'||!draft||active.draft!==draft||!['accept','reject'].includes(decision))return unavailable();
  // Consume this proposal; a later render must independently establish durable
  // authorization and current revision, consent, budget and provider approval.
  active.draft=null;
  active.confirmedDraft=decision==='accept'?draft:null;
  active.draftEpoch={};
  return Object.freeze({kind:decision==='accept'?'creative-confirmed':'creative-rejected',sceneRevision:draft.sceneRevision,providerDispatch:false});
 }
 function dispose(){closed=true;settled=true;active=null;}
 // This composes the actual existing private-media admission boundary with
 // the live semantic lease. Never substitute a local lease for the trusted
 // durable consent, approval and current-intent authorities.
 async function readCurrentShot(deps,request){
  if(closed||active?.lease.kind!=='atlas-video'||active.lease.phase!=='settled'||
     deps?.verifiedOwnerId!==verifiedOwnerId||typeof deps.isCurrent!=='function'||!current(request)||request.phase!=='settled')return unavailable();
  // Revisions can change inside one semantic turn. Pin the epoch across every await.
  const epoch=active.draftEpoch,confirmed=active.confirmedDraft;
  // An explicitly revision-bound request must never fall through to the legacy
  // approved-shot path when no creative draft has been confirmed.
  if((epoch||Object.hasOwn(request,'sceneRevision'))&&(!confirmed||request.sceneRevision!==confirmed.sceneRevision||typeof deps.approveSceneDraft!=='function'))return unavailable();
  const stillCurrent=b=>current(b)&&active.draftEpoch===epoch;
  const isCurrent=async binding=>stillCurrent(binding)&&await deps.isCurrent(binding)===true&&stillCurrent(binding);
  const approve=async binding=>{
   if(!stillCurrent(binding)||await deps.approve(binding)!==true||!stillCurrent(binding))return false;
   if(!confirmed)return true;
   const r=binding.reference,c=confirmed.reference;
   if(binding.seconds!==confirmed.seconds||r?.characterId!==c.characterId||r?.version!==c.version||r?.sha256!==c.sha256)return false;
   // The integration must independently bind the exact draft to the durable
   // job, revision, prompt and approved reference. Creative consent alone is insufficient.
   return await deps.approveSceneDraft(binding,confirmed)===true&&stillCurrent(binding);
  };
  try{
   const result=await readApprovedStoriesPresentationShot({...deps,isCurrent,approve},request);
   if(result?.kind!=='approved-presentation-shot'||!stillCurrent(result)||!await isCurrent(result)||!stillCurrent(result))return unavailable();
   return result;
  }catch{return unavailable();}
 }
 return Object.freeze({advance,snapshot,isCurrent:current,prepareSceneDraft,confirmSceneDraft,readCurrentShot,dispose});
}
