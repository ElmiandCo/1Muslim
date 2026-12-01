import type {ReactNode} from "react";
import {createClient} from "../../utils/supabase/server";
import HudHudLifetimeGate from "./HudHudLifetimeGate";
export const dynamic="force-dynamic";
/** The actual Companion never mounts before server-verified one-time entitlement. */
export default async function HudHudMemberLayout({children}:{children:ReactNode}){
 let authenticated=false,paid=false,verificationUnavailable=false;
 try{
  const db=await createClient();
  const {data:{user},error:authError}=await db.auth.getUser();
  authenticated=Boolean(user&&!authError);
  if(authenticated&&user){
   const {data,error}=await db.from("membership_entitlements").select("status")
    .eq("user_id",user.id).eq("plan","lifetime").maybeSingle();
   if(error)verificationUnavailable=true;
   else paid=data?.status==="paid";
  }
 }catch{verificationUnavailable=true}
 if(paid)return <>{children}</>;
 return <HudHudLifetimeGate authenticated={authenticated} verificationUnavailable={verificationUnavailable}/>;
}
