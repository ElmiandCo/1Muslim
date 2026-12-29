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
 const canAccessDirector=!user.is_anonymous&&Boolean(user.email_confirmed_at)
  &&isApprovedHudHudDirectorEmail(user.email);
 // Preserve the existing admin_users role for other admin features. The
 // two-email Director allowlist must NOT silently grant unrelated owner powers.
 const [root,role]=await Promise.all([
  db.from("admin_users").select("user_id").eq("user_id",userId).maybeSingle(),
  db.from("hudhud_account_modes").select("mode").eq("user_id",userId).maybeSingle()
 ]);
 if(root.error||role.error)throw Error("HudHud account authorization unavailable");
 const mode=canAccessDirector
  ?role.data?.mode==="director"?"director":role.data?.mode==="companion"?"companion":null
  :null;
 return {isOwner:Boolean(root.data?.user_id),mode:mode as HudHudAccountMode,canAccessDirector};
}
