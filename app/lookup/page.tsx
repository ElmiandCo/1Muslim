"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useEffect,useMemo,useRef,useState,type FormEvent} from "react";
import type {DiscoverItem,DiscoverResponse} from "../lib/discover-search";
import {SHOP_HOME_CATEGORIES,homeShopProductHref} from "../lib/hudhud-shop-home";
import {productCategory} from "../lib/hudhud-shopping-intent";
import {ACCOUNT_RECENTS_CHANGED,readAccountRecents,recentStorageKey,recentTargetView} from "../lib/account-recents.mjs";
import {hasDeviceRecentConsent} from "../lib/account-recents-client";
import {decodeSavedChatTitles} from "../search/home-saved-chat-titles.mjs";
import {useHudHudShopResults} from "../search/useHudHudShopResults";
import {createClient} from "../../utils/supabase/client";
import "./lookup.css";

type Tab="All"|"Shop"|"Posts"|"Pages"|"Tags"|"People"|"Videos"|"Live Recents"|"Saved";
const TABS:Tab[]=["All","Shop","Posts","Pages","Tags","People","Videos","Live Recents","Saved"];
const HISTORY_KEY="1muslim:discover:recent-searches";
const PAGE_LINKS=[
 {title:"Home",href:"/search",terms:"home hudhud assistant search"},
 {title:"1Shop",href:"/shop",terms:"store shopping products"},
 {title:"PuLsE",href:"/pulse",terms:"pulse posts community feed"},
 {title:"Community",href:"/community",terms:"ummah community members"},
 {title:"People",href:"/profile?section=muslimeen",terms:"members profiles friends"},
 {title:"Messages",href:"/messages",terms:"messenger inbox"},
 {title:"1News",href:"/qibla/newsroom",terms:"news headlines"},
 {title:"DeepWatch",href:"/deepwatch",terms:"films series videos"},
 {title:"Qur’an Reader",href:"/quran-library",terms:"quran surah verses"},
 {title:"Stories by HudHud",href:"/stories",terms:"story video creation"},
 {title:"Games",href:"/games",terms:"games play"},
 {title:"1 Files",href:"/drive",terms:"files saved images presentations gallery"},
 {title:"Live Recents",href:"/lookup?tab=Live%20Recents",terms:"recent history requests conversations responses generated images"},
 {title:"Settings",href:"/settings",terms:"account privacy history preferences"}
];
const matches=(query:string,text:string)=>!query||text.toLocaleLowerCase().includes(query.toLocaleLowerCase());
const isRecentQuery=(query:string)=>/\b(recent|recents|history|previous|saved|my images|my presentations)\b/i.test(query);
const safeInternal=(href:string)=>href.startsWith("/")&&!href.startsWith("//")&&!href.includes("\\");
function readSearches():string[]{
 try{const value=JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]");return Array.isArray(value)?value.filter((s):s is string=>typeof s==="string"&&s.length<=90).slice(0,10):[]}
 catch{return []}
}
function PublicResult({item}:{item:DiscoverItem}){
 if(!safeInternal(item.href))return null;
 return <Link className="lookupResult" href={item.href} aria-label={"Open "+item.kind+": "+item.title}>
  {item.image?<img src={item.image} alt="" loading="lazy"/>:<span className="lookupGlyph" aria-hidden="true">{item.media==="video"?"▶":"↗"}</span>}
  <span><small>{item.kind}</small><strong>{item.title}</strong><em>{item.description}</em></span><b aria-hidden="true">›</b>
 </Link>;
}
export default function SitewideLookup(){
 const router=useRouter(),input=useRef<HTMLInputElement>(null);
 const [query,setQuery]=useState(""),[submitted,setSubmitted]=useState(""),[tab,setTab]=useState<Tab>("All"),[fromShop,setFromShop]=useState(false);
 const [searches,setSearches]=useState<string[]>([]),[directory,setDirectory]=useState<DiscoverResponse|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [owner,setOwner]=useState(""),[recentRows,setRecentRows]=useState<Array<{title:string;href:string;id:string}>>([]);
 const [chats,setChats]=useState<Array<{id:string;title:string}>>([]),[chatsState,setChatsState]=useState<"idle"|"off"|"ready"|"unavailable">("idle");
 useEffect(()=>{
  const params=new URLSearchParams(window.location.search),initial=(params.get("q")||"").slice(0,90),chosen=params.get("tab");
  setQuery(initial);setSubmitted(initial);setTab(TABS.includes(chosen as Tab)?chosen as Tab:"All");
  setFromShop(params.get("from")==="shop");setSearches(readSearches());
  const frame=requestAnimationFrame(()=>input.current?.focus({preventScroll:true}));
  return()=>cancelAnimationFrame(frame);
 },[]);
 useEffect(()=>{
  let active=true;
  const client=createClient();
  void client.auth.getUser().then(({data:{user},error})=>{if(active)setOwner(!error&&user&&!user.is_anonymous?user.id:"")},()=>{if(active)setOwner("")});
  const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{
   if(!active)return;
   setOwner(session?.user&&!session.user.is_anonymous?session.user.id:"");
   setChats([]);setChatsState("idle");setRecentRows([]);
  });
  return()=>{active=false;subscription.unsubscribe()};
 },[]);
 // Read device metadata only for the signed-in owner who enabled recording.
 useEffect(()=>{
  const refresh=()=>{
   const key=recentStorageKey(owner);
   if(!key||!hasDeviceRecentConsent(key)){setRecentRows([]);return}
   try{
    const rows=readAccountRecents(localStorage.getItem(key));
    setRecentRows(rows.flatMap(row=>{
     const view=recentTargetView(row.target);
     return view?[{title:view.label,href:view.href,id:view.key}]:[];
    }).filter((row,index,all)=>all.findIndex(other=>other.id===row.id)===index).slice(0,50));
   }catch{setRecentRows([])}
  };
  refresh();window.addEventListener(ACCOUNT_RECENTS_CHANGED,refresh);window.addEventListener("storage",refresh);
  return()=>{window.removeEventListener(ACCOUNT_RECENTS_CHANGED,refresh);window.removeEventListener("storage",refresh)};
 },[owner]);
 useEffect(()=>{
  if(!owner||!(tab==="Saved"||tab==="Live Recents"||isRecentQuery(submitted))){setChats([]);setChatsState("idle");return}
  let active=true;const controller=new AbortController();
  setChatsState("idle");setChats([]);
  void fetch("/api/hudhud/memory?view=titles",{credentials:"same-origin",cache:"no-store",
   headers:{"x-hudhud-owner":owner},signal:controller.signal})
   .then(async response=>{if(!response.ok)throw Error("history unavailable");return response.json()})
   .then(data=>{
    if(!active)return;
    const view=decodeSavedChatTitles(data,owner);
    setChats(view.status==="ready"?view.rows:[]);setChatsState(view.status==="loading"?"idle":view.status);
   }).catch(()=>{if(active)setChatsState("unavailable")});
  return()=>{active=false;controller.abort()};
 },[owner,tab,submitted]);
 useEffect(()=>{
  if(!submitted.trim()||tab==="Live Recents"||tab==="Saved"){setDirectory(null);setBusy(false);setError("");return}
  const controller=new AbortController();let active=true;setBusy(true);setError("");
  void fetch("/api/discover/search?q="+encodeURIComponent(submitted),{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async response=>{if(!response.ok)throw Error("Search is unavailable");return response.json() as Promise<DiscoverResponse>})
   .then(data=>{if(active)setDirectory(data)}).catch(()=>{if(active){setDirectory(null);setError("Search is temporarily unavailable. Please retry.")}})
   .finally(()=>{if(active)setBusy(false)});
  return()=>{active=false;controller.abort()};
 },[submitted,tab]);
 const shop=useHudHudShopResults("shop for "+submitted,Boolean(submitted.trim())&&(tab==="All"||tab==="Shop"));
 const pages=useMemo(()=>PAGE_LINKS.filter(item=>matches(submitted,item.title+" "+item.terms)).slice(0,12),[submitted]);
 const allResults=useMemo(()=>{
  if(!directory)return [] as DiscoverItem[];
  const seen=new Set<string>();
  return Object.values(directory.groups).flat().filter(item=>{
   if(!safeInternal(item.href)||seen.has(item.kind+item.id))return false;
   seen.add(item.kind+item.id);return true;
  }).slice(0,100);
 },[directory]);
 const posts=allResults.filter(item=>item.kind==="Posts"||item.kind==="Comments");
 const people=allResults.filter(item=>item.kind==="People");
 const videos=allResults.filter(item=>item.kind==="Videos"||item.kind==="Movies & Series");
 const other=allResults.filter(item=>!["Posts","Comments","People","Videos","Movies & Series"].includes(item.kind));
 const tags=[...new Set(posts.flatMap(item=>Array.from((item.title+" "+item.description).matchAll(/#[^\s#.,!?\/]{2,40}/g),m=>m[0])))].slice(0,14);
 const showRecents=tab==="Live Recents"||tab==="Saved"||(tab==="All"&&isRecentQuery(submitted));
 const showPublic=tab==="All"||tab==="Posts"||tab==="Videos"||tab==="People"||tab==="Tags";
 const noQuery=!submitted.trim();
 const selectTab=(next:Tab)=>{setTab(next);const params=new URLSearchParams(window.location.search);params.set("tab",next);window.history.replaceState(null,"","/lookup?"+params.toString())};
 const submit=(event?:FormEvent)=>{event?.preventDefault();const value=query.trim().slice(0,90);setSubmitted(value);
  const params=new URLSearchParams();if(value)params.set("q",value);if(tab!=="All")params.set("tab",tab);if(fromShop)params.set("from","shop");
  window.history.replaceState(null,"","/lookup"+(params.size?"?"+params.toString():""));
  if(value){const next=[value,...searches.filter(s=>s.toLowerCase()!==value.toLowerCase())].slice(0,10);setSearches(next);try{localStorage.setItem(HISTORY_KEY,JSON.stringify(next))}catch{}}
 };
 const removeSearch=(value:string)=>{const next=searches.filter(s=>s!==value);setSearches(next);try{localStorage.setItem(HISTORY_KEY,JSON.stringify(next))}catch{}};
 const choose=(value:string)=>{setQuery(value);setSubmitted(value);const params=new URLSearchParams({q:value});if(fromShop)params.set("from","shop");window.history.replaceState(null,"","/lookup?"+params.toString())};
 const category=SHOP_HOME_CATEGORIES.find(c=>productCategory(c.query)===productCategory(shop.subject));
 return <main className="lookupPage">
  <header className="lookupTop">
   <button type="button" className="lookupBack" aria-label="Back" onClick={()=>{if(window.history.length>1)router.back();else router.push(fromShop?"/shop":"/search")}}>‹</button>
   <form role="search" className="lookupForm" onSubmit={submit}>
    <span aria-hidden="true">⌕</span><input ref={input} type="search" value={query} onChange={e=>setQuery(e.target.value)} maxLength={90} placeholder="Search 1Muslim" aria-label="Search all of 1Muslim" enterKeyHint="search"/>
    {query&&<button type="button" onClick={()=>{setQuery("");input.current?.focus()}} aria-label="Clear search">×</button>}
   </form><button type="button" className="lookupSubmit" onClick={()=>submit()}>Search</button>
  </header>
  <div className="lookupTabs" role="group" aria-label="Search categories">{TABS.map(item=><button type="button" key={item} aria-pressed={tab===item} onClick={()=>selectTab(item)}>{item}</button>)}</div>
  {noQuery&&tab!=="Live Recents"&&tab!=="Saved"&&<section className="lookupSuggestions"><h2>Recent searches</h2>
   {searches.length?searches.map(value=><div className="lookupSearchSuggestion" key={value}><button type="button" onClick={()=>choose(value)}><span aria-hidden="true">◷</span>{value}</button><button type="button" aria-label={"Remove "+value} onClick={()=>removeSearch(value)}>×</button></div>):<p>Search products, posts, pages, tags and more.</p>}
   <h2>Explore 1Muslim</h2><div className="lookupQuickLinks">{PAGE_LINKS.slice(0,8).map(item=><Link href={item.href} key={item.title}>{item.title} <span aria-hidden="true">↗</span></Link>)}</div>
  </section>}
  {(tab==="All"||tab==="Shop")&&Boolean(submitted)&&<section className="lookupSection" aria-label="Shopping products">
   <h2>1Shop products</h2>
   {!shop.subject?<p>That product category isn't supported by the live 1Shop search yet. Browse the current retailer collections.</p>:shop.status==="loading"||shop.status==="idle"?<p role="status">Looking for retailer listings…</p>:shop.status==="error"?<p role="status">{shop.error}</p>:!shop.products.length?<p>No matching retailer listings available right now.</p>:<div className="lookupProductGrid">{shop.products.map(product=>{
    const href=category?homeShopProductHref(category.query,product.productUrl):null;
    return href?<Link href={href} className="lookupProduct" key={product.productUrl}>{product.imageUrl?<img src={product.imageUrl} alt="" loading="lazy"/>:<span className="lookupProductFallback">Image unavailable</span>}<strong>{product.title}</strong><span>{product.merchant}</span><b>{product.price?.replace(/^USD /,"$")||"See retailer price"}</b></Link>:null;
   })}</div>}
   <Link className="lookupMore" href="/shop">Open full 1Shop ↗</Link>
  </section>}
  {(tab==="All"||tab==="Pages"||tab==="Shop")&&Boolean(submitted)&&pages.length>0&&<section className="lookupSection"><h2>Pages</h2>{pages.map(item=><Link className="lookupResult lookupPageResult" href={item.href} key={item.href}><span className="lookupGlyph">↗</span><span><small>1Muslim page</small><strong>{item.title}</strong></span><b aria-hidden="true">›</b></Link>)}</section>}
  {showPublic&&Boolean(submitted)&&<>
   {busy&&<p className="lookupStatus" role="status">Searching across 1Muslim…</p>}
   {error&&<p className="lookupStatus" role="status">{error}</p>}
   {(tab==="All"||tab==="Posts")&&posts.length>0&&<section className="lookupSection"><h2>Posts &amp; comments</h2>{posts.slice(0,25).map(item=><PublicResult key={item.kind+item.id} item={item}/>)}</section>}
   {(tab==="All"||tab==="Tags")&&tags.length>0&&<section className="lookupSection"><h2>Tags</h2><div className="lookupTagLinks">{tags.map(tag=><button type="button" key={tag} onClick={()=>{setTab("Posts");choose(tag)}}>{tag}</button>)}</div></section>}
   {(tab==="All"||tab==="People")&&people.length>0&&<section className="lookupSection"><h2>People</h2>{people.slice(0,20).map(item=><PublicResult key={item.kind+item.id} item={item}/>)}</section>}
   {(tab==="All"||tab==="Videos")&&videos.length>0&&<section className="lookupSection"><h2>Videos &amp; DeepWatch</h2>{videos.slice(0,22).map(item=><PublicResult key={item.kind+item.id} item={item}/>)}</section>}
   {tab==="All"&&other.length>0&&<section className="lookupSection"><h2>More results</h2>{other.slice(0,18).map(item=><PublicResult key={item.kind+item.id} item={item}/>)}</section>}
   {directory&&!busy&&!allResults.length&&tab!=="All"&&<p className="lookupStatus">No matches in this category.</p>}
  </>}
  {showRecents&&<section className="lookupSection" aria-label="Your Live Recents">
   <h2>Live Recents</h2><p>Only your authorized account history and device activity appear here. Saved files open in 1 Files.</p>
   {!owner?<p>Sign in to find private requests, images, presentations and responses.</p>:<>
    {tab!=="Saved"&&recentRows.length>0&&<><h3>Recent activity on this device</h3>{recentRows.map(row=><Link key={row.id} href={row.href} className="lookupResult lookupPageResult"><span className="lookupGlyph">◷</span><span><small>Recent activity</small><strong>{row.title}</strong></span><b aria-hidden="true">›</b></Link>)}</>}
    <h3>Saved conversations &amp; responses</h3>
    {chatsState==="unavailable"?<p role="status">Saved conversations could not be loaded.</p>:chatsState==="off"?<p>Chat history is off. You can adjust it in Settings.</p>:chatsState==="idle"?<p role="status">Checking account history…</p>:chats.length?chats.map(row=><Link key={row.id} href={"/hudhud?session="+encodeURIComponent(row.id)} className="lookupResult lookupPageResult"><span className="lookupGlyph">◷</span><span><small>Saved chat · Open original conversation</small><strong>{row.title}</strong></span><b aria-hidden="true">›</b></Link>):<p>No saved conversations found.</p>}
    {!recentRows.length&&tab!=="Saved"&&<p>Device activity is empty or turned off; you can enable it in Live Recents.</p>}
   </>}
   <Link className="lookupMore" href="/drive">Browse saved AI images &amp; presentations in 1 Files ↗</Link>
   <p className="lookupNote">Original presentation replay is offered only when a saved audio-and-visual recording exists. Opening a chat does not create or replay an old recording.</p>
  </section>}
  {noQuery&&(tab==="Live Recents"||tab==="Saved")&&<p className="lookupStatus">Search your private items above, or open an item directly.</p>}
  <footer className="lookupFoot"><Link href={"/search"+(query?"?q="+encodeURIComponent(query):"")}>Open in HudHud ↗</Link><span>Results use current 1Muslim permissions. Retailer prices and availability are checked on the retailer's site.</span></footer>
 </main>;
}
