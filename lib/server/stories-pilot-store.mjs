// Trusted server-only adapter for the reviewed (not yet deployed) Stories pilot RPCs.
// Construct with a server service-role client ONLY after verifying user identity and consent.
// No credentials, portrait bytes, scene prompts or provider calls in this module.
const uuid=s=>typeof s==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
export function storiesPilotStore(db,verifiedOwnerId){
 if(!uuid(verifiedOwnerId))throw Error("invalid-owner");
 const owns=(id,owner)=>uuid(id)&&owner===verifiedOwnerId;
 const stateMatches=(state,id)=>state&&state.id===id&&state.ownerId===verifiedOwnerId&&Number.isSafeInteger(state.revision)&&state.revision>=0;
 return {
  async reserve({id,ownerId,reference,seconds}){
   if(!owns(id,ownerId)||!Array.isArray(seconds)||seconds.length!==2||!reference)return null;
   const {data,error}=await db.rpc("stories_pilot_reserve",{p_id:id,p_owner:verifiedOwnerId,p_reference:reference,p_first:seconds[0],p_second:seconds[1]});
   if(error||!stateMatches(data,id))return null;
   return data;
  },
  async get(id,owner){
   if(!owns(id,owner))return null;
   const {data,error}=await db.from("stories_pilot_jobs").select("state").eq("id",id).eq("owner_id",verifiedOwnerId).maybeSingle();
   if(error||!stateMatches(data?.state,id))return null;
   return data.state;
  },
  async compareAndSwap(id,owner,revision,next){
   if(!owns(id,owner)||!Number.isSafeInteger(revision)||revision<0||!stateMatches(next,id)||next.revision!==revision+1)return false;
   const {data,error}=await db.rpc("stories_pilot_cas",{p_id:id,p_owner:verifiedOwnerId,p_revision:revision,p_next:next});
   return !error&&data===true;
  }
 };
}
