"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {restoreHomeProfileScroll,wantsHomeProfile} from "../lib/home-profile-navigation";
import {createClient} from "../../utils/supabase/client";
import ProfileNextPrayer from "../components/ProfileNextPrayer";
import HudHudProfileWorld from "./HudHudProfileWorld";
import HudHudProfileDiscovery from "./HudHudProfileDiscovery";
import {profileSettingsTiles,type ProfileSettingsPanel} from "../components/profile-settings-tiles";
import "./hudhud-profile-slide.css";

type Counts={followers:number|null;following:number|null;posts:number|null;videos:number|null;articles:number|null};
const emptyCounts:Counts={followers:null,following:null,posts:null,videos:null,articles:null};
type Props={
 memberId:string;name:string;username:string|null;hideId?:boolean|null;
 avatarUrl:string;coverUrl:string;bio:string|null;
 xp:number|null;city?:string|null;state?:string|null;country?:string|null;night:boolean;
 onClose:()=>void;onOpenGame:()=>void;
};
function openSettings(section:ProfileSettingsPanel){
 window.dispatchEvent(new CustomEvent("1muslim:open-settings",{detail:{section,returnToHomeProfile:true}}));
}
export default function HudHudProfileSlide({
 memberId,name,username,hideId,avatarUrl,coverUrl,bio,xp,city,state,country,night,onClose,onOpenGame
}:Props){
 const [counts,setCounts]=useState<Counts>(emptyCounts);
 const [pending,setPending]=useState(true);
 useEffect(()=>{if(wantsHomeProfile())return restoreHomeProfileScroll(memberId)},[memberId]);
 useEffect(()=>{
  let active=true,revision=0;
  const db=createClient();
  setCounts(emptyCounts);setPending(true);
  const load=()=>{
   const ticket=++revision;
   void Promise.all([
    db.from("profile_follows").select("follower_id",{count:"exact",head:true}).eq("following_id",memberId),
    db.from("profile_follows").select("following_id",{count:"exact",head:true}).eq("follower_id",memberId),
    db.from("posts").select("id",{count:"exact",head:true}).eq("user_id",memberId),
    db.from("post_media").select("*",{count:"exact",head:true}).eq("user_id",memberId).like("mime_type","video/%"),
    db.from("newsletter_articles").select("*",{count:"exact",head:true}).eq("author_id",memberId),
    db.from("ummah_feed_posts").select("id",{count:"exact",head:true}).eq("author_id",memberId).eq("post_type","pulse")
   ]).then(([a,b,c,d,e,pulse])=>{
    if(!active||ticket!==revision)return;
    const count=(result:{error:unknown;count:number|null})=>result.error?null:result.count??0;
    setCounts({followers:count(a),following:count(b),posts:c.error||pulse.error?null:(c.count??0)+(pulse.count??0),videos:count(d),articles:count(e)});
   }).catch(()=>{}).finally(()=>{if(active&&ticket===revision)setPending(false)});
  };
  void load();
  window.addEventListener("1muslim:follow-changed",load);
  const deleted=(event:Event)=>{if((event as CustomEvent<{owner:string}>).detail?.owner!==memberId)return;setCounts(old=>({...old,posts:old.posts===null?null:Math.max(0,old.posts-1)}));load()};
  window.addEventListener("1muslim:home-profile-post-deleted",deleted);
  return()=>{active=false;revision++;window.removeEventListener("1muslim:follow-changed",load);window.removeEventListener("1muslim:home-profile-post-deleted",deleted)};
 },[memberId]);
 const number=(value:number|null)=>pending?"…":value===null?"—":new Intl.NumberFormat().format(value);
 const location=[city,state,country].filter(Boolean).join(", ");
 const about=bio?.trim()||"Add a bio to introduce yourself.";
 const cover=/^(https:\/\/|\/assets\/)/.test(coverUrl)?coverUrl:"/assets/profile-backgrounds/obsidian.PNG";
 return <section className="hhProfileSlide" data-night={night?"true":"false"} aria-label="Your Home profile and settings">
  <article className="hhProfilePane hhProfileOverview" aria-label="Profile overview">
   <div className="hhProfileScroll">
    <div className="hhProfileHero">
     <img className="hhProfileCover" src={cover} alt="" loading="eager"/>
     <div className="hhProfileTopBar"><span>1Muslim</span>
      <button type="button" onClick={onClose} aria-label="Close profile presentation and return to HudHud">×</button>
     </div>
    </div>
    <div className="hhProfileIdentity">
     <button type="button" className="hhProfileAvatarButton" aria-label="Change your avatar" onClick={()=>openSettings("avatar")}><img className="hhProfileAvatar" src={avatarUrl} alt="Your profile picture"/></button>
     <ProfileNextPrayer initialLocation={{city,state,country}}/>
     <button type="button" className="hhProfileCoverEdit" aria-label="Edit your cover and appearance" onClick={()=>openSettings("header")}>✎</button>
     <div className="hhProfileNameRow"><h2>{name}</h2><span className="hhProfileXp">{xp===null?"—":new Intl.NumberFormat().format(xp)} <small>XP</small></span></div>
     {username&&!hideId&&<small className="hhProfileHandle">@{username}</small>}
     <p className="hhProfileBio">{about}</p>
     {location&&<p className="hhProfileLocation"><span aria-hidden="true">📍</span> {location}</p>}
     <div className="hhProfileStats" aria-label="Your profile statistics">
      <Link href="/profile?section=muslimeen&filter=followers"><strong>{number(counts.followers)}</strong><small>Followers</small></Link>
      <Link href="/profile?section=muslimeen&filter=following"><strong>{number(counts.following)}</strong><small>Following</small></Link>
      <Link href="/profile?section=posts"><strong>{number(counts.posts)}</strong><small>Posts</small></Link>
      <div><strong>{number(counts.videos)}</strong><small>Videos</small></div>
      <div><strong>{number(counts.articles)}</strong><small>Articles</small></div>
     </div>
    <div className="hhProfileActions">
     <button type="button" onClick={()=>openSettings("profile")}>✎ Edit full profile</button>
     <Link href="/create">＋ Create post</Link>
    </div>
    </div>
   </div>
  </article>
  <section className="hhProfilePane hhProfileSettings" aria-label="Your Pulse, Your World and profile settings">
   <div className="hhProfileWorldScroll">
    <HudHudProfileWorld key={memberId} memberId={memberId} onOpenAnalytics={()=>openSettings("analytics")} onOpenGame={onOpenGame} onOpenVerification={()=>openSettings("shahada")}/>
    <details className="hhProfileSettingsDisclosure">
     <summary>Profile settings <span aria-hidden="true">›</span></summary>
     <div className="hhProfileSettingsHead"><h2>Profile settings</h2><Link href="/profile">Full profile ↗</Link></div>
     <div className="hhProfileSettingsGrid">
    {profileSettingsTiles.map(item=><button type="button" key={item.id} className="hhProfileSetting" onClick={()=>openSettings(item.id)}>
     <span className="hhProfileSettingIcon" aria-hidden="true">{item.icon}</span>
     <span className="hhProfileSettingText"><strong>{item.title}</strong><small>{item.subtitle}</small></span>
     <span className="hhProfileChevron" aria-hidden="true">›</span>
    </button>)}
     </div>
    </details>
    <HudHudProfileDiscovery key={memberId} memberId={memberId}/>
   </div>
  </section>
 </section>;
}
