/** Scope device-only Files to its server-verified member, even while mounted. */
export const DEVICE_FILES_REVOKED_EVENT="1muslim:device-files-owner-revoked";
export function createDeviceFilesOwnerGuard(ownerId,onState,onRevoked){
 let generation=0,disposed=false,revoked=false,opened=false;
 const valid=user=>Boolean(user&&user.id===ownerId&&!user.is_anonymous);
 function revoke(){
  if(disposed||revoked)return;
  revoked=true;generation++;opened=false;onRevoked();onState({phase:"revoked",opened:false});
 }
 function begin(){
  if(disposed||revoked)return null;
  const ticket=++generation;onState({phase:"checking",opened});return ticket;
 }
 function resolve(ticket,user){
  if(disposed||revoked||ticket===null||ticket!==generation)return;
  if(!valid(user)){revoke();return}
  opened=true;onState({phase:"ready",opened:true});
 }
 function observe(event,user){
  if(event==="SIGNED_OUT"||!valid(user))revoke();
 }
 function dispose(){disposed=true;generation++}
 return {begin,resolve,observe,dispose};
}

/** Owner-bound lease for the mounted cloud view; never grants server access. */
export function createFilesViewLease(ownerId){
 let generation=0,preview=0,active=false;
 const owns=user=>Boolean(user&&user.id===ownerId&&!user.is_anonymous);
 function activate(){generation++;preview++;active=true}
 function revoke(){generation++;preview++;active=false}
 function begin(){return active?generation:null}
 function current(ticket){return active&&ticket!==null&&ticket===generation}
 function startPreview(){const ticket=begin();return ticket===null?null:{generation:ticket,preview:++preview}}
 function previewCurrent(ticket){return Boolean(ticket&&current(ticket.generation)&&ticket.preview===preview)}
 function clearPreview(){preview++}
 return {owns,activate,revoke,begin,current,startPreview,previewCurrent,clearPreview}
}
