import {adminDb} from "../stripe-unlocked";
export type HudHudAccountMode="companion"|"director"|null;
export async function getHudHudAccountAuthority(userId:string){
 const db=adminDb();
 const [root,role]=await Promise.all([
  db.from("admin_users").select("user_id").eq("user_id",userId).maybeSingle(),
  db.from("hudhud_account_modes").select("mode").eq("user_id",userId).maybeSingle()
 ]);
 if(root.error||role.error)throw Error("HudHud account authorization unavailable");
 const mode=role.data?.mode==="director"?"director":role.data?.mode==="companion"?"companion":null;
 return {isOwner:Boolean(root.data?.user_id),mode:mode as HudHudAccountMode};
}
