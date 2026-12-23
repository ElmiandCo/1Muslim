"use client";
import {useEffect,useMemo,useState,type ReactNode} from "react";
import {PULSE_TOPICS,PULSE_LEGACY_TERMS,pulseGradient,pulsePostTags,pulsePostTitle,uniquePulsePosts,type PulsePost,type PulseTopic} from "../lib/pulse";
import {pulseSearchScore,pulseDiscoveryStep,pulseApplySavedEdit} from "./pulse-live-discovery.mjs";
import PulseTopicArtwork from "./PulseTopicArtwork";
import styles from "./pulse.module.css";
type Person={id:string;name:string;handle:string|null};
type Item={key:string;label:string;score:number;kind:"topic";topic:PulseTopic}|{key:string;label:string;score:number;kind:"post";post:PulsePost}|{key:string;label:string;score:number;kind:"person";person:Person};
type Results={query:string;viewer:string|null;posts:PulsePost[];people:Person[];failed:boolean};
const matching=(query:string,posts:PulsePost[],people:Person[])=>{
 const items:Item[]=[];
 for(const [label,id] of PULSE_TOPICS){const score=pulseSearchScore(query,[label,id,...PULSE_LEGACY_TERMS[id]]);if(score)items.push({key:"topic:"+id,label,score,kind:"topic",topic:id})}
 for(const p of posts){const score=pulseSearchScore(query,[pulsePostTitle(p),pulsePostTags(p).map(t=>PULSE_TOPICS.find(x=>x[1]===t)?.[0]||t).join(" "),p.author_name||"",p.body||""]);if(score)items.push({key:"post:"+p.id,label:pulsePostTitle(p),score,kind:"post",post:p})}
 for(const p of people){const score=pulseSearchScore(query,[p.name||"",p.handle||""]);if(score)items.push({key:"person:"+p.id,label:p.name||"Community member",score,kind:"person",person:p})}
 return items.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key)).slice(0,8);
};
function validPosts(value:unknown):PulsePost[]{return Array.isArray(value)?value.filter((p):p is PulsePost=>!!p&&typeof p.id==="string"&&typeof p.body==="string"&&typeof p.created_at==="string"&&typeof p.author_id==="string"):[]}
function validPeople(value:unknown):Person[]{return Array.isArray(value)?value.filter((p):p is Person=>!!p&&typeof p.id==="string"&&typeof p.name==="string"&&(p.handle===null||typeof p.handle==="string")):[]}
export default function PulseLiveDiscovery({query,viewer,posts,savedEdit,onClear,renderPost}:{query:string;viewer:string|null;posts:PulsePost[];savedEdit:{viewer:string|null;post:Partial<PulsePost>&{id:string}}|null;onClear:()=>void;renderPost:(post:PulsePost,expanded:boolean)=>ReactNode}){
 const clean=query.trim().slice(0,100);
 const [remote,setRemote]=useState<Results|null>(null),[selection,setSelection]=useState<{query:string;item:Item}|null>(null);
 const [related,setRelated]=useState<{key:string;query:string;posts:PulsePost[];failed:boolean}|null>(null);
 const [shown,setShown]=useState<Item[]>([]),[leaving,setLeaving]=useState(""),[reduce,setReduce]=useState(false);
 // A successful author PATCH also updates posts owned by discovery rather than the parent feed.
 const ownEdit=savedEdit?.viewer===viewer?savedEdit:null;
 useEffect(()=>{
  if(!ownEdit||!viewer)return;
  const patch=ownEdit.post,update=(p:PulsePost)=>pulseApplySavedEdit(p,patch);
  setSelection(old=>{if(!old||old.item.kind!=="post"||old.item.post.id!==patch.id)return old;const post=update(old.item.post);return {...old,item:{...old.item,post,label:pulsePostTitle(post)}}});
  setRemote(old=>old&&old.viewer===viewer?{...old,posts:old.posts.map(update)}:old);
  setRelated(old=>old?{...old,posts:old.posts.map(update)}:old);
 },[ownEdit,viewer]);
 const chosen=useMemo(()=>{if(selection?.query!==clean)return null;const item=selection.item;if(item.kind!=="post")return item;const updated=posts.find(p=>p.id===item.post.id);return updated?{...item,label:pulsePostTitle(updated),post:updated}:item},[selection,clean,posts]);
 const chosenKey=chosen?.key||"";
 const fresh=remote?.query===clean&&remote.viewer===viewer?remote:null;
 useEffect(()=>{const m=window.matchMedia("(prefers-reduced-motion: reduce)"),sync=()=>setReduce(m.matches);sync();m.addEventListener("change",sync);return()=>m.removeEventListener("change",sync)},[]);
 useEffect(()=>{
  if(clean.length<2||chosenKey)return;
  const controller=new AbortController();let active=true;
  const fetchJson=async(url:string)=>{const r=await fetch(url,{signal:controller.signal,cache:"no-store"});if(!r.ok)throw Error("Search unavailable");return r.json()};
  const timer=window.setTimeout(()=>{void Promise.allSettled([fetchJson("/api/community-posts?"+new URLSearchParams({pulse:"1",limit:"24",q:clean})),fetchJson("/api/pulse/people?q="+encodeURIComponent(clean))]).then(([p,u])=>{if(!active)return;setRemote({query:clean,viewer,posts:p.status==="fulfilled"?validPosts(p.value.posts):[],people:u.status==="fulfilled"?validPeople(u.value.people):[],failed:p.status==="rejected"||u.status==="rejected"})})},240);
  return()=>{active=false;clearTimeout(timer);controller.abort()};
 },[clean,viewer,chosenKey,ownEdit]);
 const target=useMemo(()=>{
  if(chosen)return [chosen];
  const merged=uniquePulsePosts([...posts,...(fresh?.posts||[])]);
  const people=new Map<string,Person>();
  for(const p of merged)if(p.author_id&&p.author_name)people.set(p.author_id,{id:p.author_id,name:p.author_name,handle:null});
  for(const person of fresh?.people||[])people.set(person.id,person);
  return matching(clean,merged,[...people.values()]);
 },[clean,posts,fresh,chosen]);
 const targetMap=useMemo(()=>new Map(target.map(item=>[item.key,item])),[target]);
 useEffect(()=>{
  if(reduce){setLeaving("");setShown(old=>old.length===target.length&&old.every((x,i)=>x===target[i])?old:target);return}
  const step=pulseDiscoveryStep(shown.map(x=>x.key),target.map(x=>x.key));
  if(step.kind==="stable"){setLeaving("");return}
  if(step.kind==="remove"){
   setLeaving(step.id);const timer=window.setTimeout(()=>{setShown(old=>old.filter(item=>item.key!==step.id));setLeaving("")},180);return()=>clearTimeout(timer)
  }
  setLeaving("");const timer=window.setTimeout(()=>{const item=targetMap.get(step.id);if(item)setShown(old=>{if(old.some(x=>x.key===item.key))return old;const next=[...old];next.splice(step.index,0,item);return next})},180);return()=>clearTimeout(timer)
 },[shown,target,targetMap,reduce]);
 useEffect(()=>{
  if(!chosen||chosen.kind==="post")return;
  const controller=new AbortController();let active=true;
  const p=new URLSearchParams({pulse:"1",limit:"24"});if(chosen.kind==="topic")p.set("topic",chosen.topic);else p.set("authorId",chosen.person.id);
  void fetch("/api/community-posts?"+p,{cache:"no-store",signal:controller.signal}).then(async r=>{if(!r.ok)throw Error("Posts unavailable");return r.json()}).then(j=>{if(active)setRelated({key:chosen.key,query:clean,posts:uniquePulsePosts(validPosts(j.posts)),failed:false})}).catch(()=>{if(active)setRelated({key:chosen.key,query:clean,posts:[],failed:true})});
  return()=>{active=false;controller.abort()};
 },[chosen,clean,viewer,ownEdit]);
 const resolvedRelated=related?.key===chosenKey&&related.query===clean?related:null;
 const settled=shown.length===target.length&&shown.every(x=>targetMap.has(x.key))&&!leaving;
 return <section className={styles.categoryArea} aria-label="Explore PuLsE search results">
  <div className={styles.categoryHeading}><span>Explore topics · Live discovery</span><button type="button" onClick={()=>{if(chosen){setSelection(null);setRelated(null)}else onClear()}}>{chosen?"All matches":"Clear search"}</button></div>
  <div className={styles.discoveryResults} aria-label="Live matches">
   {shown.map(original=>{const item=targetMap.get(original.key)||original,leavingNow=leaving===item.key,eligible=targetMap.has(item.key);const tag:PulseTopic=item.kind==="topic"?item.topic:item.kind==="post"?(pulsePostTags(item.post)[0]??"daily-life"):"daily-life";const src=item.kind==="post"&&item.post.media_type?.startsWith("image/")?item.post.media_url:null;return <div className={styles.discoverySlot} key={item.key} data-leaving={leavingNow}><button type="button" className={styles.discoveryCard} aria-pressed={chosenKey===item.key} disabled={!eligible||leavingNow} onClick={()=>{setRelated(null);setSelection({query:clean,item})}}><span className={styles.discoveryArtwork} style={{background:pulseGradient(tag)}}>{src?<img src={src} alt="" loading="lazy" decoding="async"/>:item.kind==="person"?<strong>{item.label.slice(0,1)}</strong>:<PulseTopicArtwork topic={tag}/>}</span><small>{item.kind==="person"?"Person":item.kind==="topic"?"Topic":"Post"}</small><strong>{item.label}</strong></button></div>})}
  </div>
  <p className={styles.discoveryStatus} role="status">{chosen?"Showing "+chosen.label:clean.length>=2&&!fresh?"Finding matches…":!target.length?"No matching topics, posts or people.":target.length+" best matches"}{fresh?.failed?" · Some results could not load.":""}</p>
  {chosen&&settled&&<div className={styles.discoveryContent}>{chosen.kind==="post"?renderPost(chosen.post,true):!resolvedRelated?<p role="status">Loading related posts…</p>:resolvedRelated.failed?<p role="alert">Related posts could not load.</p>:resolvedRelated.posts.length?resolvedRelated.posts.map(p=><div key={p.id}>{renderPost(p,false)}</div>):<p className={styles.empty}>No matching posts in this selection.</p>}</div>}
 </section>;
}
