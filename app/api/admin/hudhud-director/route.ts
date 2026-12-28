import {NextRequest,NextResponse} from "next/server";
import {createClient} from "../../../../utils/supabase/server";
import {adminDb} from "../../../../lib/stripe-unlocked";
import {getHudHudAccountAuthority,isApprovedHudHudDirectorEmail} from "../../../../lib/server/hudhud-director-auth";
import {ADMIN_GATE_COOKIE,validAdminGate} from "../../../../lib/admin-security-gate";

export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store"};
const categories=["conversation","voice","presentation","learning"] as const;
type Category=typeof categories[number];
const fail=(error:string,status:number)=>NextResponse.json({error},{status,headers});
const allowed=(c:unknown):c is Category=>typeof c==="string"&&categories.some(x=>x===c);
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const disallowed=/\b(?:ignore\s+(?:all\s+)?(?:previous|system|safety)|override\s+(?:safety|security)|bypass|disable\s+(?:safety|checks|security)|passwords?|secret\s*keys?|api\s*keys?|steal\s+data|exfiltrate|spy\s+on|force\s+(?:payment|purchase|signup)|hide\s+(?:the\s+)?truth)\b/i;
function cleanInstruction(value:unknown){
 if(typeof value!=="string")return null;
 const text=value.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim();
 if(text.length<8||text.length>900||disallowed.test(text)||/https?:\/\//i.test(text))return null;
 return text;
}
async function actor(){
 const db=await createClient();
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user)return null;
 const authority=await getHudHudAccountAuthority(user.id);
 return {user,authority};
}
export async function GET(){
 try{
  const a=await actor();
  if(!a)return fail("Sign in to continue",401);
  const {isOwner,mode,canAccessDirector}=a.authority;
  if(!canAccessDirector)return fail("Director access is restricted",403);
  const result:Record<string,unknown>={mode,isOwner,canAccessDirector};
  if(canAccessDirector){
   const {data,error}=await adminDb().from("hudhud_global_guidance")
    .select("category,instruction,revision,updated_at").order("category");
   if(error)throw error;
   result.guidance=data||[];
   if(canAccessDirector){
    const {data:history}=await adminDb().from("hudhud_global_guidance_audit")
     .select("category,instruction,revision,changed_at").order("changed_at",{ascending:false}).limit(16);
    result.history=history||[];
   }
  }
  if(isOwner){
   const {data,error}=await adminDb().from("hudhud_account_modes")
    .select("user_id,mode,assigned_at").order("mode");
   if(error)throw error;
   result.accounts=(await Promise.all((data||[]).map(async row=>{
    const u=await adminDb().auth.admin.getUserById(row.user_id);
    return {mode:row.mode,email:u.data?.user?.email||"(email unavailable)",assignedAt:row.assigned_at}
   }))).filter(row=>isApprovedHudHudDirectorEmail(row.email));
  }
  return NextResponse.json(result,{headers});
 }catch{return fail("HudHud Director status unavailable",503)}
}
export async function POST(req:NextRequest){
 const origin=req.headers.get("origin");
 if(origin&&origin!==req.nextUrl.origin)return fail("Origin not allowed",403);
 let a:Awaited<ReturnType<typeof actor>>;
 try{a=await actor()}catch{return fail("Account authorization unavailable",503)}
 if(!a)return fail("Sign in required",401);
 const {isOwner,mode,canAccessDirector}=a.authority;
 if(!canAccessDirector)return fail("Director access is restricted",403);
 if(!validAdminGate(req.cookies.get(ADMIN_GATE_COOKIE)?.value,a.user.id))
  return fail("Confirm your account password in the Director panel before changing global settings",403);
 const body=await req.json().catch(()=>null);
 if(!body||typeof body!=="object")return fail("Invalid request",400);
 const action=body.action;
 const db=adminDb();
 if(action==="assign"||action==="unassign"){
  if(!isOwner)return fail("Only the registered 1Muslim owner may assign account relationships",403);
  if(body.mode!=="companion"&&body.mode!=="director")return fail("Choose companion or director",400);
  if(action==="unassign"){
   const {error}=await db.from("hudhud_account_modes").delete().eq("mode",body.mode);
   if(error)return fail("Account update unavailable",503);
   return NextResponse.json({ok:true},{headers});
  }
  const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
  if(!emailPattern.test(email)||email.length>255||!isApprovedHudHudDirectorEmail(email))
   return fail("Only the two approved verified administrator emails may be assigned",403);
  // Resolve email solely through the trusted Supabase admin API, not through
  // browser-provided user IDs, profiles or editable user metadata.
  const {data:users,error:listError}=await db.auth.admin.listUsers({page:1,perPage:250});
  if(listError)return fail("Cannot verify account",503);
  const found=users.users.find(user=>user.email?.toLowerCase()===email);
  if(!found||!found.email_confirmed_at||found.is_anonymous)
   return fail("No verified administrator account matches that email",404);
  const {data:assigned,error:readError}=await db.from("hudhud_account_modes")
   .select("user_id,mode").or("user_id.eq."+found.id+",mode.eq."+body.mode);
  if(readError)return fail("Cannot check account assignments",503);
  if((assigned||[]).some(row=>row.user_id===found.id&&row.mode!==body.mode))
   return fail("An account cannot be both companion and director",409);
  if((assigned||[]).some(row=>row.mode===body.mode&&row.user_id!==found.id))
   return fail("That relationship is already assigned. Remove its existing assignment first.",409);
  const {error}=await db.from("hudhud_account_modes").upsert({
   user_id:found.id,mode:body.mode,assigned_by:a.user.id,assigned_at:new Date().toISOString()
  },{onConflict:"user_id"});
  if(error)return fail(error.code==="23505"?"This role is already assigned":"Unable to assign role",error.code==="23505"?409:503);
  return NextResponse.json({ok:true,mode:body.mode,email},{headers});
 }
 if(action==="publish"){
  // The companion account is NEVER a hidden superprompt publisher,
  // even if its user is the admin account holder.
  if(mode!=="director")return fail("Only the separate HudHud Director account may publish global instructions",403);
  if(!allowed(body.category))return fail("Unknown guidance category",400);
  const category=body.category;
  const instruction=cleanInstruction(body.instruction);
  if(!instruction)return fail("Write a safe, concise experience instruction (8–900 characters; no URLs or secrets)",400);
  const expected=body.expectedRevision;
  if(!Number.isInteger(expected)||expected<0||expected>1_000_000)return fail("Invalid guidance revision",400);
  const updatedAt=new Date().toISOString();
  if(expected===0){
   const {data,error}=await db.from("hudhud_global_guidance").insert({
    category,instruction,revision:1,changed_by:a.user.id,updated_at:updatedAt
   }).select("revision").single();
   if(error)return fail(error.code==="23505"?"Another director change was published. Refresh and review again.":"Could not publish guidance",error.code==="23505"?409:503);
   return NextResponse.json({ok:true,revision:data.revision},{headers});
  }
  const {data,error}=await db.from("hudhud_global_guidance").update({
   instruction,revision:expected+1,changed_by:a.user.id,updated_at:updatedAt
  }).eq("category",category).eq("revision",expected).select("revision").maybeSingle();
  if(error)return fail("Guidance update failed",503);
  if(!data)return fail("Instructions changed since your preview. Reload before republishing.",409);
  return NextResponse.json({ok:true,revision:data.revision},{headers});
 }
 return fail("Unsupported action",400);
}
