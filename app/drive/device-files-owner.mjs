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
