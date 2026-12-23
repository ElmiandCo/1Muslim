import {GUEST_MAINTENANCE} from "../../../lib/guest-maintenance";
import {NextResponse} from "next/server";
import {createClient} from "../../../../utils/supabase/server";
import {isDriveCommandRequest,readDriveCommand} from "../../../lib/drive-metadata-command";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0",Vary:"Cookie","Referrer-Policy":"no-referrer"};
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers});

// Only owner-derived metadata RPCs. No byte upload, service key, owner ID or storage path.
export async function POST(request:Request){
 try{
  if(GUEST_MAINTENANCE)return reply({error:"Private cloud unavailable"},503);
  const owner=request.headers.get("x-drive-owner");
  if(!isDriveCommandRequest(request))return reply({error:"Invalid request"},403);
  const client=await createClient();
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user||user.is_anonymous||user.id!==owner)return reply({error:"Sign in required"},401);
  const command=await readDriveCommand(request);
  if(!command)return reply({error:"Invalid command"},400);
  const result=command.kind==="folder"
   ?await client.rpc("one_muslim_drive_put_folder",{p_id:command.id,p_parent:command.parent,p_name:command.name,p_before:command.before,p_expected_revision:command.revision})
   :await client.rpc("one_muslim_drive_place_item",{p_item:command.item,p_folder:command.folder,p_before:command.before,p_expected_revision:command.revision});
  if(result.error)return reply({error:"Drive unavailable"},503);
  if(command.kind==="folder"&&typeof result.data==="string")return reply({ok:true,id:result.data});
  if(command.kind==="place"&&result.data===true)return reply({ok:true,id:command.item});
  return reply({error:"Drive changed or item unavailable. Refresh and try again."},409);
 }catch{return reply({error:"Drive unavailable"},503);}
}
