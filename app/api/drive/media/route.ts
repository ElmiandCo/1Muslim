import {GUEST_MAINTENANCE} from "../../../lib/guest-maintenance";
import {NextResponse} from "next/server";
import {createClient} from "../../../../utils/supabase/server";
import {listPrivateMedia} from "../../../../lib/server/hudhud-private-media-sign.mjs";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0","Vary":"Cookie","Referrer-Policy":"no-referrer"};
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers});

// Bounded Recently Saved metadata. No service role, signed URLs, public feed
// or client-controlled owner. Actual uploads and full gallery are separate.
export async function GET(request:Request){
 try{
  if(GUEST_MAINTENANCE)return reply({error:"Private cloud unavailable"},503);
  const owner=request.headers.get("x-drive-owner");
  const session=await createClient();
  const {data:{session:current}}=await session.auth.getSession();
  const token=current?.access_token;
  if(!token)return reply({error:"Sign in required"},401);
  const {data:{user},error}=await session.auth.getUser(token);
  if(error||!user||user.is_anonymous||user.id!==owner)return reply({error:"Sign in required"},401);
  const result=await listPrivateMedia({accessToken:token},{
   verifyUser:async supplied=>supplied===token?{id:user.id,is_anonymous:user.is_anonymous}:null,
   listActiveItems:async(ownerId,limit)=>{
    const {data,error}=await session.from("hudhud_private_collection_items")
     .select("id,owner_id,media_type,object_path,byte_count,created_at,deleted_at,display_name")
     .eq("owner_id",ownerId).is("deleted_at",null)
     .order("created_at",{ascending:false}).order("id",{ascending:false}).limit(limit);
    if(error||!data)throw Error("Private collection unavailable");
    return data;
   }
  });
  return result.kind==="list"?reply({items:result.items,hasMore:result.hasMore}):reply({error:"Sign in required"},401);
 }catch{return reply({error:"Private collection unavailable"},503)}
}
