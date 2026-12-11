import {adminDb,authenticatedUser} from "../stripe-unlocked";
import {canStartAdminVoice} from "../../app/api/admin/hudhud-voice/authorization";

type VerifiedUser={id:string;email?:string|null;email_confirmed_at?:string|null};
// Only callers with a server getUser() result can reuse it. A client role,
// request flag or email alone cannot lift a quota or access private feedback.
export async function visualOwner(user?:VerifiedUser|null):Promise<string|null>{
 try{
  const current=user===undefined?await authenticatedUser():user;
  if(!current?.email_confirmed_at||!canStartAdminVoice(current,null))return null;
  const {data,error}=await adminDb().from("hudhud_visual_owner").select("user_id").eq("user_id",current.id).maybeSingle();
  return !error&&data?.user_id===current.id?current.id:null;
 }catch{return null}
}
