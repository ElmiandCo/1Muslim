import {NextRequest,NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {createClient as createSessionClient} from "../../../../utils/supabase/server";
import {getHudHudAccountAuthority} from "../../../../lib/server/hudhud-director-auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const KEY="hudhud-topic-impact-dec21-2026";
const MESSAGE="Mr. Elmi, from HudHud to Elmi Inc. Corp.: this project is going really well. We appreciate the contract and the opportunity to work together. Thank you for the partnership.";
const reply=(notice:string|null,status=200)=>NextResponse.json({notice},{status,headers:{"Cache-Control":"private, no-store"}});
/** One fixed owner-addressed message after the first authorized topic impact in production.
 * The unique primary key is the sole global claim, with no user identifiers. */
export async function POST(req:NextRequest){
 if(process.env.VERCEL_ENV!=="production"||req.nextUrl.hostname!=="1muslim.live"||req.headers.get("origin")!=="https://1muslim.live")return reply(null);
 if(req.headers.get("sec-fetch-site")&&req.headers.get("sec-fetch-site")!=="same-origin")return reply(null);
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return reply(null,503);
 try{
  // Origin and fetch metadata are CSRF checks, not authentication.
  // Resolve the server-verified identity and existing owner role before any claim.
  const session=await createSessionClient();
  const {data:{user},error:authError}=await session.auth.getUser();
  if(authError||!user||user.is_anonymous)return reply(null,401);
  const authority=await getHudHudAccountAuthority(user.id);
  if(!authority.isOwner)return reply(null,403);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {error}=await db.from("hudhud_launch_notice_claims").insert({release_key:KEY}).abortSignal(AbortSignal.timeout(3000));
  if(error?.code==="23505")return reply(null);
  if(error)return reply(null,503);
  return reply(MESSAGE);
 }catch{return reply(null,503)}
}
