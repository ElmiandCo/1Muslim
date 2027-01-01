import {NextResponse} from "next/server";
import {createHash,randomUUID} from "node:crypto";
import sharp from "sharp";
import {createClient as createServiceClient} from "@supabase/supabase-js";
import {createClient} from "../../../../utils/supabase/server";
import {GUEST_MAINTENANCE} from "../../../lib/guest-maintenance";
import {PRIVATE_COLLECTION_BUCKET,PRIVATE_UPLOAD_MAX_BYTES,privateMediaType,validPrivateItemId} from "../../../lib/private-collection-media.mjs";
import {savePrivateCloudUpload} from "../../../../lib/server/private-cloud-upload.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store, max-age=0","Vary":"Cookie, X-Drive-Owner","Referrer-Policy":"no-referrer"}});
async function readBytes(req:Request):Promise<Uint8Array|null>{
 const length=req.headers.get("content-length");
 if(length!==null&&(!/^[0-9]+$/.test(length)||Number(length)>PRIVATE_UPLOAD_MAX_BYTES))return null;
 const reader=req.body?.getReader();if(!reader)return null;
 const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>PRIVATE_UPLOAD_MAX_BYTES){await reader.cancel();return null}chunks.push(value)}
  if(!size)return null;const bytes=new Uint8Array(size);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.byteLength}return bytes;
 }catch{return null}finally{reader.releaseLock()}
}
export async function POST(request:Request){
 try{
  if(GUEST_MAINTENANCE)return reply({error:"Private cloud unavailable."},503);
  if(request.headers.get("origin")!==new URL(request.url).origin)return reply({error:"Invalid request"},403);
  const owner=request.headers.get("x-drive-owner"),mediaType=privateMediaType(request.headers.get("content-type"));
  const operationId=request.headers.get("x-drive-operation");
  if(!operationId||!validPrivateItemId(operationId))return reply({error:"Invalid upload operation"},400);
  if(!validPrivateItemId(owner))return reply({error:"Sign in required"},401);
  if(!mediaType)return reply({error:"Unsupported file type"},415);
  const encoded=request.headers.get("x-drive-name")??"Private%20file";
  if(encoded.length>1800)return reply({error:"Invalid file name"},400);
  let filename:string;try{filename=decodeURIComponent(encoded)}catch{return reply({error:"Invalid file name"},400)}
  const session=await createClient(),{data:{user},error:authError}=await session.auth.getUser();
  if(authError||!user||user.is_anonymous||user.id!==owner)return reply({error:"Sign in required"},401);
  const bytes=await readBytes(request);if(!bytes)return reply({error:"Select a supported file up to 3 MB."},413);
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)return reply({error:"Private cloud unavailable"},503);
  const db=createServiceClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),bucket=db.storage.from(PRIVATE_COLLECTION_BUCKET);
  const quota=await db.rpc("claim_search_api_quota",{p_key:"private-cloud-upload:"+owner+":"+new Date().toISOString().slice(0,10),p_max:40,p_window_seconds:86400});
  if(quota.error||quota.data!==true)return reply({error:"Private upload limit reached or unavailable."},429);
  const rpc=async(name:string,args:Record<string,unknown>)=>{const {data,error}=await db.rpc(name,args);if(error)throw Error("Private upload unavailable");return data===true};
  const result=await savePrivateCloudUpload({owner,operationId,bytes,mediaType,filename},{
   newId:randomUUID,digest:data=>createHash("sha256").update(data).digest("hex"),
   decodeText:data=>new TextDecoder("utf-8",{fatal:true}).decode(data),
   verifyImage:async(data,type)=>{
    const image=sharp(Buffer.from(data),{limitInputPixels:16000000,failOn:"error",animated:false});
    const meta=await image.metadata();
    if(meta.format!==(type==="image/png"?"png":"jpeg")||!meta.width||!meta.height||meta.width*meta.height>16000000||(meta.pages??1)>1)return false;
    await image.stats();return true;
   },
   bucketReady:async()=>{const {data,error}=await db.storage.getBucket(PRIVATE_COLLECTION_BUCKET);return !error&&data?.id===PRIVATE_COLLECTION_BUCKET&&data.public===false},
   reserve:b=>rpc("hudhud_private_upload_reserve",{p_owner:b.owner,p_id:b.id,p_attempt:b.attempt,p_type:b.mediaType,p_bytes:b.bytes,p_sha:b.sha,p_name:b.displayName}),
   findReservation:async b=>{const {data,error}=await db.from("hudhud_private_collection_uploads").select("id,owner_id,media_type,byte_count,content_sha256,display_name,aborted_at,attempt_id").eq("owner_id",b.owner).eq("id",b.id).maybeSingle();if(error)throw Error("Private reservation confirmation unavailable");return data},
   put:async(path,data,type)=>{const result=await bucket.upload(path,Buffer.from(data),{contentType:type,upsert:false,cacheControl:"0"});return !result.error&&result.data?.path===path},
   read:async path=>{const {data,error}=await bucket.download(path);if(error||!data||data.size>PRIVATE_UPLOAD_MAX_BYTES)throw Error("Readback unavailable");return new Uint8Array(await data.arrayBuffer())},
   finish:b=>rpc("hudhud_private_upload_finish",{p_owner:b.owner,p_id:b.id,p_attempt:b.attempt}),
   findPublished:async b=>{const {data,error}=await db.from("hudhud_private_collection_items").select("id,owner_id,object_path,media_type,byte_count,content_sha256,display_name,deleted_at,created_at").eq("owner_id",b.owner).eq("id",b.id).maybeSingle();if(error)throw Error("Private upload confirmation unavailable");return data},
   abort:b=>rpc("hudhud_private_upload_abort",{p_owner:b.owner,p_id:b.id,p_attempt:b.attempt}),
   remove:async path=>{const {error}=await bucket.remove([path]);if(error)throw Error("Private cleanup unavailable")},
   forget:b=>rpc("hudhud_private_upload_forget",{p_owner:b.owner,p_id:b.id,p_attempt:b.attempt})
  });
  if(result.kind==="saved")return reply({ok:true,item:result.item},201);
  if(result.kind==="invalid")return reply({error:"File content does not match a supported format."},422);
  if(result.kind==="limit")return reply({error:"Private upload capacity reached. Existing files are unchanged."},409);
  return reply({error:"Cloud save was not confirmed or capacity is unavailable. Retry the same selection to check its receipt. Your device file is unchanged."},503);
 }catch{return reply({error:"Private cloud upload unavailable"},503)}
}
