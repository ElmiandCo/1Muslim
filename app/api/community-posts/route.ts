import {NextRequest,NextResponse} from "next/server";
import {createClient} from "../../../utils/supabase/server";
import {validPulseTopic,PULSE_LEGACY_TERMS,pulseTopicFromSearch,pulseTitle,pulseBody,pulseEntityFromSearch} from "../../lib/pulse";
import {classifyPulse} from "../../../lib/server/pulse-classification";
import {adminDb} from "../../../lib/stripe-unlocked";
type FeedRow={id:string;author_id:string;body:string;created_at:string;post_theme:string;post_type:"pulse"|"community";pulse_title?:string|null;pulse_text?:string|null;pulse_tags?:string[]|null;pulse_entities?:string[]|null;pulse_tag_method?:string|null};
export async function GET(request:Request){
 const url=new URL(request.url);
 const limitInput=Number(url.searchParams.get("limit")||100);
 const offsetInput=Number(url.searchParams.get("offset")||0);
 const limit=Number.isInteger(limitInput)?Math.max(1,Math.min(100,limitInput)):100;
 const offset=Number.isInteger(offsetInput)?Math.max(0,Math.min(1000,offsetInput)):0;
 const db=await createClient();
 // The user lookup and initial post read are independent. The first page is intentionally
 // small on Discover: don't block the first screen on 100 posts and their video metadata.
 const q=(url.searchParams.get("q")||"").trim().slice(0,100).replace(/[%_\\]/g,"");
 const author=(url.searchParams.get("author")||"").trim().slice(0,100).replace(/[%_\\]/g,"");
 const postId=url.searchParams.get("postId")||"";
 const pulse=url.searchParams.get("pulse")==="1";
 const topicParam=url.searchParams.get("topic");
 const topic=validPulseTopic(topicParam)?topicParam:pulse&&q?pulseTopicFromSearch(q):null;
 const authorId=url.searchParams.get("authorId")||"";
 const columns=pulse?"id,author_id,body,created_at,post_theme,post_type,pulse_title,pulse_text,pulse_tags,pulse_entities,pulse_tag_method" as const:"id,author_id,body,created_at,post_theme,post_type" as const;
 let query=db.from("ummah_feed_posts").select(columns);
 const postType=url.searchParams.get("post_type");
 if(postType!==null){
  if(postType!=="pulse"&&postType!=="community")return NextResponse.json({error:"Invalid post type"},{status:400});
  query=query.eq("post_type",postType);
 }
 const feed=url.searchParams.get("feed");
 if(pulse&&feed==="following"){
  const {data:{user}}=await db.auth.getUser();
  if(!user)return NextResponse.json({posts:[],viewer_id:null,has_more:false},{headers:{"Cache-Control":"private, no-store"}});
  const followed=await db.from("profile_follows").select("following_id").eq("follower_id",user.id).limit(500);
  if(followed.error)return NextResponse.json({error:"Following feed unavailable"},{status:503});
  const followedIds=(followed.data||[]).map(x=>x.following_id);
  if(!followedIds.length)return NextResponse.json({posts:[],viewer_id:user.id,has_more:false},{headers:{"Cache-Control":"private, no-store"}});
  query=query.in("author_id",followedIds);
 }
 if(authorId){if(!/^[0-9a-f-]{36}$/i.test(authorId))return NextResponse.json({error:"Invalid author ID"},{status:400});query=query.eq("author_id",authorId)}
 if(topic&&pulse){
  const legacy=PULSE_LEGACY_TERMS[topic].filter(term=>/^[\p{L}0-9 ’'-]+$/u.test(term));
  const filter="pulse_tags.cs.{"+topic+"}"+(legacy.length?",and(pulse_tags.is.null,or("+legacy.map(term=>"body.ilike.%"+term+"%").join(",")+"))":"");
  query=query.or(filter);
 }
 if(postId){if(!/^[0-9a-f-]{36}$/i.test(postId))return NextResponse.json({error:"Invalid post ID"},{status:400});query=query.eq("id",postId)}
 const entity=pulse&&q&&!topic?pulseEntityFromSearch(q):null;
 if(entity){
  const names=entity.slice(1).filter(name=>/^[\p{L} -]+$/u.test(name));
  query=query.or("pulse_entities.cs.{"+entity[0]+"}"+(names.length?",and(pulse_entities.is.null,or("+names.map(name=>"body.ilike.%"+name+"%").join(",")+"))":""));
 }else if(q&&!topic)query=query.ilike("body","%"+q+"%");
 if(author&&!authorId){
  const name=author.replace(/^@/,"");
  const [display,handle]=await Promise.all([author.startsWith("@")?Promise.resolve({data:[],error:null}):db.from("profiles").select("id,display_name,username,hide_1muslim_id").ilike("display_name",name).limit(100),db.from("profiles").select("id,display_name,username,hide_1muslim_id").ilike("username",name).eq("hide_1muslim_id",false).limit(100)]);
  if(display.error||handle.error)return NextResponse.json({error:"Author search unavailable"},{status:503});
  const matches=[...new Map([...(display.data||[]),...(handle.data||[])].map(x=>[x.id,x])).values()];
  if(matches.length>1&&pulse)return NextResponse.json({posts:[],author_matches:matches.map(x=>({id:x.id,name:x.display_name,handle:x.hide_1muslim_id?null:x.username})),viewer_id:(await db.auth.getUser()).data.user?.id||null,has_more:false},{headers:{"Cache-Control":"private, no-store"}});
  const ids=matches.map(x=>x.id);
  if(!ids.length)return NextResponse.json({posts:[],viewer_id:(await db.auth.getUser()).data.user?.id||null,has_more:false});
  query=query.in("author_id",ids);
 }
 const [{data,error},{data:auth}]=await Promise.all([query.order("created_at",{ascending:false}).range(offset,offset+limit-1).overrideTypes<FeedRow[],{merge:false}>(),db.auth.getUser()]);
 if(error)return NextResponse.json({error:"Community feed unavailable"},{status:503});
 const posts=data||[];
 const ids=[...new Set(posts.map(p=>p.author_id).filter((id):id is string=>typeof id==="string"))];
 // Both queries are independent. Preserve the safe legacy lookup for old uploads.
 const [{data:profiles},{data:mediaPosts}]=await Promise.all([
  ids.length?db.from("profiles").select("id,display_name,username,hide_1muslim_id,avatar_url,avatar_config,shahada_verified_at").in("id",ids):Promise.resolve({data:[]}),
  ids.length?db.from("posts").select("id,user_id,body,created_at").in("user_id",ids).order("created_at",{ascending:false}).limit(500):Promise.resolve({data:[]})
 ]);
 const authors=new Map((profiles||[]).map(p=>[p.id,p]));
 const candidates=new Map<string,Array<{id:string;user_id:string;body:string;created_at:string}>>();
 for(const p of mediaPosts||[]){const key=p.user_id+"|"+p.body;const arr=candidates.get(key)||[];arr.push(p);candidates.set(key,arr)}
 const links=new Map<string,string>(),claimed=new Set<string>();
 for(const p of posts){
  const matches=(candidates.get(p.author_id+"|"+p.body)||[]).filter(m=>Math.abs(Date.parse(m.created_at)-Date.parse(p.created_at))<=5000&&!claimed.has(m.id));
  if(matches.length===1){links.set(p.id,matches[0].id);claimed.add(matches[0].id)}
 }
 const mediaIds=[...links.values()];
 const [{data:attachments},{data:directAttachments}]=await Promise.all([
  mediaIds.length?db.from("post_media").select("post_id,storage_path,mime_type,community_post_id").in("post_id",mediaIds):Promise.resolve({data:[]}),
  posts.length?db.from("post_media").select("post_id,storage_path,mime_type,community_post_id").in("community_post_id",posts.map(p=>p.id)):Promise.resolve({data:[]})
 ]);
 const directByFeed=new Map<string,typeof directAttachments>();
 const attachmentByPost=new Map<string,typeof attachments>();
 for(const asset of directAttachments||[]){if(!asset.community_post_id)continue;const existing=directByFeed.get(asset.community_post_id)||[];existing.push(asset);directByFeed.set(asset.community_post_id,existing)}
 for(const asset of attachments||[]){if(!asset.post_id)continue;const existing=attachmentByPost.get(asset.post_id)||[];existing.push(asset);attachmentByPost.set(asset.post_id,existing)}
 // community-media is a PUBLIC Supabase Storage bucket. No per-video signing request
 // is needed: public URLs resolve through the CDN. The old path did one signing
 // network request per attachment, delaying the entire feed response.
 const bucket=db.storage.from("community-media");
 const viewCounts=new Map<string,number>();let countsAvailable=false;
 if(pulse&&posts.length){try{const result=await adminDb().rpc("pulse_view_counts",{p_ids:posts.map(p=>p.id)});if(!result.error){countsAvailable=true;for(const row of result.data||[])viewCounts.set(row.post_id,Number(row.view_count)||0)}}catch{/* Unknown is never displayed as zero. */}}
 const output=posts.map(p=>{
  const assets=(directByFeed.get(p.id)||attachmentByPost.get(links.get(p.id)||"")||[]).sort((a,b)=>a.storage_path.localeCompare(b.storage_path));
  const media_items=assets.map(a=>({url:bucket.getPublicUrl(a.storage_path).data.publicUrl,type:a.mime_type}));
  const attachment=assets[0];
  const media_url=media_items[0]?.url||null;
  const profile=authors.get(p.author_id);
  const config=profile?.avatar_config as Record<string,unknown>|null;
  const chosen=[config?.adminAvatarUrl,config?.customAvatarUrl,config?.selectedAvatarUrl,config?.avatarUrl].find(v=>typeof v==="string"&&/^(https:\/\/|\/assets\/avatars\/)/.test(v));
  return {...p,...(pulse?{view_count:countsAvailable?(viewCounts.get(p.id)||0):null}:{}),shahada_verified:!!profile?.shahada_verified_at,
   author_name:profile?.display_name||(!profile?.hide_1muslim_id?profile?.username:null)||"Community member",
   author_handle:!profile?.hide_1muslim_id&&profile?.username?"@"+profile.username:"",
   author_avatar_url:chosen||profile?.avatar_url||null,
   media_url,media_type:attachment?.mime_type||null,media_items};
 });
 return NextResponse.json({posts:output,viewer_id:auth.user?.id||null,has_more:posts.length===limit},
  {headers:{"cache-control":"private, max-age=0, no-store"}});
}
export async function POST(request:NextRequest){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:"Sign in to post"},{status:401});
 const body=await request.json().catch(()=>({}));
 const validThemes=new Set(["emerald","sapphire","ruby","amethyst","titanium","obsidian"]);
  const requestedTheme=typeof body.post_theme==="string"?body.post_theme:typeof user.user_metadata?.theme==="string"?user.user_metadata.theme:"emerald";
  const post_theme=validThemes.has(requestedTheme)?requestedTheme:"emerald";
  const pulseInput=body.pulse&&typeof body.pulse==="object"?body.pulse:null;
 const pulseText=pulseInput&&typeof pulseInput.body==="string"?pulseInput.body.trim():"";
 const pulseHeading=pulseInput&&typeof pulseInput.title==="string"?pulseInput.title.trim().replace(/\s+/g," "):"";
 if(pulseInput&&(!pulseText||pulseText.length>1900||pulseHeading.length>84))return NextResponse.json({error:"Invalid Pulse draft"},{status:400});
 const text=pulseInput?pulseBody(pulseHeading||pulseTitle(pulseText),pulseText):typeof body.text==="string"?body.text.trim():"";
 const single=body.media&&typeof body.media.storage_path==="string"?body.media:null;
 const media_items=Array.isArray(body.media_items)?body.media_items:single?[single]:[];
 if(media_items.length>10||media_items.some((item:unknown)=>{
  if(!item||typeof item!=="object")return true;
  const value=item as Record<string,unknown>;
  return typeof value.storage_path!=="string"||!value.storage_path.startsWith(user.id+"/")||typeof value.mime_type!=="string"||!/^((image|video)\/)\S+$/.test(value.mime_type);
 }))return NextResponse.json({error:"Invalid media attachment"},{status:400});
 if((text.length<1&&!media_items.length)||text.length>2000)return NextResponse.json({error:"Write a post between 1 and 2,000 characters"},{status:400});

 const profanity=/(^|[^a-z])f[\\W_]*u[\\W_]*c[\\W_]*k(?:[\\W_]*(?:s|e[\\W_]*d|i[\\W_]*n[\\W_]*g))?(?=$|[^a-z])/i.test(text.normalize("NFKC"));
 const classification=pulseInput&&!profanity?await classifyPulse(request,text):null;
 const pulseFields=pulseInput?{pulse_title:pulseHeading||pulseTitle(pulseText),pulse_text:pulseText,pulse_tags:classification?.tags||["daily-life"],pulse_entities:classification?.entities||[],pulse_tag_method:classification?.method||"local"}:{};
 const {data,error}=await db.from("ummah_feed_posts").insert({author_id:user.id,body:text,post_theme,...pulseFields}).select("id,author_id,body,created_at,post_theme,post_type").single();
 if(error){console.error("community-post-insert",error.code,error.message);const permission=error.code==="42501";return NextResponse.json({error:permission?"Posting is blocked by database permissions. Please contact 1Muslim support.":"Publishing failed on the server. Your draft is safe; please try again.",code:error.code||"POST_INSERT_FAILED"},{status:permission?403:503})}
 if(profanity){
  // A submitted post is briefly accepted, then immediately removed server-side.
  const {error:removeError}=await db.from("ummah_feed_posts").delete().eq("id",data.id).eq("author_id",user.id);
  if(removeError)return NextResponse.json({error:"Post flagged; removal pending moderator review",flagged:true},{status:503});
  // Persist a review record where the moderation table is provisioned.
  const {error:flagError}=await db.from("moderation_flags").insert({user_id:user.id,post_id:data.id,reason:"profanity",status:"pending"});
  if(flagError)console.error("Moderation flag could not be persisted",flagError.message);
  return NextResponse.json({post:data,flagged:true,removed:true,flagRecorded:!flagError},{status:201});
 }
 if(media_items.length){
  // Attach every gallery item to this single Ummah post in upload order.
  // Do not create a duplicate legacy posts row; its triggers can fail.
  const rows=media_items.map((media:{storage_path:string;file_name?:string;mime_type:string})=>({community_post_id:data.id,user_id:user.id,storage_path:media.storage_path,file_name:String(media.file_name||"upload").slice(0,255),mime_type:media.mime_type}));
  const {error:attachError}=await db.from("post_media").insert(rows);
  if(attachError){await db.from("ummah_feed_posts").delete().eq("id",data.id).eq("author_id",user.id);console.error("community-media-attachment-insert",{code:attachError.code,message:attachError.message,details:attachError.details,hint:attachError.hint});return NextResponse.json({error:"Media attachment could not be published; your upload remains saved.",code:attachError.code||"MEDIA_ATTACHMENT_INSERT_FAILED"},{status:503})}
 }
 // The server awards XP only after the complete post (including media) is published.
 // RPC is idempotent by post ID and updates profiles.xp_total atomically.
 const {data:xpRows,error:xpError}=await db.rpc("claim_community_post_xp",{p_post_id:data.id});
 if(xpError)console.error("community-post-xp",xpError.code,xpError.message);
 const xp=Array.isArray(xpRows)?xpRows[0]:xpRows;
 return NextResponse.json({post:data,xp_awarded:xp?.awarded??0,xp_total:xp?.xp_total??null},{status:201});
}

