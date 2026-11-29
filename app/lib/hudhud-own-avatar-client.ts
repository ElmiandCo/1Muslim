import {createClient} from "../../utils/supabase/client";
import {hudHudOwnAvatar,type HudHudOwnAvatar,type HudHudOwnProfileRow} from "./hudhud-member-actions";
/** Read ONLY the currently authenticated member's image. Never web-search
 * for a private profile photo or trust a spoken username as an account ID. */
export async function loadHudHudOwnAvatar():Promise<HudHudOwnAvatar|null>{
 const client=createClient();
 const {data:{user},error:authError}=await client.auth.getUser();
 if(authError||!user)return null;
 const {data,error}=await client.from("profiles")
  .select("id,display_name,first_name,last_name,username,avatar_url,avatar_config")
  .eq("id",user.id).maybeSingle();
 if(error)throw Error("Could not load your saved profile image. Try again.");
 if(!data||data.id!==user.id)return hudHudOwnAvatar({},String(user.user_metadata?.full_name||user.user_metadata?.display_name||"Member"));
 return hudHudOwnAvatar(data as HudHudOwnProfileRow,String(user.user_metadata?.full_name||"Member"));
}
