"use client";
import {currentPostTheme} from "../lib/post-theme";

import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {createPortal} from "react-dom";
import {createClient} from "../../utils/supabase/client";
import styles from "./PostDesignStudio.module.css";
import * as tus from "tus-js-client";

type Theme="emerald"|"gold"|"midnight"|"ivory";
type Template="reflection"|"reminder"|"verse"|"hadith"|"question"|"announcement";
type Motion="none"|"glow"|"float";
const templates:Template[]=["reflection","reminder","verse","hadith","question","announcement"];
const themes:Theme[]=["emerald","gold","midnight","ivory"];
const draftKey="1muslim-home-community-draft";
const uploadVerses=[{"ar":"إِنَّ مَعَ الْعُسْرِ يُسْرًا","en":"Indeed, with hardship comes ease.","ref":"Qur’an 94:6"},{"ar":"فَاذْكُرُونِي أَذْكُرْكُمْ","en":"So remember Me; I will remember you.","ref":"Qur’an 2:152"},{"ar":"إِنَّ اللَّهَ مَعَ الصَّابِرِينَ","en":"Indeed, Allah is with the patient.","ref":"Qur’an 2:153"}];
const badLanguage=(value:string)=>/(^|[^a-z])f[\\W_]*u[\\W_]*c[\\W_]*k(?:[\\W_]*(?:s|e[\\W_]*d|i[\\W_]*n[\\W_]*g))?(?=$|[^a-z])/i.test(value.normalize("NFKC"));
type QuickIconName="photo"|"video"|"verse"|"studio"|"preview";
function QuickIcon({name}:{name:QuickIconName}){const common={fill:"none",stroke:"currentColor",strokeWidth:1.8,strokeLinecap:"round" as const,strokeLinejoin:"round" as const};return <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" {...common}>{name==="photo"?<><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9" r="1.6"/><path d="m4 17 5.5-5 3.5 3 3-3 5 5"/></>:name==="video"?<><rect x="3" y="5" width="14" height="14" rx="3"/><path d="m17 10 4-3v10l-4-3"/></>:name==="verse"?<><path d="M12 3 4 7v10l8 4 8-4V7l-8-4Z"/><path d="M8 9h8M8 12h8M10 15h4"/></>:name==="studio"?<><path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z"/><path d="m19 17 .6 1.4L21 19l-1.4.6L19 21l-.6-1.4L17 19l1.4-.6L19 17Z"/></>:<><path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/><path d="M17.5 3.5h3v3" strokeWidth="1.4"/></>}</svg>}
export default function PostDesignStudio(){
 const router=useRouter();
 const [verseOpen,setVerseOpen]=useState(false);const [postPreviewOpen,setPostPreviewOpen]=useState(false); const [surahs,setSurahs]=useState<{number:number;englishName:string;numberOfAyahs:number}[]>([]); const [chapter,setChapter]=useState(2);const [verseNumber,setVerseNumber]=useState(94);const [verseLanguage,setVerseLanguage]=useState<"both"|"arabic"|"english">("both");const [verseBusy,setVerseBusy]=useState(false);const [verseError,setVerseError]=useState("");
 const [text,setText]=useState("");const [theme,setTheme]=useState<Theme>("emerald");const [template,setTemplate]=useState<Template>("reflection");const [motion,setMotion]=useState<Motion>("none");
 const [panel,setPanel]=useState<"design"|"post"|"share">("post");const [tool,setTool]=useState<"background"|"template"|"effects"|"media"|null>(null);
 const [daily,setDaily]=useState(false);const [eligible,setEligible]=useState(false);const [checked,setChecked]=useState(false);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");const [error,setError]=useState("");const [confirm,setConfirm]=useState(false);
 const [uploadProgress,setUploadProgress]=useState<number|null>(null);
 const [verseIndex,setVerseIndex]=useState(0); const [verseSelected,setVerseSelected]=useState(false); const [versePreview,setVersePreview]=useState<{ar:string;en:string}|null>(null); const [versePreviewLoading,setVersePreviewLoading]=useState(false);
 useEffect(()=>{if(!busy)return;setVerseIndex(Math.floor(Math.random()*uploadVerses.length));const timer=window.setInterval(()=>setVerseIndex(i=>(i+1)%uploadVerses.length),8500);return()=>window.clearInterval(timer)},[busy]);
 const [media,setMedia]=useState<{url:string;type:"image"|"video";name:string;file:File}|null>(null);
 const mediaRef=useRef<HTMLInputElement>(null);const editorRef=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{try{setText(sessionStorage.getItem(draftKey)||"");const raw=localStorage.getItem("1muslim:post-design:v1");if(raw){const saved=JSON.parse(raw);if(themes.includes(saved.theme))setTheme(saved.theme);if(templates.includes(saved.template))setTemplate(saved.template);if(["none","glow","float"].includes(saved.motion))setMotion(saved.motion)}}catch{}},[]);
 useEffect(()=>{try{localStorage.setItem("1muslim:post-design:v1",JSON.stringify({theme,template,motion}))}catch{}},[theme,template,motion]);
 useEffect(()=>{let active=true;const check=async()=>{try{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!active)return;if(!user){setEligible(true);setDaily(true);setChecked(true);return}
 const now=new Date();const midnight=new Date(now);midnight.setHours(0,0,0,0);
 const {data,error}=await db.from("ummah_feed_posts").select("id,created_at").eq("author_id",user.id).gte("created_at",new Date(now.getTime()-86400000).toISOString()).order("created_at",{ascending:false}).limit(100);
 if(error)throw error;const allowed=!(data||[]).some(p=>new Date(p.created_at)>=midnight)&&(data||[]).length<2;setEligible(allowed);setDaily(allowed);setChecked(true);
 }catch{if(active){setEligible(false);setDaily(false);setChecked(true)}}};void check();const refresh=()=>void check();window.addEventListener("1muslim:community-post-published",refresh);const interval=setInterval(refresh,60000);return()=>{active=false;clearInterval(interval);window.removeEventListener("1muslim:community-post-published",refresh)}},[]);
 useEffect(()=>{const handle=(event:Event)=>{const mode=(event as CustomEvent<{mode:string}>).detail?.mode;if(mode==="daily"&&eligible)setDaily(true);if(mode==="regular")setDaily(false);setPanel("post");editorRef.current?.focus()};window.addEventListener("hudhud-compose",handle);return()=>window.removeEventListener("hudhud-compose",handle)},[eligible]);
 useEffect(()=>()=>{if(media)URL.revokeObjectURL(media.url)},[media]);
 useEffect(()=>{if(!verseOpen||surahs.length)return;let live=true;fetch("https://api.alquran.cloud/v1/meta").then(r=>{if(!r.ok)throw Error("Unable to load chapters");return r.json()}).then(data=>{if(live)setSurahs((data.data?.surahs?.references||[]).map((x:{number:number;englishName:string;numberOfAyahs:number})=>({number:x.number,englishName:x.englishName,numberOfAyahs:x.numberOfAyahs})))}).catch(()=>{if(live)setVerseError("Unable to load chapter list. Try again.")});return()=>{live=false}},[verseOpen,surahs.length]);
 useEffect(()=>{if(!verseOpen||!verseSelected||verseNumber<1)return;const controller=new AbortController();setVersePreview(null);setVersePreviewLoading(true);fetch(`https://api.alquran.cloud/v1/ayah/${chapter}:${verseNumber}/editions/quran-uthmani,en.sahih`,{signal:controller.signal}).then(r=>{if(!r.ok)throw Error("Preview unavailable");return r.json()}).then(d=>{const items=d.data||[];setVersePreview({ar:items.find((x:{edition?:{identifier?:string}})=>x.edition?.identifier==="quran-uthmani")?.text||"",en:items.find((x:{edition?:{identifier?:string}})=>x.edition?.identifier==="en.sahih")?.text||""})}).catch(()=>{if(!controller.signal.aborted)setVersePreview(null)}).finally(()=>{if(!controller.signal.aborted)setVersePreviewLoading(false)});return()=>controller.abort()},[verseOpen,verseSelected,chapter,verseNumber]);
 const insertVerse=async()=>{setVerseBusy(true);setVerseError("");try{const count=surahs.find(x=>x.number===chapter)?.numberOfAyahs;if(!Number.isInteger(verseNumber)||verseNumber<1||(count&&verseNumber>count))throw Error("Select a valid verse number.");const r=await fetch(`https://api.alquran.cloud/v1/ayah/${chapter}:${verseNumber}/editions/quran-uthmani,en.sahih`);if(!r.ok)throw Error("Could not load the verse.");const d=await r.json();const items=d.data;if(!Array.isArray(items)||items.length<2)throw Error("Verse translation unavailable.");const arabic=items.find((x:{edition?:{identifier?:string}})=>x.edition?.identifier==="quran-uthmani")?.text;const english=items.find((x:{edition?:{identifier?:string}})=>x.edition?.identifier==="en.sahih")?.text;if((verseLanguage!=="english"&&!arabic)||(verseLanguage!=="arabic"&&!english))throw Error("Verse text unavailable.");const label=`Qur’an ${chapter}:${verseNumber}`;const passage=[label,verseLanguage!=="english"?arabic:null,verseLanguage!=="arabic"?english:null].filter(Boolean).join("\n\n");const next=[text.trim(),passage].filter(Boolean).join("\n\n");if(next.length>2000)throw Error("The verse exceeds the 2,000-character post limit.");updateText(next);setVerseOpen(false);requestAnimationFrame(()=>editorRef.current?.focus())}catch(e){setVerseError(e instanceof Error?e.message:"Unable to load verse")}finally{setVerseBusy(false)}};
 const selectMedia=(file?:File)=>{if(!file)return;if(file.type.startsWith("image/")&&file.size>12*1024*1024){setError("Images must be under 12 MB. Please reduce the PNG size.");return}if(file.size>500*1024*1024){setError("Choose a file smaller than 500 MB.");return}if(!file.type.startsWith("image/")&&!file.type.startsWith("video/")){setError("Choose an image or video.");return}setError("");setMedia({url:URL.createObjectURL(file),type:file.type.startsWith("image/")?"image":"video",name:file.name,file});setTool(null)};
 const publish=async()=>{if((!text.trim()&&!media)||busy)return;if(badLanguage(text)){setError("Please revise the language before sharing.");setPanel("post");return}
 setBusy(true);setError("");try{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user){sessionStorage.setItem(draftKey,text);router.push("/auth?next="+encodeURIComponent("/?compose=1"));return}
 let uploadedPath:string|null=null;
 if(media){
  const path=`${user.id}/${crypto.randomUUID()}-${media.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
  const {data:sessionData}=await db.auth.getSession();const token=sessionData.session?.access_token;
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  if(!token||!url)throw Error("Your upload session expired. Please sign in again.");
  if(media.type==="image"&&media.file.size<=6*1024*1024){
   const {error:uploadError}=await db.storage.from("community-media").upload(path,media.file,{contentType:media.file.type||"image/png",upsert:false,cacheControl:"3600"});
   if(uploadError)throw Error("Image upload failed: "+uploadError.message);
   setUploadProgress(100);
  }else{
  // Never leave users trapped behind an infinite upload overlay. A one-minute
  // video can be large, but every stalled network request must be recoverable.
  setUploadProgress(0);
  await new Promise<void>((resolve,reject)=>{
   let settled=false;let lastProgress=Date.now();
   const cleanup=()=>{window.clearInterval(watchdog);window.clearTimeout(maxDuration)};
   const fail=(reason:Error)=>{if(settled)return;settled=true;cleanup();void upload.abort();reject(reason)};
   const upload=new tus.Upload(media.file,{
    endpoint:`${(url.endsWith("/")?url.slice(0,-1):url)}/storage/v1/upload/resumable`,
    retryDelays:[0,1000,3000,5000,10000],
    chunkSize:6*1024*1024,
    headers:{authorization:`Bearer ${token}`,"x-upsert":"false"},
    uploadDataDuringCreation:true,
    removeFingerprintOnSuccess:true,
    metadata:{bucketName:"community-media",objectName:path,contentType:media.file.type||"application/octet-stream",cacheControl:"3600"},
    onError:error=>fail(error instanceof Error?error:new Error(String(error))),
    onSuccess:()=>{if(settled)return;settled=true;cleanup();setUploadProgress(100);resolve()},
    onProgress:(sent,total)=>{lastProgress=Date.now();setUploadProgress(total>0?Math.min(99,Math.round(sent/total*100)):0)}
   });
   const watchdog=window.setInterval(()=>{if(Date.now()-lastProgress>45000)fail(new Error("Video upload stalled for 45 seconds. Check your connection and retry; your draft is still here."))},5000);
   const maxDuration=window.setTimeout(()=>fail(new Error("Video upload timed out. Please retry on a stable connection.")),5*60*1000);
   // Starting directly avoids a fingerprint lookup hanging before any bytes upload.
   try{upload.start()}catch(e){fail(e instanceof Error?e:new Error(String(e)))}
  });
  }
  uploadedPath=path;
 }
 const response=await fetch("/api/community-posts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:text.trim()||"Shared a video",post_theme:currentPostTheme(),media:uploadedPath?{storage_path:uploadedPath,file_name:media!.name,mime_type:media!.file.type}:null}),signal:AbortSignal.timeout(30000)});const data=await response.json();if(!response.ok)throw Error((data.error||"Unable to publish")+(data.code?" (Error "+data.code+")":""));
 if(data.flagged&&data.removed)throw Error("Your post was removed for review.");sessionStorage.removeItem(draftKey);setText("");setMedia(null);setUploadProgress(null);setConfirm(false);setPostPreviewOpen(false);setPanel("post");setEligible(false);setDaily(false);setNotice("✓ Post published successfully!");window.dispatchEvent(new Event("1muslim:community-post-published"));
 }catch(e){setError(e instanceof Error?e.message:"Unable to publish")}finally{setBusy(false);setUploadProgress(null)}};
 const updateText=(value:string)=>{setText(value);try{sessionStorage.setItem(draftKey,value)}catch{}};
 const youtubePreview=(()=>{const match=text.match(/https?:\/\/[^\s<>]+/i);if(!match)return null;try{const u=new URL(match[0]);const parts=u.pathname.split("/");const id=u.hostname==="youtu.be"?parts[1]:["youtube.com","www.youtube.com","m.youtube.com","youtube-nocookie.com","www.youtube-nocookie.com"].includes(u.hostname)?u.searchParams.get("v")||(["shorts","embed","live"].includes(parts[1])?parts[2]:null):null;return id&&id.length===11&&Array.from(id).every(c=>"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-".includes(c))?{id}:null}catch{return null}})();
 const title={reflection:"A moment of reflection",reminder:"A gentle reminder",verse:"Qur'an reflection",hadith:"Hadith reflection",question:"A question for the Ummah",announcement:"Community announcement"}[template];
 return <section className={styles.studio} aria-label="Create post">
 <div className={styles.header}><strong>Share with the Ummah</strong><button type="button" className={styles.previewToggle} onClick={()=>setPostPreviewOpen(true)} aria-label="Preview post" title="Preview post"><QuickIcon name="preview"/></button></div>
 <div className={styles.identity}><div className={styles.avatar}>1</div><div><strong>1Muslim</strong><span>◎ Public (Ummah)</span></div></div>

 <div className={styles.composerRow}><div className={styles.composer}><textarea ref={editorRef} maxLength={2000} aria-label="What's on your mind?" placeholder="What's on your mind?" value={text} onChange={e=>updateText(e.target.value)}/>{youtubePreview&&<div className={styles.youtubeInline}><span>YouTube preview · included with your post</span><iframe title="YouTube post preview" src={"https://www.youtube-nocookie.com/embed/"+youtubePreview.id} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen/></div>}</div></div>
 <div className={styles.quickToolbar} aria-label="Post attachments and tools"><button type="button" onClick={()=>mediaRef.current?.click()}><QuickIcon name="photo"/><span>Photo</span></button><button type="button" onClick={()=>mediaRef.current?.click()}><QuickIcon name="video"/><span>Video</span></button><button type="button" onClick={()=>{setVerseError("");setVerseSelected(false);setVersePreview(null);setVerseOpen(true)}}><QuickIcon name="verse"/><span>Verse</span></button><a href="/create" className={styles.studioLink}><QuickIcon name="studio"/><span>Create Studio</span><span aria-hidden="true">↗</span></a></div>
 <div className={styles.quickFooter}><span className={styles.counter}>{text.length} / 2000</span><button type="button" className={styles.postButton} disabled={(!text.trim()&&!media)||busy} onClick={()=>setConfirm(true)}>{busy?"Posting…":"Post →"}</button></div>
 {media&&<div className={styles.attachment}>{media.type==="image"?<img src={media.url} alt="Attachment preview"/>:<video src={media.url} controls playsInline/>}<button type="button" onClick={()=>setMedia(null)}>Remove {media.name} ×</button></div>}
 {postPreviewOpen&&typeof document!=="undefined"&&createPortal(<div className={styles.previewModalBackdrop} role="presentation" onClick={()=>setPostPreviewOpen(false)}><section className={`${styles.livePostPreview} ${styles.previewModalCard}`} role="dialog" aria-modal="true" aria-label="Post preview" onClick={e=>e.stopPropagation()}>
  <div className={styles.previewHeading}><span>✧ POST PREVIEW</span><div className={styles.previewModalTools}><button type="button" aria-label="Switch between Daily and Post" onClick={()=>setDaily(current=>!current)} disabled={!eligible}>{daily&&eligible?"✦ Daily":"Regular"} ▾</button><button type="button" className={styles.previewClose} onClick={()=>setPostPreviewOpen(false)} aria-label="Close post preview">×</button></div></div>
  <div className={styles.previewAuthor}><div className={styles.previewAvatar}>1</div><div><strong>1Muslim</strong><small>◎ Public (Ummah) · {daily&&eligible?"Post":"Regular post"}</small></div><span className={styles.previewMore} aria-hidden="true">···</span></div>
  {text.trim()?<p className={styles.previewBody}>{text}</p>:<p className={styles.previewEmpty}>Your post will appear here as you write…</p>}
  {youtubePreview&&!media&&<div className={styles.previewMedia}><iframe title="YouTube preview" src={"https://www.youtube-nocookie.com/embed/"+youtubePreview.id} allowFullScreen style={{width:"100%",aspectRatio:"16/9",border:0}}/></div>}
  {media&&<div className={styles.previewMedia}>{media.type==="image"?<img src={media.url} alt="Preview of attached photo"/>:<video src={media.url} controls playsInline preload="metadata" aria-label="Preview of attached video"/>}</div>}
  <div className={styles.previewActions} aria-hidden="true"><span>♡ Like</span><span>◯ Comment</span><span>↗ Share</span></div>
  {error&&<p role="alert" className={styles.error}>{error}</p>}
  <button type="button" className={styles.postButton} disabled={busy||(!text.trim()&&!media)} onClick={()=>void publish()} style={{width:"100%",marginTop:14,minHeight:46}}>{busy?"Publishing…":"Publish post ↗"}</button>
 </section></div>,document.body)}
 {eligible&&checked&&<p className={styles.hint}>Share a post with the Ummah.</p>}
 <input ref={mediaRef} type="file" accept="image/*,video/*" className={styles.hidden} onChange={e=>selectMedia(e.target.files?.[0])}/>
 {busy&&<div role="status" aria-live="polite" style={{position:"fixed",inset:0,zIndex:100001,display:"grid",placeItems:"center",padding:20,background:"rgba(0,19,13,.86)",backdropFilter:"blur(12px)"}}><div style={{width:"min(100%,420px)",padding:"34px 25px",textAlign:"center",borderRadius:28,border:"1px solid rgba(186,240,177,.45)",background:"linear-gradient(145deg,#0b503b,#06281e)",boxShadow:"0 24px 85px #0009",color:"#effff0"}}><div style={{fontSize:33,color:"#d7eaa5"}}>1M</div><p style={{fontSize:11,letterSpacing:3,color:"#b5e7b7"}}>A MOMENT OF REMEMBRANCE</p><p key={verseIndex} lang="ar" dir="rtl" style={{fontSize:27,lineHeight:1.9,margin:"24px 0 12px"}}>{uploadVerses[verseIndex].ar}</p><p style={{fontSize:16,lineHeight:1.6}}>{uploadVerses[verseIndex].en}</p><p style={{color:"#c8dcaa",fontSize:13}}>{uploadVerses[verseIndex].ref}</p><div style={{height:8,borderRadius:20,overflow:"hidden",background:"#ffffff30",marginTop:30}}><div style={{width:`${uploadProgress??0}%`,height:"100%",background:"linear-gradient(90deg,#4ad99b,#d6edaa)",transition:"width .25s ease"}}/></div><p style={{fontWeight:700,marginBottom:4}}>{uploadProgress===null?"Preparing your post…":uploadProgress<100?`Uploading video · ${uploadProgress}%`:"Finishing publication…"}</p><small style={{color:"#c1d8c8"}}>Keep this page open. Your post will appear after publishing succeeds.</small></div></div>}
 {error&&<p className={styles.error} role="alert">{error}</p>}{notice&&<p className={styles.notice} role="status">{notice}</p>}
  {verseOpen&&typeof document!=="undefined"&&createPortal(<div className={styles.verseBackdrop} role="presentation" onClick={()=>setVerseOpen(false)}><section className={styles.verseDialog} role="dialog" aria-modal="true" aria-label="Insert Quran verse" onClick={e=>e.stopPropagation()}><header><strong>✧ Insert Qur’an Verse</strong><button type="button" aria-label="Close verse selector" onClick={()=>setVerseOpen(false)}>×</button></header><div className={styles.verseFields}><label>Chapter<select aria-label="Quran chapter" value={chapter} onChange={e=>{const value=Number(e.target.value);setChapter(value);setVerseNumber(1);setVerseSelected(false);setVersePreview(null)}}>{surahs.length?surahs.map(x=><option key={x.number} value={x.number}>{x.number}. {x.englishName}</option>):<option value={2}>2. Al-Baqarah</option>}</select></label><label>Verse<input aria-label="Verse number" type="number" min={1} max={surahs.find(x=>x.number===chapter)?.numberOfAyahs||286} value={verseNumber} onChange={e=>{setVerseNumber(Number(e.target.value));setVerseSelected(true)}} onClick={()=>setVerseSelected(true)}/></label></div><fieldset className={styles.verseLanguages}><legend>Insert language</legend><label><input type="radio" name="verse-language" checked={verseLanguage==="both"} onChange={()=>setVerseLanguage("both")}/> Arabic + English</label><label><input type="radio" name="verse-language" checked={verseLanguage==="arabic"} onChange={()=>setVerseLanguage("arabic")}/> Arabic</label><label><input type="radio" name="verse-language" checked={verseLanguage==="english"} onChange={()=>setVerseLanguage("english")}/> English</label></fieldset>{verseSelected&&<div key={`${chapter}:${verseNumber}`} className={styles.versePreview} aria-live="polite">{versePreviewLoading?<span>✧ Finding verse…</span>:versePreview?<><small>Qur’an {chapter}:{verseNumber}</small>{verseLanguage!=="english"&&<p lang="ar" dir="rtl">{versePreview.ar}</p>}{verseLanguage!=="arabic"&&<p>{versePreview.en}</p>}</>:<span>Choose a valid verse to preview.</span>}</div>}{verseError&&<p role="alert" className={styles.error}>{verseError}</p>}<button type="button" className={styles.insertVerse} disabled={verseBusy} onClick={()=>void insertVerse()}>{verseBusy?"Loading verse…":"Insert into post ↗"}</button></section></div>,document.body)}
  {confirm&&<div className={styles.confirmBackdrop} role="presentation"><div className={styles.confirmDialog} role="dialog" aria-modal="true" aria-label="Confirm post"><strong>Ready to share?</strong>{error&&<p role="alert" className={styles.error}>{error}</p>}<p>Publish this {daily&&eligible?"Daily":"Regular"} post to the Ummah feed?</p><div><button type="button" onClick={()=>setConfirm(false)}>Keep editing</button><button type="button" disabled={busy} onClick={()=>void publish()}>{busy?"Publishing…":"Publish now ↗"}</button></div></div></div>}
 </section>;
}
