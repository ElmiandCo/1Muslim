import {createClient} from "../../utils/supabase/client";
export const MEMBER_BLOCK_CHANGED="1muslim:member-block-changed";
export type MemberBlockChange={ownerId:string;memberId:string;blocked:boolean};
export async function memberBlockCapability(db:ReturnType<typeof createClient>){
 const {data,error}=await db.rpc("member_blocking_version");
 if(error){if(error.code==="PGRST202"||error.code==="42883")return false;throw Error("Member safety unavailable")}
 if(data!==1)throw Error("Member safety unavailable");
 return true;
}
export function announceMemberBlockChange(detail:MemberBlockChange){
 window.dispatchEvent(new CustomEvent(MEMBER_BLOCK_CHANGED,{detail}));
}
