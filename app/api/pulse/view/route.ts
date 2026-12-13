import {NextRequest,NextResponse} from "next/server";
import {createClient} from "../../../../utils/supabase/server";
import {adminDb} from "../../../../lib/stripe-unlocked";
export async function POST(req:NextRequest){
 if(req.headers.get("origin")&&req.headers.get("origin")!==req.nextUrl.origin)return NextResponse.json({error:"Cross-origin request refused"},{status:403});
 const db=await createClient(),{data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:"Sign in to register a view"},{status:401});
 const input=await req.json().catch(()=>null),id=input?.postId;
 if(typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid post"},{status:400});
 const {data:post,error}=await db.from("ummah_feed_posts").select("id").eq("id",id).maybeSingle();
 if(error||!post)return NextResponse.json({error:"Post unavailable"},{status:404});
 try{
  const admin=adminDb();
  const result=await admin.from("pulse_post_views").upsert({post_id:id,viewer_id:user.id,interaction_source:"pulse"},{onConflict:"post_id,viewer_id",ignoreDuplicates:true});
  if(result.error)return NextResponse.json({error:"Views unavailable"},{status:503});
  const {count,error:countError}=await admin.from("pulse_post_views").select("post_id",{count:"exact",head:true}).eq("post_id",id);
  if(countError)return NextResponse.json({error:"Views unavailable"},{status:503});
  return NextResponse.json({views:count||0},{headers:{"Cache-Control":"private, no-store"}});
 }catch{return NextResponse.json({error:"Views unavailable"},{status:503})}
}
