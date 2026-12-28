import {adminDb} from "../stripe-unlocked";

export type HudHudAccountMode="companion"|"director"|null;

// An admin role or editable profile field must never grant Director access.
// The user's email is resolved from the trusted Supabase Auth record, and
// must be confirmed. These are the only two owner-approved accounts.
const DIRECTOR_EMAILS=new Set(["hudhudbyelmi@gmail.com","elmiandco@gmail.com"]);
export function isApprovedHudHudDirectorEmail(email:string|null|undefined){
 return typeof email==="string"&&DIRECTOR_EMAILS.has(email.trim().toLowerCase());
}
export async function getHudHudAccountAuthority(userId:string){
 const db=adminDb();
 const {data:{user},error:identityError}=await db.auth.admin.getUserById(userId);
 if(identityError||!user)throw Error("HudHud account identity unavailable");
 if(user.is_anonymous||!user.email_confirmed_at||!isApprovedHudHudDirectorEmail(user.email))
  return {isOwner:false,mode:null as HudHudAccountMode};

 // Keep the previous personal-companion/director preference when configured;
 // it does not grant privilege to any third account.
 const {data:role,error:roleError}=await db.from("hudhud_account_modes")
  .select("mode").eq("user_id",userId).maybeSingle();
 if(roleError)throw Error("HudHud account authorization unavailable");
 const mode=role?.mode==="director"?"director":role?.mode==="companion"?"companion":null;
 return {isOwner:true,mode:mode as HudHudAccountMode};
}
