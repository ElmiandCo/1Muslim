import {NextRequest,NextResponse} from "next/server";
import {createClient} from "../../../../utils/supabase/server";

export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const clean=(input:unknown)=>typeof input==="string"
 ?input.replace(/\s+/g," ").trim().slice(0,90):"";

export async function GET(){
 try{
  const db=await createClient();
  const {data:{user},error}=await db.auth.getUser();
  if(error||!user)return json({signedIn:false,accepted:false},200);
  const [row,profile]=await Promise.all([
   db.from("hudhud_image_creation_consents").select("signer_name,accepted_at,advisory_version").eq("user_id",user.id).maybeSingle(),
   db.from("profiles").select("display_name,first_name,last_name").eq("id",user.id).maybeSingle()
  ]);
  if(row.error)return json({error:"Image advisory is temporarily unavailable."},503);
  const shown=profile.data?.display_name||[profile.data?.first_name,profile.data?.last_name].filter(Boolean).join(" ")||
   user.user_metadata?.display_name||user.user_metadata?.full_name||"";
  return json({signedIn:true,accepted:!!row.data,name:row.data?.signer_name||clean(shown),
   acceptedAt:row.data?.accepted_at||null});
 }catch{return json({error:"Could not check image advisory."},503)}
}

export async function POST(req:NextRequest){
 const origin=req.headers.get("origin");
 if(origin&&origin!==req.nextUrl.origin)return json({error:"Cross-origin request refused."},403);
 try{
  const db=await createClient();
  const {data:{user},error}=await db.auth.getUser();
  if(error||!user)return json({error:"Sign in to create images and sign the advisory."},401);
  const body=await req.json().catch(()=>null);
  const name=clean(body?.name);
  if(!body||body.accepted!==true||name.length<2||name.length>90||/[<>]/.test(name))
   return json({error:"Enter your name and check the acknowledgement to continue."},400);
  const {data:current,error:lookupError}=await db.from("hudhud_image_creation_consents")
   .select("signer_name,accepted_at").eq("user_id",user.id).maybeSingle();
  if(lookupError)return json({error:"Consent storage unavailable. Nothing was saved."},503);
  if(current)return json({accepted:true,signerName:current.signer_name,acceptedAt:current.accepted_at});
  const {data,error:writeError}=await db.from("hudhud_image_creation_consents")
   .insert({user_id:user.id,signer_name:name,advisory_version:"2026-12-01"})
   .select("signer_name,accepted_at").single();
  if(writeError||!data)return json({error:"Could not record acknowledgement. Please retry."},503);
  return json({accepted:true,signerName:data.signer_name,acceptedAt:data.accepted_at});
 }catch{return json({error:"Could not record the acknowledgement."},503)}
}
