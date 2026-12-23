// Pure discovery ranking and reconciliation; no network or account state.
const clean=value=>String(value??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[’'ʼ]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
export function pulseSearchScore(query,fields){
 const q=clean(query);if(!q)return 0;
 const values=fields.map(clean),tokens=q.split(/\s+/);let score=0;
 for(const token of tokens){
  let best=0;
  values.forEach((field,i)=>{if(!field.includes(token))return;const weight=Math.max(1,8-i*2);const match=field===token?8:field.split(" ").some(word=>word===token)?6:field.split(" ").some(word=>word.startsWith(token))?4:2;best=Math.max(best,weight*match)});
  if(!best)return 0;score+=best;
 }
 return score+(values[0]===q?100:values[0]?.includes(q)?20:0);
}
// A single operation per transition, removing the least-preferred visible
// nonmatch first. Matching cards keep their identity and relative positions.
export function pulseDiscoveryStep(current,desired){
 const wanted=new Set(desired);
 for(let i=current.length-1;i>=0;i--)if(!wanted.has(current[i]))return {kind:"remove",id:current[i]};
 const have=new Set(current);
 for(let i=0;i<desired.length;i++)if(!have.has(desired[i])){
  const next=desired.slice(i+1).find(id=>have.has(id));
  return {kind:"add",id:desired[i],index:next===undefined?current.length:current.indexOf(next)};
 }
 return {kind:"stable"};
}
export function pulseScrollReveal(state,position){
 const y=Math.max(0,Number.isFinite(position)?position:0);
 if(y<=8)return {anchor:y,revealed:true};
 if(y-state.anchor>=10)return {anchor:y,revealed:false};
 if(state.anchor-y>=10)return {anchor:y,revealed:true};
 return state;
}

// Merge only the server-confirmed text/classification fields for the matching post.
export function pulseApplySavedEdit(post,patch){
 if(post.id!==patch.id)return post;
 const next={...post};
 for(const key of ["body","pulse_title","pulse_text","pulse_tags","pulse_entities","pulse_tag_method"])if(Object.prototype.hasOwnProperty.call(patch,key))next[key]=patch[key];
 return next;
}
