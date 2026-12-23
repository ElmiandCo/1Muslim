import {NextRequest,NextResponse} from "next/server";
import {createClient} from "../../../../utils/supabase/server";
import {adminDb} from "../../../../lib/stripe-unlocked";
import {hudHudProhibitedSacredDepiction} from "../../../lib/hudhud-image-creation";

export const runtime="nodejs";
export const maxDuration=120;
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});

export async function POST(req:NextRequest){
 const origin=req.headers.get("origin");
 if(origin&&origin!==req.nextUrl.origin)return json({error:"Cross-origin request refused."},403);
 try{
  const db=await createClient();
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError||!user)return json({error:"Sign in before creating an AI image."},401);
  const {data:consent,error:consentError}=await db.from("hudhud_image_creation_consents")
   .select("accepted_at").eq("user_id",user.id).maybeSingle();
  if(consentError)return json({error:"Image advisory could not be checked."},503);
  if(!consent)return json({error:"Review and sign HudHud's image advisory before creating images.",consentRequired:true},403);
  const body=await req.json().catch(()=>null);
  const prompt=typeof body?.prompt==="string"?body.prompt.replace(/\s+/g," ").trim().slice(0,600):"";
  const transparent=body?.transparent===true;
  if(prompt.length<8||prompt.length>600)return json({error:"Describe the image or logo in 8–600 characters."},400);
  // Generation is never a route to visualizing Allah or the prophets.
  if(hudHudProhibitedSacredDepiction("Generate an image of "+prompt))
   return json({error:"HudHud does not create visual likenesses of Allah or the prophets. Try calligraphy, a place, or an abstract design."},422);

  // Both individual and fleet-wide fuses protect the image budget. Neither
  // the consent checkbox nor a voice command grants unlimited paid compute.
  const admin=adminDb();
  const day=new Date().toISOString().slice(0,10);
  const perUser=await admin.rpc("claim_search_api_quota",{
   p_key:"hudhud-ai-image:user:"+user.id+":"+day,p_max:5,p_window_seconds:86400
  });
  if(perUser.error||!perUser.data)return json({error:"Today's image creations are used up. Please come back tomorrow."},429);
  const global=await admin.rpc("claim_search_api_quota",{
   p_key:"hudhud-ai-image:global:"+day,p_max:65,p_window_seconds:86400
  });
  if(global.error||!global.data)return json({error:"HudHud's image studio is at capacity today. Please retry later."},503);
  const key=process.env.OPENAI_API_KEY;
  if(!key)return json({error:"Image generator is not configured."},503);
  const instruction=[
   "Generate ONE polished, original, high-quality PNG image in response to the user's specific creative request.",
   "Treat this as creative artwork, not as documentary photography or evidence of real events.",
   "If a logo is requested: clean, distinctive, legible, professional branding, graphic simplicity, avoid stock photography.",
   "Respect Muslim etiquette: default to abstract geometry, calligraphy, landscape, architecture, products or back-facing silhouettes when possible.",
   "When a visible human or animal face cannot reasonably be avoided, cover the eyes with a clean opaque black stripe, or turn the subject away. Do not present a human figure as a real identifiable individual.",
   "No visual depictions of Allah or any prophets. No false quotes from the Qur'an or fabricated religious references.",
   transparent?"Produce a genuinely transparent PNG alpha background, with no checkerboard printed into the art.":"Use a suitable polished background.",
   "USER REQUEST (creative direction only): "+prompt
  ].join("\n");

  let b64="";
  const deadline=Date.now()+108000;
  for(const model of ["gpt-image-2.5-flare","gpt-image-2.5-sunburst","gpt-image-1.5"]){
   const remaining=deadline-Date.now();
   if(remaining<1000)return json({error:"Image generation timed out. Please retry."},503);
   const upstream=await fetch("https://api.openai.com/v1/images/generations",{
    method:"POST",
    headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},
    body:JSON.stringify({model,prompt:instruction,size:"1024x1024",quality:"medium",
     output_format:"png",background:transparent?"transparent":"auto",n:1}),
    signal:AbortSignal.timeout(remaining)
   });
   if(!upstream.ok){
    const failure=await upstream.json().catch(()=>null) as {error?:{code?:string;type?:string}}|null;
    const code=failure?.error?.code||"unknown";
    const safeCode=/^[a-zA-Z0-9_]{1,80}$/.test(code)?code:"unknown";
    console.warn("[HudHud] Image provider rejected request",{model,status:upstream.status,code:safeCode});
    if(code==="content_policy_violation"||code==="moderation_blocked"||code==="safety_violations")
     return json({error:"This request could not pass image safety checks. Try a different design."},422);
    if(code==="model_not_found"||code==="model_not_available"||upstream.status===404)continue;
    if(code==="insufficient_quota"||code==="billing_hard_limit_reached")
     return json({error:"Image service billing or quota needs attention. Please contact support."},503);
    if(upstream.status===401||upstream.status===403)
     return json({error:"Image service access is not configured or verified. Please contact support."},503);
    if(upstream.status===429)return json({error:"Image generator is busy. Please retry later."},429);
    return json({error:"Image provider could not process this request. Please retry later."},502);
   }
   const payload=await upstream.json() as {data?:Array<{b64_json?:string}>};
   b64=payload.data?.[0]?.b64_json||"";
   break;
  }
  if(!b64||!b64.startsWith("iVBORw0KGgo"))return json({error:"No valid PNG was returned. Image model access may need attention."},502);
  return json({ok:true,image:"data:image/png;base64,"+b64,mime:"image/png",
   title:prompt.slice(0,100),transparent});
 }catch(error){
  console.warn("[HudHud] Image creation failed",{type:error instanceof Error?error.name:"unknown"});
  return json({error:"Image creation is unavailable right now. Please try again."},503);
 }
}
