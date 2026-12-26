import {NextResponse} from "next/server";
import {createClient as createServiceClient} from "@supabase/supabase-js";
import {createClient as createSessionClient} from "../../../../../utils/supabase/server";
import {readHudHudPresentationStatus,cancelHudHudPresentation,isHudHudPresentationSameOrigin} from "../../../../../lib/server/hudhud-presentation-status.mjs";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0","Vary":"Cookie","Referrer-Policy":"no-referrer"};
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Read-only owner status. No worker dispatch, signed URL, client progress or provider call.
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 try{
  const {id}=await params;
  if(!uuid.test(id))return reply({error:"Job not found"},404);
  const session=await createSessionClient();
  const {data:{session:current}}=await session.auth.getSession();
  const token=current?.access_token;
  if(!token)return reply({error:"Sign in required"},401);
  const {data:{user},error:authError}=await session.auth.getUser(token);
  if(authError||!user||user.is_anonymous)return reply({error:"Sign in required"},401);
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)return reply({error:"Presentation status unavailable"},503);
  const db=createServiceClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const result=await readHudHudPresentationStatus({accessToken:token,jobId:id},{
   verifyUser:async supplied=>supplied===token?{id:user.id}:null,
   readJob:async(ownerId,jobId)=>{
    const {data,error}=await db.rpc("hudhud_presentation_read",{p_owner:ownerId,p_job:jobId,p_active:false});
    if(error)throw Error("Presentation status unavailable");
    return data;
   },
   findActiveItem:async(ownerId,itemId)=>{
    const {data,error}=await db.from("hudhud_private_collection_items")
     .select("id,owner_id,media_type,object_path,byte_count,deleted_at")
     .eq("owner_id",ownerId).eq("id",itemId).is("deleted_at",null).maybeSingle();
    if(error)throw Error("Presentation artifact unavailable");
    return data;
   }
  });
  if(result.kind==="status")return reply(result.status);
  return result.kind==="unauthorized"?reply({error:"Sign in required"},401):reply({error:"Job not found"},404);
 }catch{return reply({error:"Presentation status unavailable"},503)}
}

// POST on this resource is an explicit cancellation request, never deletion.
// No request body is read: owner, revision and transition are server-derived.
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 try{
  if(!isHudHudPresentationSameOrigin(request.headers.get("origin"),request.url))return reply({error:"Forbidden"},403);
  const {id}=await params;
  if(!uuid.test(id))return reply({error:"Job not found"},404);
  const session=await createSessionClient();
  const {data:{session:current}}=await session.auth.getSession();
  const token=current?.access_token;
  if(!token)return reply({error:"Sign in required"},401);
  const {data:{user},error:authError}=await session.auth.getUser(token);
  if(authError||!user||user.is_anonymous)return reply({error:"Sign in required"},401);
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)return reply({error:"Cancellation unavailable"},503);
  const db=createServiceClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const result=await cancelHudHudPresentation({accessToken:token,jobId:id},{
   verifyUser:async supplied=>supplied===token?{id:user.id}:null,
   readJob:async(ownerId,jobId)=>{
    const {data,error}=await db.rpc("hudhud_presentation_read",{p_owner:ownerId,p_job:jobId,p_active:false});
    if(error)throw Error("Cancellation unavailable");return data;
   },
   cancelJob:async(ownerId,jobId,revision)=>{
    const {data,error}=await db.rpc("hudhud_presentation_transition",{p_owner:ownerId,p_job:jobId,p_revision:revision,p_kind:"cancel"});
    if(error)throw Error("Cancellation unavailable");return data;
   }
  });
  if(result.kind==="status")return reply(result.status);
  if(result.kind==="conflict")return reply({error:"Job changed or is already complete"},409);
  return result.kind==="unauthorized"?reply({error:"Sign in required"},401):reply({error:"Job not found"},404);
 }catch{return reply({error:"Cancellation unavailable"},503)}
}
