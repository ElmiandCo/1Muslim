import type {ReactNode} from "react";
import {notFound,redirect} from "next/navigation";
import {createClient} from "../../../utils/supabase/server";
import {getHudHudAccountAuthority} from "../../../lib/server/hudhud-director-auth";

export const dynamic="force-dynamic";

// Hide the Director page itself, not merely its link or its API actions.
export default async function HudHudDirectorLayout({children}:{children:ReactNode}){
 const db=await createClient();
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user||user.is_anonymous)redirect("/auth?next=%2Fadmin%2Fhudhud-director&login=1");
 let authorized=false;
 try{
  const authority=await getHudHudAccountAuthority(user.id);
  authorized=authority.canAccessDirector;
 }catch{
  // Fail closed if identity, role tables or the trusted service are unavailable.
 }
 if(!authorized)notFound();
 return children;
}
