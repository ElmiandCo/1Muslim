"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import "./hudhud-profile-slide.css";

type Post={id:string;body:string|null;created_at:string};
type Counts={followers:number|null;following:number|null;posts:number|null};
type Props={
 memberId:string;name:string;username:string|null;hideId?:boolean|null;
 avatarUrl:string;coverUrl:string;bio:string|null;
 onClose:()=>void;onAsk:(query:string)=>void;
};
export default function HudHudProfileSlide({
 memberId,name,username,hideId,avatarUrl,coverUrl,bio,onClose,onAsk
}:Props){
 const [counts,setCounts]=useState<Counts>({followers:null,following:null,posts:null});
 const [posts,setPosts]=useState<Post[]>([]);
 const [pending,setPending]=useState(true);
 useEffect(()=>{
  let mounted=true;const db=createClient();
  setPending(true);setCounts({followers:null,following:null,posts:null});setPosts([]);
  void Promise.all([
   db.from("profile_follows").select("follower_id",{count:"exact",head:true}).eq("following_id",memberId),
   db.from("profile_follows").select("following_id",{count:"exact",head:true}).eq("follower_id",memberId),
   db.from("posts").select("id",{count:"exact",head:true}).eq("user_id",memberId),
   db.from("posts").select("id,body,created_at").eq("user_id",memberId).order("created_at",{ascending:false}).limit(3)
  ]).then(([a,b,c,d])=>{
   if(!mounted)return;
   setCounts({followers:a.error?null:a.count??0,following:b.error?null:b.count??0,posts:c.error?null:c.count??0});
   setPosts(d.error?[]:(d.data||[]) as Post[]);
  }).catch(()=>{}).finally(()=>{if(mounted)setPending(false)});
  return()=>{mounted=false};
 },[memberId]);
 const number=(value:number|null)=>pending?"…":value===null?"—":new Intl.NumberFormat().format(value);
 const about=bio?.trim()||"Add a bio to introduce yourself to the community.";
 const cover=/^(https:\/\/|\/assets\/)/.test(coverUrl)?coverUrl:"/assets/profile-backgrounds/obsidian.PNG";
 return <section className="hhProfileSlide" aria-label="Your HudHud profile presentation">
  <div className="hhProfileHero">
   <img className="hhProfileCover" src={cover} alt="" loading="eager"/>
   <div className="hhProfileShade"/>
   <div className="hhProfileTopBar"><span>MY PROFILE · 1MUSLIM.LIVE</span>
    <button type="button" onClick={onClose} aria-label="Close profile presentation and return to HudHud">×</button>
   </div>
   <div className="hhProfileIdentity">
    <Link href="/profile" aria-label="Edit your profile picture on the full profile page"><img className="hhProfileAvatar" src={avatarUrl} alt="Your profile picture"/></Link>
    <div className="hhProfileIdentityText"><strong>{name}</strong>
     {username&&!hideId&&<small>@{username}</small>}
     <Link href="/profile" className="hhProfileBio"><span>Bio</span> {about} <span aria-hidden="true">↗</span></Link>
    </div>
   </div>
  </div>
  <div className="hhProfileLower">
   <div className="hhProfileStats" aria-label="Your live profile statistics">
    <Link href="/profile?section=muslimeen"><strong>{number(counts.followers)}</strong><small>Followers</small></Link>
    <Link href="/profile?section=muslimeen"><strong>{number(counts.following)}</strong><small>Following</small></Link>
    <Link href="/profile?section=posts"><strong>{number(counts.posts)}</strong><small>Posts</small></Link>
    <Link href="/profile?section=muslimeen"><strong aria-hidden="true">↗</strong><small>Friends</small></Link>
   </div>
   <div className="hhProfileActions">
    <Link href="/profile" className="hhProfileEdit">✎ <span>Edit full profile</span></Link>
    <Link href="/create" className="hhProfileCreate">＋ <span>Create post</span></Link>
   </div>
   <button className="hhProfileAsk" type="button" onClick={()=>onAsk("How can I get more friends and followers on 1Muslim?")}>
    <img src="/assets/hudhud-logo.PNG" alt=""/><span><b>Ask HudHud</b> How do I get more followers?</span><span aria-hidden="true">↗</span>
   </button>
   <div className="hhProfilePostArea">
    {counts.posts===0?<div className="hhProfileFirstPost">
      <div><small>YOUR STORY STARTS HERE</small><h2>Create your first post</h2><p>Share something meaningful with the community.</p>
      <Link href="/create">＋ Create a post <span aria-hidden="true">↗</span></Link></div>
      <div className="hhProfilePostArt" aria-hidden="true"><i/><i/><span>✦</span></div>
     </div>:
     <><div className="hhProfilePostTitle"><h2>Recent posts</h2><Link href="/profile?section=posts">View all ↗</Link></div>
     {posts.length?posts.map(post=><Link className="hhProfilePost" href="/profile?section=posts" key={post.id}>
       <p>{post.body?.trim()||"View your post and media"}</p><small>{new Date(post.created_at).toLocaleDateString()}</small>
      </Link>):<div className="hhProfilePostPending">{pending?"Loading your posts…":"See your posts in your full profile."}</div>}
     </>}
   </div>
  </div>
 </section>;
}
