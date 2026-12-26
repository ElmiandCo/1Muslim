import {NextResponse} from "next/server";
import {createClient as createServiceClient} from "@supabase/supabase-js";
import {createClient as createSessionClient} from "../../../../utils/supabase/server";
import {listHudHudPresentationStatuses} from "../../../../lib/server/hudhud-presentation-status.mjs";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0","Vary":"Cookie","Referrer-Policy":"no-referrer"};
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers});

// Read-only bounded owner job discovery. No worker dispatch, signed URL, client progress or provider call.
export async function GET(){
 try{
  const session=await createSessionClient();
  const {data:{session:current}}=await session.auth.getSession();
  const token=current?.access_token;
  if(!token)return reply({error:"Sign in required"},401);
  const {data:{user},error:authError}=await session.auth.getUser(token);
  if(authError||!user||user.is_anonymous)return reply({error:"Sign in required"},401);
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)return reply({error:"Presentation status unavailable"},503);
  const db=createServiceClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const result=await listHudHudPresentationStatuses({accessToken:token},{
   verifyUser:async supplied=>supplied===token?{id:user.id}:null,
   listJobIds:async ownerId=>{
    const {data,error}=await db.rpc("hudhud_presentation_list_ids",{p_owner:ownerId});
    if(error)throw Error("Presentation list unavailable");return data;
   },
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
  if(result.kind==="list")return reply({jobs:result.jobs});
  return reply({error:"Sign in required"},401);
 }catch{return reply({error:"Presentation status unavailable"},503)}
}

