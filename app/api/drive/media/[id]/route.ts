import {GUEST_MAINTENANCE} from "../../../../lib/guest-maintenance";
import {NextResponse} from "next/server";
import {createClient as createServiceClient} from "@supabase/supabase-js";
import {createClient as createSessionClient} from "../../../../../utils/supabase/server";
import {issuePrivateMediaLink} from "../../../../../lib/server/hudhud-private-media-sign.mjs";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0","Vary":"Cookie","Referrer-Policy":"no-referrer"};
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// No client-provided owner, bucket, object path, expiry or service credentials.
// The shared signer independently verifies the canonical object path and fixed TTL.
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 try{
  if(GUEST_MAINTENANCE)return reply({error:"Private cloud unavailable"},503);
  const owner=request.headers.get("x-drive-owner");
  const {id}=await params;
  if(!uuid.test(id))return reply({error:"File not found"},404);
  const session=await createSessionClient();
  // getSession only obtains the token; network-verified getUser authorizes it.
  const {data:{session:current}}=await session.auth.getSession();
  const token=current?.access_token;
  if(!token)return reply({error:"Sign in required"},401);
  const {data:{user},error:authError}=await session.auth.getUser(token);
  if(authError||!user||user.is_anonymous||user.id!==owner)return reply({error:"Sign in required"},401);
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)return reply({error:"Private media unavailable"},503);
  const db=createServiceClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const result=await issuePrivateMediaLink({accessToken:token,itemId:id},{
   verifyUser:async supplied=>supplied===token?{id:user.id,is_anonymous:user.is_anonymous}:null,
   findActiveItem:async(ownerId,itemId)=>{
    const {data,error}=await db.from("hudhud_private_collection_items")
     .select("id,owner_id,media_type,object_path,deleted_at")
     .eq("owner_id",ownerId).eq("id",itemId).is("deleted_at",null).maybeSingle();
    if(error)throw Error("Private media lookup unavailable");
    return data;
   },
   signObject:async(bucket,path,expiresIn)=>{
    const {data,error}=await db.storage.from(bucket).createSignedUrl(path,expiresIn);
    if(error)throw Error("Private media signing unavailable");
    return data?.signedUrl??null;
   }
  });
  return result?reply(result):reply({error:"File not found"},404);
 }catch{return reply({error:"Private media unavailable"},503)}
}
