import Link from "next/link";
import {createClient} from "../../utils/supabase/server";
import {getHudHudAccountAuthority} from "../../lib/server/hudhud-director-auth";
import {GUEST_MAINTENANCE,HUDHUD_UPGRADE_MESSAGE} from "../lib/guest-maintenance";
import {storiesLaunchMode} from "../search/stories-launch";
import StoriesWorkspace from "./StoriesWorkspace";
export const dynamic="force-dynamic";
export const metadata={title:"Stories by HudHud | 1Muslim.Live",robots:{index:false,follow:false}};
function Notice({message,signIn=false}:{message:string;signIn?:boolean}){
 return <main style={{maxWidth:640,margin:"60px auto",padding:24}}><h1>Stories by HudHud</h1><p>{message}</p><Link href={signIn?"/auth?next=%2Fstories&login=1":"/search"}>{signIn?"Sign in":"Return to Home"}</Link></main>;
}
export default async function StoriesPage({searchParams}:{searchParams:Promise<{mode?:string;draft?:string}>}){
 if(GUEST_MAINTENANCE)return <Notice message={HUDHUD_UPGRADE_MESSAGE}/>;
 try{
  const db=await createClient();
  const {data:{user},error}=await db.auth.getUser();
  if(error||!user||user.is_anonymous)return <Notice message="Sign in to create and manage your private characters and stories." signIn/>;
  if(process.env.NEXT_PUBLIC_HUDHUD_CREATOR_STUDIO!=="true"){
   const authority=await getHudHudAccountAuthority(user.id);
   if(!authority.isOwner)return <Notice message="Stories is currently available in owner preview." />;
  }
  const {data:profile}=await db.from("profiles").select("display_name,first_name,last_name,avatar_url,avatar_gender,gender").eq("id",user.id).maybeSingle();
  const displayName=profile?.display_name?.trim()||[profile?.first_name,profile?.last_name].filter(Boolean).join(" ")||"Member";
  const fallback=profile?.avatar_gender==="female"||profile?.gender==="female"?"/assets/avatars/Default-women.png":"/assets/avatars/default-male.jpg";
  const photo=typeof profile?.avatar_url==="string"&&/^(https:\/\/|\/assets\/avatars\/)/.test(profile.avatar_url)?profile.avatar_url:fallback;
  const params=await searchParams;
  return <StoriesWorkspace key={user.id} memberId={user.id} name={displayName} avatar={photo} requestedMode={storiesLaunchMode(params.mode)} nonce={typeof params.draft==="string"?params.draft.slice(0,80):""}/>;
 }catch{return <Notice message="Stories cannot verify your account right now. Please try again later."/>}
}
