import Link from "next/link";
import {createClient} from "../../utils/supabase/server";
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
  const {data:profile}=await db.from("profiles").select("display_name,first_name,last_name,avatar_url,avatar_gender,gender,avatar_config").eq("id",user.id).maybeSingle();
  const displayName=profile?.display_name?.trim()||[profile?.first_name,profile?.last_name].filter(Boolean).join(" ")||"Member";
  const fallback=profile?.avatar_gender==="female"||profile?.gender==="female"?"/assets/avatars/Default-women.png":"/assets/avatars/default-male.jpg";
  const config=profile?.avatar_config&&typeof profile.avatar_config==="object"&&!Array.isArray(profile.avatar_config)?profile.avatar_config as Record<string,unknown>:{};
  const candidate=typeof config.selectedAvatarUrl==="string"?config.selectedAvatarUrl:profile?.avatar_url;
  const photo=typeof candidate==="string"&&/^(https:\/\/|\/assets\/avatars\/)/.test(candidate)?candidate:fallback;
  const params=await searchParams;
  return <StoriesWorkspace key={user.id} memberId={user.id} name={displayName} avatar={photo} requestedMode={storiesLaunchMode(params.mode)} nonce={typeof params.draft==="string"?params.draft.slice(0,80):""}/>;
 }catch{return <Notice message="Stories cannot verify your account right now. Please try again later."/>}
}