export async function PATCH(request:NextRequest){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:"Sign in to edit posts"},{status:401});
 const input=await request.json().catch(()=>({}));const id=typeof input?.id==="string"?input.id:"";const body=typeof input?.text==="string"?input.text.trim():"";
 if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid post ID"},{status:400});
 if(input?.pulse!==undefined){
  const draft=input.pulse;
  const pulseText=typeof draft?.body==="string"?draft.body.trim():"";
  const pulseHeading=typeof draft?.title==="string"?draft.title.trim().replace(/\s+/g," "):"";
  if(!pulseText||pulseText.length>1900||pulseHeading.length>84)return NextResponse.json({error:"Invalid Pulse draft"},{status:400});
  const heading=pulseHeading||pulseTitle(pulseText),text=pulseBody(heading,pulseText);
  if(text.length>2000)return NextResponse.json({error:"Your post must be no more than 2,000 characters."},{status:400});
  // Verify ownership and type before invoking classification or writing anything.
  const {data:owned,error:lookupError}=await db.from("ummah_feed_posts").select("id,post_type").eq("id",id).eq("author_id",user.id).maybeSingle();
  if(lookupError)return NextResponse.json({error:"Could not verify post ownership"},{status:503});
  if(!owned||owned.post_type!=="pulse")return NextResponse.json({error:"PuLsE post not found or not owned by you"},{status:403});
  if(/(^|[^a-z])f[\W_]*u[\W_]*c[\W_]*k(?:[\W_]*(?:s|e[\W_]*d|i[\W_]*n[\W_]*g))?(?=$|[^a-z])/i.test(text.normalize("NFKC")))return NextResponse.json({error:"Your edit contains prohibited language. The original post has not changed."},{status:400});
  const classification=await classifyPulse(request,text);
  const fields={body:text,pulse_title:heading,pulse_text:pulseText,pulse_tags:classification.tags,pulse_entities:classification.entities,pulse_tag_method:classification.method};
  // Same post ID, creation date, attachments, comments, reactions and XP; no insert.
  const {data,error}=await db.from("ummah_feed_posts").update(fields).eq("id",id).eq("author_id",user.id).eq("post_type","pulse").select("id,body,pulse_title,pulse_text,pulse_tags,pulse_entities,pulse_tag_method").maybeSingle();
  if(error)return NextResponse.json({error:"Could not update PuLsE post. Your original post has not changed."},{status:503});
  if(!data)return NextResponse.json({error:"Post not found or not owned by you"},{status:403});
  return NextResponse.json({ok:true,post:data});
 }
 if(!body||body.length>2000)return NextResponse.json({error:"Invalid post or text"},{status:400});
 const {data,error}=await db.from("ummah_feed_posts").update({body}).eq("id",id).eq("author_id",user.id).select("id").maybeSingle();
 if(error)return NextResponse.json({error:"Could not update post"},{status:503});
 if(!data)return NextResponse.json({error:"Post not found or not owned by you"},{status:403});
 return NextResponse.json({ok:true});
}
export async function DELETE(request:Request){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:"Sign in to delete posts"},{status:401});
 const input=await request.json().catch(()=>({}));const id=typeof input.id==="string"?input.id:"";
 if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid post"},{status:400});
 const {data:owned,error:lookupError}=await db.from("ummah_feed_posts").select("id").eq("id",id).eq("author_id",user.id).maybeSingle();
 if(lookupError)return NextResponse.json({error:"Could not verify ownership"},{status:503});
 if(!owned)return NextResponse.json({error:"Post not found or not owned by you"},{status:403});
 const {error}=await db.from("ummah_feed_posts").delete().eq("id",id).eq("author_id",user.id);
 if(error)return NextResponse.json({error:"Could not delete post"},{status:503});
 return NextResponse.json({ok:true});
}
