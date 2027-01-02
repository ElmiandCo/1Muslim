// Offline trusted-state review contract. No provider/storage/render call.
// Original script locked in v1. Caller must enforce actual owner/consent and semantic review.
function reject(code){throw new Error(code)}

function exact(value,keys){if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k)))reject("invalid-screenplay-shape")}

function str(value,max,min=0){if(typeof value!=="string"||value.length>max||value.trim().length<min||value.includes("\u0000"))reject("invalid-screenplay-text");return value}

function identifier(value){if(typeof value!=="string"||!/^[A-Za-z0-9_-]{1,96}$/.test(value))reject("invalid-screenplay-id");return value}

function num(value,min,max){if(!Number.isSafeInteger(value)||value<min||value>max)reject("invalid-screenplay-number");return value}

function list(value,max,parse){if(!Array.isArray(value)||value.length>max)reject("invalid-screenplay-list");const result=value.map(parse);if(new Set(result.map(x=>typeof x==="string"?x:x.id)).size!==result.length)reject("duplicate-screenplay-id");return result}

function freeze(value){if(value&&typeof value==="object"){Object.values(value).forEach(freeze);Object.freeze(value)}return value}

function canonical(project){
 exact(project,["ownerId","projectId","revision","fictional","brief","script","durationFrames","branded","cast","locations","scenes"]);
 if(typeof project.fictional!=="boolean"||typeof project.branded!=="boolean")reject("invalid-screenplay-mode");
 const cast=list(project.cast,12,c=>{exact(c,["id","canon"]);return {id:identifier(c.id),canon:str(c.canon,1600,1)}});
 const locations=list(project.locations,12,l=>{exact(l,["id","description"]);return {id:identifier(l.id),description:str(l.description,600,1)}});
 const scenes=list(project.scenes,20,s=>{
  exact(s,["id","action","dialogue","camera","frames","castIds","locationId","assetSha256"]);
  const castIds=list(s.castIds,12,identifier);
  if(castIds.some(c=>!cast.some(x=>x.id===c))||!locations.some(l=>l.id===s.locationId))reject("unknown-screenplay-continuity");
  if(s.assetSha256!==null&&(typeof s.assetSha256!=="string"||!/^[a-f0-9]{64}$/.test(s.assetSha256)))reject("invalid-screenplay-asset");
  return {id:identifier(s.id),action:str(s.action,1200,1),dialogue:str(s.dialogue,1200),camera:str(s.camera,240),frames:num(s.frames,1,2880),castIds,locationId:s.locationId,assetSha256:s.assetSha256}
 });
 const durationFrames=num(project.durationFrames,24,2880);
 if(!scenes.length)reject("screenplay-requires-base-scenes");
 if(scenes.reduce((n,s)=>n+s.frames,0)+(project.branded?24:0)>durationFrames)reject("screenplay-duration-exceeded");
 return freeze({ownerId:identifier(project.ownerId),projectId:identifier(project.projectId),revision:num(project.revision,0,Number.MAX_SAFE_INTEGER-2),fictional:project.fictional,brief:str(project.brief,1200,1),script:str(project.script,12000,1),durationFrames,branded:project.branded,cast,locations,scenes})
}

function same(a,b){return JSON.stringify(a)===JSON.stringify(b)}

// Compare action text only for duplicate detection; preserve original dialogue,
// action, punctuation and assets exactly. Formatting changes are not new beats.
const actionKey=value=>value.normalize("NFC").trim().replace(/\s+/gu," ").toLowerCase();

function buildScreenplayReview(project,response){
 const base=canonical(project);
 if(typeof response!=="string"||response.length>24000)reject("invalid-screenplay-response");
 let proposal;try{proposal=JSON.parse(response)}catch{reject("invalid-screenplay-json")}
 exact(proposal,["notes","additions"]);const notes=str(proposal.notes,1600);
 if(!Array.isArray(proposal.additions)||proposal.additions.length>Math.min(8,20-base.scenes.length))reject("invalid-screenplay-additions");
 if(!base.fictional&&proposal.additions.length)reject("factual-screenplay-review-required");
 const seen=new Set(),actions=new Set(base.scenes.map(s=>actionKey(s.action))),ids=new Set(base.scenes.map(s=>s.id)),groups=new Map();
 const additions=proposal.additions.map((s,i)=>{
  exact(s,["after","supports","purpose","action","dialogue","camera","frames","castIds","locationId","rationale"]);
  const anchor=s.after===null?-1:base.scenes.findIndex(x=>x.id===s.after),support=base.scenes.findIndex(x=>x.id===s.supports);
  if((s.after!==null&&anchor<0)||support<0||(support!==anchor&&support!==anchor+1))reject("invalid-screenplay-anchor");
  if(!["setup","bridge","reaction","insert","payoff"].includes(s.purpose))reject("invalid-screenplay-purpose");
  const key=anchor+":"+s.purpose;if(seen.has(key))reject("duplicate-screenplay-purpose");seen.add(key);
  const action=str(s.action,1200,1);if(actions.has(actionKey(action)))reject("duplicate-screenplay-action");actions.add(actionKey(action));
  const id="support-r"+(base.revision+1)+"-"+(i+1);if(ids.has(id))reject("duplicate-screenplay-id");ids.add(id);
  const scene={id,action,dialogue:str(s.dialogue,1200),camera:str(s.camera,240,1),frames:num(s.frames,12,240),castIds:list(s.castIds,12,identifier),locationId:identifier(s.locationId),assetSha256:null};
  groups.set(anchor,[...(groups.get(anchor)||[]),scene]);
  return {after:s.after,supports:s.supports,purpose:s.purpose,rationale:str(s.rationale,600,1),scene}
 });
 const scenes=[...(groups.get(-1)||[])];base.scenes.forEach((s,i)=>scenes.push(s,...(groups.get(i)||[])));
 const next=additions.length?canonical({...base,revision:base.revision+1,scenes}):base;
 const usedFrames=next.scenes.reduce((n,s)=>n+s.frames,0)+(next.branded?24:0);
 return freeze({version:"screenplay-review-v1",base,next,notes,additions,usedFrames,remainingFrames:base.durationFrames-usedFrames,response})
}

function applyScreenplayReview(project,review,approved){
 if(approved!==true)reject("screenplay-review-not-approved");
 const base=canonical(project);
 if(review?.version!=="screenplay-review-v1"||!same(base,review.base))reject("stale-screenplay-review");
 const rebuilt=buildScreenplayReview(base,review.response);
 if(!same(rebuilt,review))reject("tampered-screenplay-review");
 return rebuilt.next
}

function undoScreenplayReview(project,review,approved){
 if(approved!==true)reject("screenplay-review-not-approved");
 if(review?.version!=="screenplay-review-v1")reject("invalid-screenplay-review");
 const rebuilt=buildScreenplayReview(review.base,review.response);
 if(!same(rebuilt,review)||!same(canonical(project),rebuilt.next)||!rebuilt.additions.length)reject("stale-screenplay-undo");
 return canonical({...rebuilt.base,revision:rebuilt.next.revision+1})
}
export {buildScreenplayReview,applyScreenplayReview,undoScreenplayReview};
